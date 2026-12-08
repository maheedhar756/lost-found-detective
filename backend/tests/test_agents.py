"""Unit tests for VisionAgent, MatcherAgent, VerifierAgent, and NotifierAgent."""

from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

import pytest
from PIL import Image
from sqlalchemy.orm import Session

from backend.agents.matcher_agent import MatcherAgent
from backend.agents.notifier_agent import NotifierAgent
from backend.agents.verifier_agent import VerifierAgent
from backend.agents.vision_agent import VisionAgent
from backend.models.item import Item
from backend.models.match import Match
from backend.models.verification import VerificationClaim


def test_vision_agent_offline_fallback_with_image(tmp_path: Path) -> None:
    """VisionAgent extracts color from Pillow and keywords from text when Gemini key is absent."""
    img_path = tmp_path / "navy_bag.png"
    Image.new("RGB", (120, 120), color=(24, 48, 120)).save(img_path, format="PNG")

    agent = VisionAgent()
    result = agent.analyze(
        title="Herschel Navy Backpack",
        description="Left near library. Has a brass zipper and small ink stain inside pocket.",
        category_hint=None,
        image_local_path=str(img_path),
    )

    assert result.source == "fallback"
    assert result.category == "Bags"
    assert "navy" in result.colors
    assert result.brand == "Herschel"
    assert len(result.private_distinguishing_marks) >= 1
    assert "Herschel" in result.alt_text


def test_vision_agent_gemini_mock(monkeypatch: pytest.MonkeyPatch) -> None:
    """VisionAgent parses structured JSON when Gemini client returns valid payload."""

    class FakeModels:
        @staticmethod
        def generate_content(**_kwargs):
            return SimpleNamespace(
                text='```json\n{"category": "Electronics", "colors": ["silver", "black"], '
                '"brand": "Sony", "visible_features": ["over-ear cups"], '
                '"private_distinguishing_marks": ["tiny scratch on left hinge"], '
                '"alt_text": "Silver Sony over-ear headphones"}\n```'
            )

    fake_client = SimpleNamespace(models=FakeModels())
    monkeypatch.setattr("backend.agents.vision_agent.get_gemini_client", lambda: fake_client)

    agent = VisionAgent()
    result = agent.analyze(title="Headphones", description="Sony headphones")
    assert result.source == "gemini"
    assert result.category == "Electronics"
    assert result.brand == "Sony"
    assert result.colors == ["silver", "black"]
    assert result.private_distinguishing_marks == ["tiny scratch on left hinge"]


def test_matcher_agent_scores_four_signals_and_time_penalty(db_session: Session) -> None:
    """MatcherAgent scores 4 dimensions and penalizes found-before-lost timestamps."""
    now = datetime.now(UTC)
    lost = Item(
        report_type="LOST",
        status="OPEN",
        title="Garmin Black Running Watch",
        description="Lost black Garmin watch near Athletics track.",
        category="Accessories",
        location_name="Track Bleachers",
        location_zone="Athletics",
        event_time=now - timedelta(hours=3),
        contact_handle="runner@campus.edu",
        vision_colors=["black"],
        vision_brand="Garmin",
        vision_visible_features=["black strap", "round face"],
        private_distinguishing_marks=["scuffed bezel"],
        alt_text="Black Garmin watch",
    )
    found_valid = Item(
        report_type="FOUND",
        status="OPEN",
        title="Black Garmin Sports Watch",
        description="Found black Garmin watch near Athletics Track Bleachers.",
        category="Accessories",
        location_name="Track Bleachers",
        location_zone="Athletics",
        event_time=now - timedelta(hours=1),
        contact_handle="coach@campus.edu",
        vision_colors=["black"],
        vision_brand="Garmin",
        vision_visible_features=["black strap", "round face"],
        private_distinguishing_marks=["scuffed bezel"],
        alt_text="Found black Garmin watch",
    )
    found_implausible = Item(
        report_type="FOUND",
        status="OPEN",
        title="Different Item Red Umbrella",
        description="Found red umbrella at Engineering building.",
        category="Other",
        location_name="Engineering Lab",
        location_zone="Engineering",
        event_time=now - timedelta(hours=24),
        contact_handle="eng@campus.edu",
        vision_colors=["red"],
        vision_brand=None,
        vision_visible_features=["curved handle"],
        private_distinguishing_marks=["bent rib"],
        alt_text="Red umbrella",
    )
    db_session.add_all([lost, found_valid, found_implausible])
    db_session.commit()

    agent = MatcherAgent()
    matches, duration_ms = agent.find_matches(db_session, lost, threshold=0.55)
    assert duration_ms >= 1
    assert len(matches) == 1
    top = matches[0]
    assert top.found_item.id == found_valid.id
    assert top.total_score >= 0.85
    assert top.visual_score > 0.8
    assert top.location_score == 1.0
    assert top.time_score > 0.9


