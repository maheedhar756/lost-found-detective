"""Notification feed endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.notification import Notification
from backend.schemas.notification import NotificationListResponse, NotificationPublic

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationListResponse)
async def list_notifications(
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    unread_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> NotificationListResponse:
    """List autonomous NotifierAgent alerts ordered newest-first."""
    stmt = select(Notification)
    count_stmt = select(func.count(Notification.id))
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
        count_stmt = count_stmt.where(Notification.is_read.is_(False))

    total = int(db.scalar(count_stmt) or 0)
    unread_count = int(
        db.scalar(select(func.count(Notification.id)).where(Notification.is_read.is_(False))) or 0
    )
    rows = list(
        db.scalars(stmt.order_by(Notification.created_at.desc()).offset(offset).limit(limit)).all()
    )
    return NotificationListResponse(
        notifications=[NotificationPublic.model_validate(n) for n in rows],
        unread_count=unread_count,
        total=total,
        limit=limit,
        offset=offset,
    )


@router.patch("/{notification_id}/read", response_model=NotificationPublic)
async def mark_notification_read(
    notification_id: str,
    db: Session = Depends(get_db),
) -> NotificationPublic:
    """Mark a single notification as read."""
    notification = db.get(Notification, notification_id)
    if notification is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return NotificationPublic.model_validate(notification)
