"""Lost and Found item ORM model."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import JSON, DateTime, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from backend.core.database import Base


def utcnow() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


class Item(Base):
    """Represents a lost or found item report with cached VisionAgent attributes."""

    __tablename__ = "items"
    __table_args__ = (
        Index("ix_items_status_category", "status", "category"),
        Index("ix_items_created_at_desc", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    report_type: Mapped[str] = mapped_column(String(10), index=True)  # LOST | FOUND
    status: Mapped[str] = mapped_column(String(16), default="OPEN", index=True)

    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(64), index=True)
    location_name: Mapped[str] = mapped_column(String(120))
    location_zone: Mapped[str] = mapped_column(String(64), default="Campus Core")
    event_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    contact_handle: Mapped[str] = mapped_column(String(120))

    image_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    image_local_path: Mapped[str | None] = mapped_column(String(512), nullable=True)

    vision_colors: Mapped[list[str]] = mapped_column(JSON, default=list)
    vision_brand: Mapped[str | None] = mapped_column(String(80), nullable=True)
    vision_visible_features: Mapped[list[str]] = mapped_column(JSON, default=list)
    private_distinguishing_marks: Mapped[list[str]] = mapped_column(JSON, default=list)
    alt_text: Mapped[str] = mapped_column(String(300), default="Reported lost or found item")
    vision_source: Mapped[str] = mapped_column(String(24), default="fallback")

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )
