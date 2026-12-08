"""AgentTrace inspection endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.trace import AgentTrace
from backend.schemas.trace import AgentTraceListResponse, AgentTracePublic

router = APIRouter(prefix="/traces", tags=["traces"])


@router.get("", response_model=AgentTraceListResponse)
async def list_traces(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    item_id: str | None = Query(default=None),
    match_id: str | None = Query(default=None),
    trace_group_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> AgentTraceListResponse:
    """List inspectable agent execution traces filtered by item, match, or run group."""
    stmt = select(AgentTrace)
    count_stmt = select(func.count(AgentTrace.id))

    for col, val in (
        (AgentTrace.item_id, item_id),
        (AgentTrace.match_id, match_id),
        (AgentTrace.trace_group_id, trace_group_id),
    ):
        if val:
            stmt = stmt.where(col == val)
            count_stmt = count_stmt.where(col == val)

    total = int(db.scalar(count_stmt) or 0)
    rows = list(
        db.scalars(
            stmt.order_by(AgentTrace.created_at.desc(), AgentTrace.step_order.asc())
            .offset(offset)
            .limit(limit)
        ).all()
    )
    return AgentTraceListResponse(
        traces=[AgentTracePublic.model_validate(r) for r in rows],
        total=total,
        limit=limit,
        offset=offset,
    )
