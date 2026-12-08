"""Match listing and ownership verification endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from backend.agents.orchestrator import LostFoundOrchestrator
from backend.agents.verifier_agent import MAX_VERIFICATION_ATTEMPTS
from backend.core.auth import get_current_user
from backend.core.config import get_settings
from backend.core.database import get_db
from backend.core.firebase_admin import sync_item_to_firestore, sync_match_to_firestore
from backend.core.security import get_client_ip, rate_limiter
from backend.models.match import Match
from backend.models.user import User
from backend.models.verification import VerificationClaim
from backend.schemas.match import MatchListResponse, MatchPublic
from backend.schemas.verification import (
    VerificationQuestionPublic,
    VerificationStartRequest,
    VerificationStartResponse,
    VerificationSubmitRequest,
    VerificationSubmitResponse,
)

router = APIRouter(prefix="/matches", tags=["matches"])
orchestrator = LostFoundOrchestrator()


@router.get("", response_model=MatchListResponse)
async def list_matches(
    limit: int = Query(default=12, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    item_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> MatchListResponse:
    """Return paginated matches with 4-factor score breakdowns."""
    stmt = select(Match)
    count_stmt = select(func.count(Match.id))

    if item_id:
        cond = or_(Match.lost_item_id == item_id, Match.found_item_id == item_id)
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)
    if status_filter:
        cond = Match.status == status_filter.upper()
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    total = int(db.scalar(count_stmt) or 0)
    rows = list(
        db.scalars(stmt.order_by(Match.total_score.desc()).offset(offset).limit(limit)).all()
    )
    return MatchListResponse(
        matches=[MatchPublic.from_orm_match(m) for m in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("/{match_id}/verify/start", response_model=VerificationStartResponse)
async def start_verification(
    match_id: str,
    payload: VerificationStartRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationStartResponse:
    """Start or resume a 3-question ownership verification challenge."""
    settings = get_settings()
    rate_limiter.check("verify", get_client_ip(request), settings.rate_limit_verify_per_minute)

    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    claimant = payload.claimant_handle or current_user.email
    claim, _ = await orchestrator.on_verification_started(
        db=db,
        match=match,
        claimant_handle=claimant,
    )
    attempts_remaining = max(0, MAX_VERIFICATION_ATTEMPTS - claim.attempt_count)
    return VerificationStartResponse(
        claim_id=claim.id,
        match_id=match.id,
        questions=[VerificationQuestionPublic(**q) for q in claim.questions],
        attempts_remaining=attempts_remaining,
        verdict=claim.verdict,
        handover_code=claim.handover_code if claim.verdict == "VERIFIED" else None,
    )


@router.post("/{match_id}/verify/submit", response_model=VerificationSubmitResponse)
async def submit_verification(
    match_id: str,
    payload: VerificationSubmitRequest,
    request: Request,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationSubmitResponse:
    """Evaluate claimant's 3 answers via VerifierAgent and issue handover code on pass."""
    settings = get_settings()
    rate_limiter.check("verify", get_client_ip(request), settings.rate_limit_verify_per_minute)

    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    claim = db.get(VerificationClaim, payload.claim_id)
    if claim is None or claim.match_id != match_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification claim not found for this match.",
        )

    updated_claim, _ = await orchestrator.on_verification_submitted(
        db=db,
        match=match,
        claim=claim,
        answers=payload.answers,
    )
    sync_match_to_firestore(match)
    if match.lost_item is not None:
        sync_item_to_firestore(match.lost_item)
    if match.found_item is not None:
        sync_item_to_firestore(match.found_item)
    attempts_remaining = max(0, MAX_VERIFICATION_ATTEMPTS - updated_claim.attempt_count)
    return VerificationSubmitResponse(
        claim_id=updated_claim.id,
        match_id=match.id,
        verdict=updated_claim.verdict,
        confidence_score=float(updated_claim.confidence_score or 0.0),
        attempts_remaining=attempts_remaining,
        evaluation_notes=updated_claim.evaluation_notes or "",
        handover_code=updated_claim.handover_code
        if updated_claim.verdict == "VERIFIED"
        else None,
    )
