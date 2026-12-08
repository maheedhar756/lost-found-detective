"""Item request and public response schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from backend.models.item import Item
from backend.schemas.trace import AgentTracePublic


def mask_contact_handle(handle: str) -> str:
    """Mask contact handle for public API responses while preserving hint."""
    cleaned = handle.strip()
    if "@" in cleaned:
        local, domain = cleaned.split("@", 1)
        prefix = local[:2] if len(local) >= 2 else local[:1]
        return f"{prefix}***@{domain}"
    if len(cleaned) <= 3:
        return f"{cleaned[:1]}**"
    return f"{cleaned[:2]}***{cleaned[-1:]}"


class ItemPublic(BaseModel):
    """Public representation of a lost or found item (protects private marks until verified)."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    report_type: Literal["LOST", "FOUND"]
    status: Literal["OPEN", "MATCHED", "VERIFIED", "RECOVERED"]
    title: str
    description: str
    category: str
    location_name: str
    location_zone: str
    event_time: datetime
    contact_hint: str
    image_url: str | None = None
    vision_colors: list[str]
    vision_brand: str | None = None
    vision_visible_features: list[str]
    private_distinguishing_marks: list[str] | None = None
    alt_text: str
    vision_source: str
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_orm_item(cls, item: Item) -> "ItemPublic":
        """Build a public item response, withholding private marks unless verified."""
        reveal_marks = item.status in ("VERIFIED", "RECOVERED")
        return cls(
            id=item.id,
            report_type=item.report_type,  # type: ignore[arg-type]
            status=item.status,  # type: ignore[arg-type]
            title=item.title,
            description=item.description,
            category=item.category,
            location_name=item.location_name,
            location_zone=item.location_zone,
            event_time=item.event_time,
            contact_hint=mask_contact_handle(item.contact_handle),
            image_url=item.image_url,
            vision_colors=list(item.vision_colors or []),
            vision_brand=item.vision_brand,
            vision_visible_features=list(item.vision_visible_features or []),
            private_distinguishing_marks=(
                list(item.private_distinguishing_marks or []) if reveal_marks else None
            ),
            alt_text=item.alt_text,
            vision_source=item.vision_source,
            created_at=item.created_at,
            updated_at=item.updated_at,
        )


class ItemListResponse(BaseModel):
    """Paginated list of public items."""

    items: list[ItemPublic]
    total: int
    limit: int
    offset: int


class ItemDetailResponse(BaseModel):
    """Detailed item view with matches and agent traces."""

    item: ItemPublic
    matches: list["MatchSummaryForItem"]
    traces: list[AgentTracePublic]


class MatchSummaryForItem(BaseModel):
    """Compact match summary embedded in item detail and creation responses."""

    id: str
    lost_item_id: str
    found_item_id: str
    visual_score: float
    text_score: float
    location_score: float
    time_score: float
    total_score: float
    rationale: str
    status: str
    counterpart_item: ItemPublic
    created_at: datetime


class ItemCreateResponse(BaseModel):
    """Response returned immediately after submitting a new lost or found report."""

    item: ItemPublic
    matches: list[MatchSummaryForItem]
    traces: list[AgentTracePublic]


class ItemRecoverRequest(BaseModel):
    """Request body to confirm item handover using a 6-character code."""

    handover_code: str = Field(..., min_length=6, max_length=12)


class ItemRecoverResponse(BaseModel):
    """Response confirming recovery status update."""

    item: ItemPublic
    message: str
