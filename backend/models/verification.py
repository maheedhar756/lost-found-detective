"""Ownership verification claim ORM model."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from backend.core.database import Base


def utcnow() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


class VerificationClaim(Base):
    """Tracks 3-question ownership verification claims and attempt limits."""

    __tablename__ = "verification_claims"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    match_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("matches.id", ondelete="CASCADE"), index=True
    )
    claimant_handle: Mapped[str] = mapped_column(String(120))

    questions: Mapped[list[dict[str, str]]] = mapped_column(JSON, default=list)
    expected_answers_context: Mapped[list[str]] = mapped_column(JSON, default=list)
    submitted_answers: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)

    attempt_count: Mapped[int] = mapped_column(Integer, default=0)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    verdict: Mapped[str] = mapped_column(String(20), default="PENDING", index=True)
    evaluation_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    handover_code: Mapped[str | None] = mapped_column(String(12), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