def test_verifier_agent_questions_and_evaluation() -> None:
    """VerifierAgent generates 3 non-leaking questions and scores answers accurately."""
    found_item = Item(
        report_type="FOUND",
        status="MATCHED",
        title="Navy Herschel Backpack",
        description="Found at library",
        category="Bags",
        location_name="Main Library",
        location_zone="Library",
        event_time=datetime.now(UTC),
        contact_handle="desk@campus.edu",
        vision_colors=["navy"],
        vision_brand="Herschel",
        vision_visible_features=["canvas", "brass zipper"],
        private_distinguishing_marks=[
            "Faded blue carabiner on zipper",
            "Small ink stain inside front pocket",
            "Name tag M. Rivera",
        ],
        alt_text="Navy backpack",
    )
    agent = VerifierAgent()
    q_res = agent.generate_questions(found_item)
    assert len(q_res.questions) == 3
    for q in q_res.questions:
        assert "Rivera" not in q["prompt"]
        assert "carabiner" not in q["prompt"]

    claim = VerificationClaim(
        match_id="m1",
        claimant_handle="mrivera@campus.edu",
        questions=q_res.questions,
        expected_answers_context=q_res.expected_context,
    )
    pass_res = agent.evaluate_answers(
        claim=claim,
        submitted_answers=[
            "It has a faded blue carabiner on the zipper",
            "There is a small ink stain inside the front pocket",
            "Herschel backpack with M. Rivera name tag lost at Main Library",
        ],
        found_item=found_item,
    )
    assert pass_res.verdict == "VERIFIED"
    assert pass_res.confidence_score >= 0.65

    fail_res = agent.evaluate_answers(
        claim=claim,
        submitted_answers=["yellow sticker", "no stains", "lost at gym"],
        found_item=found_item,
    )
    assert fail_res.verdict == "REJECTED"


def test_notifier_agent_handover_code_and_lifecycle(db_session: Session) -> None:
    """NotifierAgent generates 6-char handover codes and transitions item statuses."""
    now = datetime.now(UTC)
    lost = Item(
        report_type="LOST",
        status="MATCHED",
        title="Lost Keys",
        description="Keys",
        category="Keys",
        location_name="Quad",
        location_zone="Science Quad",
        event_time=now - timedelta(hours=2),
        contact_handle="u1@campus.edu",
    )
    found = Item(
        report_type="FOUND",
        status="MATCHED",
        title="Found Keys",
        description="Keys",
        category="Keys",
        location_name="Quad",
        location_zone="Science Quad",
        event_time=now - timedelta(hours=1),
        contact_handle="u2@campus.edu",
    )
    db_session.add_all([lost, found])
    db_session.flush()
    match = Match(
        lost_item_id=lost.id,
        found_item_id=found.id,
        visual_score=0.9,
        text_score=0.9,
        location_score=1.0,
        time_score=0.95,
        total_score=0.93,
        rationale="Exact keys match",
        status="PENDING",
    )
    db_session.add(match)
    db_session.flush()

    notifier = NotifierAgent()
    alert, code, _ = notifier.notify_verification_result(
        db=db_session,
        match=match,
        lost_item=lost,
        found_item=found,
        verdict="VERIFIED",
        confidence=0.9,
        claimant_handle="u1@campus.edu",
    )
    assert code is not None
    assert len(code) == 6
    assert code.isalnum()
    assert alert.handover_code == code
    assert lost.status == "VERIFIED"
    assert found.status == "VERIFIED"
    assert match.status == "VERIFIED"
