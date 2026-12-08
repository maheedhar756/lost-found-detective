"""Idempotent campus demo data seeder with pre-populated matches, traces, and alerts."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.agents.matcher_agent import MatcherAgent
from backend.agents.notifier_agent import NotifierAgent
from backend.core.auth import hash_password
from backend.models.item import Item
from backend.models.match import Match
from backend.models.trace import AgentTrace
from backend.models.user import User


def seed_demo_data(db: Session) -> bool:
    """Populate demo user, campus items, active matches, traces, and alerts if missing."""
    demo_email = "maheedhar@campus.edu"
    existing_user = db.scalar(select(User).where(User.email == demo_email))
    seeded_anything = False
    if existing_user is None:
        db.add(
            User(
                full_name="Maheedhar A.",
                email=demo_email,
                campus_id="STU-2026-041",
                password_hash=hash_password("CampusDemo@2026"),
            )
        )
        db.flush()
        seeded_anything = True

    existing_count = int(db.scalar(select(func.count(Item.id))) or 0)
    if existing_count > 0:
        if seeded_anything:
            db.commit()
        return seeded_anything

    now = datetime.now(UTC)

    demo_items = [
        Item(
            report_type="LOST",
            status="OPEN",
            title="Navy Herschel Canvas Backpack",
            description=(
                "Lost my navy blue Herschel canvas backpack near the 2nd floor study tables. "
                "Has a brass zipper pull with a faded blue carabiner, small ink stain inside the "
                "front pocket, and an M. Rivera luggage tag."
            ),
            category="Bags",
            location_name="Main Library 2nd Floor",
            location_zone="Library",
            event_time=now - timedelta(hours=5),
            contact_handle="mrivera@campus.edu",
            image_url="/api/v1/seed-assets/navy_backpack.svg",
            vision_colors=["navy", "blue", "gold"],
            vision_brand="Herschel",
            vision_visible_features=[
                "canvas backpack",
                "navy finish",
                "front zip pouch",
                "brass zipper",
            ],
            private_distinguishing_marks=[
                "Faded blue keychain carabiner clipped to brass zipper",
                "Small blue ink stain inside front pocket",
                "Luggage tag reading M. Rivera",
            ],
            alt_text="Navy Herschel canvas backpack with front pocket and brass zipper detail",
            vision_source="seed",
        ),
        Item(
            report_type="FOUND",
            status="OPEN",
            title="Dark Blue Canvas Daypack",
            description=(
                "Found a dark blue canvas daypack left beside the Main Library printer lounge. "
                "Brass zipper has a faded blue carabiner, slight ink mark in front pouch, "
                "and tag marked M. Rivera."
            ),
            category="Bags",
            location_name="Main Library Study Lounge",
            location_zone="Library",
            event_time=now - timedelta(hours=2),
            contact_handle="library-desk@campus.edu",
            image_url="/api/v1/seed-assets/navy_backpack_found.svg",
            vision_colors=["navy", "blue", "gold"],
            vision_brand="Herschel",
            vision_visible_features=[
                "canvas daypack",
                "dark blue finish",
                "front pouch",
                "brass zipper",
            ],
            private_distinguishing_marks=[
                "Faded blue carabiner attached to brass zipper pull",
                "Small ink stain inside the front pouch",
                "Name tag inside reading M. Rivera",
            ],
            alt_text="Found dark blue canvas daypack with front zip pocket and brass trim",
            vision_source="seed",
        ),
        Item(
            report_type="LOST",
            status="OPEN",
            title="White Wireless Earbuds in Charging Case",
            description=(
                "Dropped my white wireless earbuds charging case outside the Student Union cafe. "
                "Tiny gold star sticker inside lid and black replacement silicone tip on left bud."
            ),
            category="Electronics",
            location_name="Student Union Cafe Patio",
            location_zone="Student Union",
            event_time=now - timedelta(hours=7),
            contact_handle="jchen@campus.edu",
            image_url="/api/v1/seed-assets/wireless_earbuds.svg",
            vision_colors=["white", "silver"],
            vision_brand="Apple",
            vision_visible_features=[
                "white charging case",
                "compact rounded shell",
                "green LED indicator",
            ],
            private_distinguishing_marks=[
                "Tiny gold star sticker inside the charging lid",
                "Black replacement silicone tip on left earbud",
                "Micro scratch beside USB-C port",
            ],
            alt_text="White wireless earbuds charging case with green status LED",
            vision_source="seed",
        ),
        Item(
            report_type="FOUND",
            status="OPEN",
            title="White Wireless Earbuds Case",
            description=(
                "Turned in a white wireless earbuds charging case found under a Union table. "
                "Has a small gold star sticker inside the lid and mismatched black left ear tip."
            ),
            category="Electronics",
            location_name="Student Union Cafeteria",
            location_zone="Student Union",
            event_time=now - timedelta(hours=4),
            contact_handle="union-lostfound@campus.edu",
            image_url="/api/v1/seed-assets/wireless_earbuds.svg",
            vision_colors=["white", "silver"],
            vision_brand="Apple",
            vision_visible_features=["white earbuds case", "hinged lid", "green LED light"],
            private_distinguishing_marks=[
                "Small gold star sticker inside lid",
                "Left earbud fitted with black silicone tip",
                "Light scratch next to bottom charging port",
            ],
            alt_text="Found white wireless earbuds charging case turned in at Student Union",
            vision_source="seed",
        ),
        Item(
            report_type="FOUND",
            status="OPEN",
            title="Campus Student ID Card & Red Lanyard",
            description=(
                "Found a campus student ID badge attached to a red alumni lanyard near the "
                "Engineering Hall atrium elevators."
            ),
            category="IDs & Cards",
            location_name="Engineering Hall Atrium",
            location_zone="Engineering",
            event_time=now - timedelta(hours=3),
            contact_handle="eng-security@campus.edu",
            image_url="/api/v1/seed-assets/student_id.svg",
            vision_colors=["red", "blue", "white"],
            vision_brand=None,
            vision_visible_features=["student ID badge", "red lanyard", "metal clasp"],
            private_distinguishing_marks=[
                "Barcode on back ending in 4829",
                "Hairline crack on top-left laminate corner",
                "Alumni association pin clipped to lanyard",
            ],
            alt_text="Campus student ID card attached to a red fabric lanyard",
            vision_source="seed",
        ),
        Item(
            report_type="LOST",
            status="OPEN",
            title="Matte Black Fitness Smartwatch",
            description=(
                "Left my matte black fitness smartwatch on a bench in the Recreation Center "
                "locker room after evening swim practice."
            ),
            category="Accessories",
            location_name="Recreation Center Locker Room",
            location_zone="Athletics",
            event_time=now - timedelta(hours=10),
            contact_handle="akapur@campus.edu",
            image_url="/api/v1/seed-assets/smartwatch.svg",
            vision_colors=["black", "navy"],
            vision_brand="Garmin",
            vision_visible_features=["matte black bezel", "square OLED face", "silicone strap"],
            private_distinguishing_marks=[
                "Replaced navy fluoroelastomer strap",
                "Tiny air bubble under screen protector at bottom right",
                "Custom swimming lap widget on home screen",
            ],
            alt_text="Matte black fitness smartwatch showing digital clock and activity ring",
            vision_source="seed",
        ),
    ]

    for item in demo_items:
        db.add(item)
    db.flush()

    matcher = MatcherAgent()
    notifier = NotifierAgent()

    # Run Vision + Matcher + Notifier traces for the two seeded match pairs
    seeded_pairs = [(demo_items[0], demo_items[1]), (demo_items[2], demo_items[3])]
    for lost_item, found_item in seeded_pairs:
        trace_group_id = str(uuid4())
        db.add(
            AgentTrace(
                trace_group_id=trace_group_id,
                item_id=found_item.id,
                match_id=None,
                agent_name="VisionAgent",
                step_order=1,
                status="SUCCESS",
                input_summary={"title": found_item.title, "has_image": True},
                output_summary={
                    "category": found_item.category,
                    "colors": found_item.vision_colors,
                    "brand": found_item.vision_brand,
                    "private_marks_count": len(found_item.private_distinguishing_marks),
                    "source": "seed",
                },
                confidence=0.92,
                duration_ms=42,
            )
        )

        candidates, match_ms = matcher.find_matches(db=db, source_item=found_item, threshold=0.55)
        matched_cand = next(
            (c for c in candidates if c.lost_item.id == lost_item.id),
            candidates[0] if candidates else None,
        )
        if matched_cand is not None:
            match = Match(
                lost_item_id=matched_cand.lost_item.id,
                found_item_id=matched_cand.found_item.id,
                visual_score=matched_cand.visual_score,
                text_score=matched_cand.text_score,
                location_score=matched_cand.location_score,
                time_score=matched_cand.time_score,
                total_score=matched_cand.total_score,
                rationale=matched_cand.rationale,
                status="PENDING",
            )
            db.add(match)
            db.flush()

            db.add(
                AgentTrace(
                    trace_group_id=trace_group_id,
                    item_id=found_item.id,
                    match_id=match.id,
                    agent_name="MatcherAgent",
                    step_order=2,
                    status="SUCCESS",
                    input_summary={"source_item_id": found_item.id, "threshold": 0.55},
                    output_summary={
                        "matches_found": 1,
                        "top_score": match.total_score,
                    },
                    confidence=match.total_score,
                    duration_ms=match_ms,
                )
            )

            alerts, notify_ms = notifier.notify_match_found(
                db=db,
                match=match,
                lost_item=lost_item,
                found_item=found_item,
            )
            db.add(
                AgentTrace(
                    trace_group_id=trace_group_id,
                    item_id=found_item.id,
                    match_id=match.id,
                    agent_name="NotifierAgent",
                    step_order=3,
                    status="SUCCESS",
                    input_summary={"match_id": match.id, "total_score": match.total_score},
                    output_summary={
                        "notifications_dispatched": len(alerts),
                        "item_status": found_item.status,
                    },
                    confidence=match.total_score,
                    duration_ms=notify_ms,
                )
            )

    db.commit()
    return True
