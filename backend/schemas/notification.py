"""Notification response schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationPublic(BaseModel):
    """Public representation of a NotifierAgent alert."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str | None = None
    match_id: str | None = None
    recipient_handle: str
    event_type: str
    title: str
    message: str
    handover_code: str | None = None
    is_read: bool
    created_at: datetime


class NotificationListResponse(BaseModel):
    """Paginated notification feed with unread count."""

    notifications: list[NotificationPublic]
    unread_count: int
    total: int
    limit: int
    offset: int
