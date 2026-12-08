"""Database query and pagination helpers for Lost & Found items."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from backend.models.item import Item
from backend.models.match import Match
from backend.models.trace import AgentTrace
from backend.schemas.item import ItemPublic, MatchSummaryForItem
from backend.schemas.trace import AgentTracePublic


def list_items_paginated(
    db: Session,
    limit: int = 12,
    offset: int = 0,
    report_type: str | None = None,
    status_filter: str | None = None,
    category: str | None = None,
    query_text: str | None = None,
) -> tuple[list[ItemPublic], int]:
    """Return paginated, filtered public items ordered newest-first."""
    stmt = select(Item)
    count_stmt = select(func.count(Item.id))

    filters = []
    if report_type:
        filters.append(Item.report_type == report_type.upper())
    if status_filter:
        filters.append(Item.status == status_filter.upper())
    if category:
        filters.append(Item.category == category)
    if query_text and query_text.strip():
        pattern = f"%{query_text.strip()}%"
        filters.append(
            or_(
                Item.title.ilike(pattern),
                Item.description.ilike(pattern),
                Item.location_name.ilike(pattern),
                Item.location_zone.ilike(pattern),
            )
        )

    for condition in filters:
        stmt = stmt.where(condition)
        count_stmt = count_stmt.where(condition)

    total = int(db.scalar(count_stmt) or 0)
    rows = list(
        db.scalars(stmt.order_by(Item.created_at.desc()).offset(offset).limit(limit)).all()
    )
    return [ItemPublic.from_orm_item(row) for row in rows], total


def get_item_detail_payload(
    db: Session,
    item: Item,
) -> tuple[ItemPublic, list[MatchSummaryForItem], list[AgentTracePublic]]:
    """Load associated matches and traces for a single item without N+1 queries."""
    matches = list(
        db.scalars(
            select(Match)
            .where(or_(Match.lost_item_id == item.id, Match.found_item_id == item.id))
            .order_by(Match.total_score.desc())
        ).all()
    )

    match_summaries: list[MatchSummaryForItem] = []
    match_ids = [m.id for m in matches]
    for m in matches:
        counterpart = m.found_item if m.lost_item_id == item.id else m.lost_item
        match_summaries.append(
            MatchSummaryForItem(
                id=m.id,
                lost_item_id=m.lost_item_id,
                found_item_id=m.found_item_id,
                visual_score=m.visual_score,
                text_score=m.text_score,
                location_score=m.location_score,
                time_score=m.time_score,
                total_score=m.total_score,
                rationale=m.rationale,
                status=m.status,
                counterpart_item=ItemPublic.from_orm_item(counterpart),
                created_at=m.created_at,
            )
        )

    trace_condition = AgentTrace.item_id == item.id
    if match_ids:
        trace_condition = or_(AgentTrace.item_id == item.id, AgentTrace.match_id.in_(match_ids))

    traces = list(
        db.scalars(
            select(AgentTrace)
            .where(trace_condition)
            .order_by(AgentTrace.created_at.desc(), AgentTrace.step_order.asc())
            .limit(40)
        ).all()
    )
    return (
        ItemPublic.from_orm_item(item),
        match_summaries,
        [AgentTracePublic.model_validate(t) for t in traces],
    )
