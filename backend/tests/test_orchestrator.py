"""Integration tests for LostFoundOrchestrator pipeline and trace persistence."""

import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.agents.orchestrator import LostFoundOrchestrator
from backend.models.item import Item
from backend.models.trace import AgentTrace


def test_orchestrator_full_lifecycle_and_traces(db_session: Session) -> None:
    """Orchestrator runs Vision->Matcher->Notifier and records ordered AgentTrace entries."""
    asyncio.run(_run_orchestrator_lifecycle(db_session))


async def _run_orchestrator_lifecycle(db_session: Session) -> None:
    now = datetime.now(UTC)
    lost_item = Item(
        report_type="LOST",
        status="OPEN",
        title="Silver Hydro Flask Bottle",
        description="Lost silver Hydro Flask with mountain sticker on side at Science Quad.",
        category="Other",
        location_name="Science Quad Steps",
        location_zone="Science Quad",
        event_time=now - timedelta(hours=4),
        contact_handle="student1@campus.edu",
        vision_colors=["silver"],
        vision_brand="Hydro Flask",
        vision_visible_features=["silver bottle", "insulated cap"],
        private_distinguishing_marks=["mountain sticker on side", "dented base"],
        alt_text="Silver Hydro Flask",
    )
    db_session.add(lost_item)
    db_session.commit()

    found_item = Item(
        report_type="FOUND",
        status="OPEN",
        title="Silver Hydro Flask Water Bottle",
        description=(
            "Found silver Hydro Flask near Science Quad Steps. "
            "Has a mountain sticker and dented base."
        ),
        category="Other",
        location_name="Science Quad Steps",
        location_zone="Science Quad",
        event_time=now - timedelta(hours=1),
        contact_handle="security@campus.edu",
    )
    db_session.add(found_item)
    db_session.flush()

    orchestrator = LostFoundOrchestrator()
    matches, submit_traces = await orchestrator.on_item_submitted(
        db=db_session,
        item=found_item,
        category_hint="Other",
    )

    assert len(matches) >= 1
    assert [t.agent_name for t in submit_traces] == [
        "VisionAgent",
        "MatcherAgent",
        "NotifierAgent",
    ]
    assert [t.step_order for t in submit_traces] == [1, 2, 3]
    assert found_item.status == "MATCHED"

    top_match = matches[0]
    claim, _ = await orchestrator.on_verification_started(
        db=db_session,
        match=top_match,
        claimant_handle="student1@campus.edu",
    )
    assert len(claim.questions) == 3

    verified_claim, verify_traces = await orchestrator.on_verification_submitted(
        db=db_session,
        match=top_match,
        claim=claim,
        answers=[
            "Mountain sticker on the side",
            "Dented base on the bottom",
            "Silver Hydro Flask lost at Science Quad Steps",
        ],
    )
    assert verified_claim.verdict == "VERIFIED"
    assert verified_claim.handover_code is not None
    assert [t.agent_name for t in verify_traces] == ["VerifierAgent", "NotifierAgent"]

    recovered_item, rec_traces = await orchestrator.on_recovery_confirmed(
        db=db_session,
        item=found_item,
        handover_code=verified_claim.handover_code,
    )
    assert recovered_item.status == "RECOVERED"
    assert len(rec_traces) == 1

    persisted_traces = list(
        db_session.scalars(select(AgentTrace).where(AgentTrace.item_id == found_item.id)).all()
    )
    assert len(persisted_traces) >= 6
