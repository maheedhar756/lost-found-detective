"""Match response schemas."""

from datetime import datetime

from pydantic import BaseModel

from backend.models.match import Match
from backend.schemas.item import ItemPublic


class MatchPublic(BaseModel):
    """Public match record with 4-signal score breakdown and counterpart items."""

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
    lost_item: ItemPublic
    found_item: ItemPublic
    created_at: datetime

    @classmethod
    def from_orm_match(cls, match: Match) -> "MatchPublic":
        """Serialize Match ORM record using privacy-safe public items."""
        return cls(
            id=match.id,
            lost_item_id=match.lost_item_id,
            found_item_id=match.found_item_id,
            visual_score=match.visual_score,
            text_score=match.text_score,
            location_score=match.location_score,
            time_score=match.time_score,
            total_score=match.total_score,
            rationale=match.rationale,
            status=match.status,
            lost_item=ItemPublic.from_orm_item(match.lost_item),
            found_item=ItemPublic.from_orm_item(match.found_item),
            created_at=match.created_at,
        )


class MatchListResponse(BaseModel):
    """Paginated list of matches."""

    matches: list[MatchPublic]
    total: int
    limit: int
    offset: int
