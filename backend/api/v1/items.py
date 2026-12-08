"""Item endpoints: list, detail, create (with image upload), and recovery confirmation."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from backend.agents.orchestrator import LostFoundOrchestrator
from backend.core.auth import get_current_user
from backend.core.config import get_settings
from backend.core.database import get_db
from backend.core.firebase_admin import sync_item_to_firestore, sync_match_to_firestore
from backend.core.image_utils import validate_and_save_image
from backend.core.security import get_client_ip, rate_limiter
from backend.models.item import Item
from backend.models.user import User
from backend.schemas.item import (
    ItemCreateResponse,
    ItemDetailResponse,
    ItemListResponse,
    ItemPublic,
    ItemRecoverRequest,
    ItemRecoverResponse,
    MatchSummaryForItem,
)
from backend.schemas.trace import AgentTracePublic
from backend.services.item_service import get_item_detail_payload, list_items_paginated

router = APIRouter(prefix="/items", tags=["items"])
orchestrator = LostFoundOrchestrator()


@router.get("", response_model=ItemListResponse)
async def list_items(
    limit: int = Query(default=12, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    report_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> ItemListResponse:
    """List lost and found items with pagination, filtering, and search."""
    items, total = list_items_paginated(
        db=db,
        limit=limit,
        offset=offset,
        report_type=report_type,
        status_filter=status_filter,
        category=category,
        query_text=q,
    )
    return ItemListResponse(items=items, total=total, limit=limit, offset=offset)


@router.get("/{item_id}", response_model=ItemDetailResponse)
async def get_item(item_id: str, db: Session = Depends(get_db)) -> ItemDetailResponse:
    """Retrieve a single item with its matches and agent execution trace."""
    item = db.get(Item, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")
    item_pub, matches, traces = get_item_detail_payload(db, item)
    return ItemDetailResponse(item=item_pub, matches=matches, traces=traces)


@router.post("", response_model=ItemCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_item(
    request: Request,
    report_type: Annotated[str, Form(...)],
    title: Annotated[str, Form(...)],
    description: Annotated[str, Form(...)],
    location_name: Annotated[str, Form(...)],
    event_time: Annotated[str, Form(...)],
    contact_handle: Annotated[str | None, Form()] = None,
    category: Annotated[str, Form()] = "Other",
    location_zone: Annotated[str, Form()] = "Campus Core",
    image: Annotated[UploadFile | None, File()] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemCreateResponse:
    """Submit a new Lost or Found report and run the multi-agent pipeline."""
    settings = get_settings()
    rate_limiter.check("report", get_client_ip(request), settings.rate_limit_report_per_minute)

    norm_type = report_type.strip().upper()
    if norm_type not in {"LOST", "FOUND"}:
        raise HTTPException(
            status_code=422,
            detail="report_type must be LOST or FOUND.",
        )

    clean_title = title.strip()
    clean_desc = description.strip()
    clean_loc = location_name.strip()
    clean_contact = (
        contact_handle.strip()
        if contact_handle and contact_handle.strip()
        else current_user.email
    )
    if len(clean_title) < 3 or len(clean_desc) < 5 or len(clean_loc) < 2:
        raise HTTPException(
            status_code=422,
            detail="Title, description, and location must not be blank.",
        )

    try:
        parsed_time = datetime.fromisoformat(event_time.replace("Z", "+00:00"))
        if parsed_time.tzinfo is None:
            parsed_time = parsed_time.replace(tzinfo=UTC)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail="Invalid event_time ISO-8601 timestamp.",
        ) from exc

    image_url: str | None = None
    image_local_path: str | None = None
    if image is not None and image.filename:
        safe_name, saved_path = await validate_and_save_image(
            upload=image,
            upload_dir=settings.upload_path,
            max_bytes=settings.max_upload_bytes,
            max_dimension=settings.max_image_dimension,
        )
        image_url = f"/api/v1/uploads/{safe_name}"
        image_local_path = str(saved_path)

    new_item = Item(
        report_type=norm_type,
        status="OPEN",
        title=clean_title[:160],
        description=clean_desc[:2000],
        category=category.strip() or "Other",
        location_name=clean_loc[:120],
        location_zone=location_zone.strip() or "Campus Core",
        event_time=parsed_time,
        contact_handle=clean_contact[:120],
        image_url=image_url,
        image_local_path=image_local_path,
    )
    db.add(new_item)
    db.flush()

    created_matches, traces = await orchestrator.on_item_submitted(
        db=db,
        item=new_item,
        category_hint=category.strip() or None,
    )

    sync_item_to_firestore(new_item)
    for m in created_matches:
        sync_match_to_firestore(m)
        if m.lost_item_id != new_item.id and m.lost_item is not None:
            sync_item_to_firestore(m.lost_item)
        if m.found_item_id != new_item.id and m.found_item is not None:
            sync_item_to_firestore(m.found_item)

    match_summaries = [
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
            counterpart_item=ItemPublic.from_orm_item(
                m.found_item if m.lost_item_id == new_item.id else m.lost_item
            ),
            created_at=m.created_at,
        )
        for m in created_matches
    ]

    return ItemCreateResponse(
        item=ItemPublic.from_orm_item(new_item),
        matches=match_summaries,
        traces=[AgentTracePublic.model_validate(t) for t in traces],
    )


@router.patch("/{item_id}/recover", response_model=ItemRecoverResponse)
async def recover_item(
    item_id: str,
    payload: ItemRecoverRequest,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemRecoverResponse:
    """Confirm physical handover using the 6-character recovery code."""
    item = db.get(Item, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")
    if item.status == "RECOVERED":
        return ItemRecoverResponse(
            item=ItemPublic.from_orm_item(item),
            message="Item is already marked RECOVERED.",
        )

    updated_item, _ = await orchestrator.on_recovery_confirmed(
        db=db,
        item=item,
        handover_code=payload.handover_code,
    )
    sync_item_to_firestore(updated_item)
    return ItemRecoverResponse(
        item=ItemPublic.from_orm_item(updated_item),
        message="Handover confirmed. Item status updated to RECOVERED.",
    )
