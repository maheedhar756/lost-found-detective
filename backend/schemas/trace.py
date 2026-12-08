"""Agent trace response schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AgentTracePublic(BaseModel):
    """Inspectable execution log for an individual agent step."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    trace_group_id: str
    item_id: str | None = None
    match_id: str | None = None
    agent_name: str
    step_order: int
    status: str
    input_summary: dict[str, object]
    output_summary: dict[str, object]
    confidence: float | None = None
    duration_ms: int
    created_at: datetime


class AgentTraceListResponse(BaseModel):
    """Paginated list of agent trace entries."""

    traces: list[AgentTracePublic]
    total: int
    limit: int
    offset: int
