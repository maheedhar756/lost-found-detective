"""NotifierAgent: dispatches match/verification alerts, issues handover codes, tracks status."""

import secrets
import time

from sqlalchemy.orm import Session

from backend.models.item import Item
from backend.models.match import Match
from backend.models.notification import Notification

HANDOVER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


class NotifierAgent:
    """Handles autonomous notifications, handover code issuance, and recovery transitions."""

    name = "NotifierAgent"

    @staticmethod
    def generate_handover_code(length: int = 6) -> str:
        """Generate a cryptographically random 6-character alphanumeric handover code."""
        return "".join(secrets.choice(HANDOVER_ALPHABET) for _ in range(length))

    def notify_match_found(
        self,
        db: Session,
        match: Match,
        lost_item: Item,
        found_item: Item,
    ) -> tuple[list[Notification], int]:
        """Update item statuses to MATCHED and create alerts for both parties."""
        started = time.perf_counter()
        if lost_item.status == "OPEN":
            lost_item.status = "MATCHED"
        if found_item.status == "OPEN":
            found_item.status = "MATCHED"

        alert_lost = Notification(
            item_id=lost_item.id,
            match_id=match.id,
            recipient_handle=lost_item.contact_handle,
            event_type="MATCH_FOUND",
            title=f"Potential match found ({match.total_score:.0%})",
            message=(
                f"Your lost '{lost_item.title}' matched found '{found_item.title}' near "
                f"{found_item.location_name}. Complete ownership verification to unlock pickup."
            ),
        )
        alert_found = Notification(
            item_id=found_item.id,
            match_id=match.id,
            recipient_handle=found_item.contact_handle,
            event_type="MATCH_FOUND",
            title=f"Claim candidate matched ({match.total_score:.0%})",
            message=(
                f"Found item '{found_item.title}' matched a lost report for '{lost_item.title}'. "
                "Awaiting claimant ownership verification."
            ),
        )
        db.add(alert_lost)
        db.add(alert_found)
        elapsed = max(1, int((time.perf_counter() - started) * 1000))
        return [alert_lost, alert_found], elapsed

    def notify_verification_result(
        self,
        db: Session,
        match: Match,
        lost_item: Item,
        found_item: Item,
        verdict: str,
        confidence: float,
        claimant_handle: str,
    ) -> tuple[Notification, str | None, int]:
        """Issue 6-char handover code on VERIFIED and update item/match lifecycle statuses."""
        started = time.perf_counter()
        handover_code: str | None = None

        if verdict == "VERIFIED":
            handover_code = self.generate_handover_code()
            match.status = "VERIFIED"
            lost_item.status = "VERIFIED"
            found_item.status = "VERIFIED"
            notification = Notification(
                item_id=found_item.id,
                match_id=match.id,
                recipient_handle=claimant_handle,
                event_type="VERIFICATION_PASSED",
                title="Ownership Verified — Pickup Code Issued",
                message=(
                    f"Ownership confirmed ({confidence:.0%}) for '{found_item.title}'. "
                    f"Present handover code {handover_code} at {found_item.location_name} desk."
                ),
                handover_code=handover_code,
            )
        else:
            if verdict == "REJECTED":
                match.status = "REJECTED"
            notification = Notification(
                item_id=found_item.id,
                match_id=match.id,
                recipient_handle=claimant_handle,
                event_type="VERIFICATION_FAILED",
                title="Ownership Verification Requires Attention",
                message=(
                    f"Verification verdict: {verdict} ({confidence:.0%}) for '{found_item.title}'."
                ),
            )

        db.add(notification)
        elapsed = max(1, int((time.perf_counter() - started) * 1000))
        return notification, handover_code, elapsed

    def notify_recovery_confirmed(
        self,
        db: Session,
        item: Item,
        match: Match | None,
    ) -> tuple[Notification, int]:
        """Transition verified item(s) to RECOVERED and record confirmation notification."""
        started = time.perf_counter()
        item.status = "RECOVERED"
        if match is not None:
            if match.lost_item:
                match.lost_item.status = "RECOVERED"
            if match.found_item:
                match.found_item.status = "RECOVERED"

        notification = Notification(
            item_id=item.id,
            match_id=match.id if match else None,
            recipient_handle=item.contact_handle,
            event_type="RECOVERY_CONFIRMED",
            title="Item Recovery Completed",
            message=f"'{item.title}' has been marked RECOVERED after handover code verification.",
        )
        db.add(notification)
        elapsed = max(1, int((time.perf_counter() - started) * 1000))
        return notification, elapsed
