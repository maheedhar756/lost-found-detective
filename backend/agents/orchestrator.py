"""LostFoundOrchestrator: coordinates all 4 agents and persists AgentTrace logs."""

import time
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.agents.matcher_agent import MatcherAgent
from backend.agents.notifier_agent import NotifierAgent
from backend.agents.verifier_agent import MAX_VERIFICATION_ATTEMPTS, VerifierAgent
from backend.agents.vision_agent import VisionAgent
from backend.core.config import get_settings
from backend.models.item import Item
from backend.models.match import Match
from backend.models.trace import AgentTrace
from backend.models.verification import VerificationClaim


class LostFoundOrchestrator:
    """Coordinates VisionAgent -> MatcherAgent -> VerifierAgent -> NotifierAgent pipelines."""

    def __init__(self) -> None:
        self.vision_agent = VisionAgent()
        self.matcher_agent = MatcherAgent()
        self.verifier_agent = VerifierAgent()
        self.notifier_agent = NotifierAgent()

    async def on_item_submitted(
        self,
        db: Session,
        item: Item,
        category_hint: str | None = None,
    ) -> tuple[list[Match], list[AgentTrace]]:
        """Run Vision -> Matcher -> Notifier pipeline for a newly submitted item."""
        trace_group_id = str(uuid4())
        traces: list[AgentTrace] = []
        settings = get_settings()

        # Step 1: VisionAgent
        vision_res = self.vision_agent.analyze(
            title=item.title,
            description=item.description,
            category_hint=category_hint,
            image_local_path=item.image_local_path,
        )
        item.category = vision_res.category
        item.vision_colors = vision_res.colors
        item.vision_brand = vision_res.brand
        item.vision_visible_features = vision_res.visible_features
        item.private_distinguishing_marks = vision_res.private_distinguishing_marks
        item.alt_text = vision_res.alt_text
        item.vision_source = vision_res.source
        db.flush()

        traces.append(
            self._record_trace(
                db=db,
                trace_group_id=trace_group_id,
                item_id=item.id,
                match_id=None,
                agent_name=self.vision_agent.name,
                step_order=1,
                status="SUCCESS" if vision_res.source == "gemini" else "FALLBACK",
                input_summary={
                    "title": item.title,
                    "has_image": bool(item.image_local_path),
                    "category_hint": category_hint,
                },
                output_summary={
                    "category": vision_res.category,
                    "colors": vision_res.colors,
                    "brand": vision_res.brand,
                    "visible_features": vision_res.visible_features,
                    "private_marks_count": len(vision_res.private_distinguishing_marks),
                    "source": vision_res.source,
                },
                confidence=vision_res.confidence,
                duration_ms=vision_res.duration_ms,
            )
        )

        # Step 2: MatcherAgent
        candidates, match_ms = self.matcher_agent.find_matches(
            db=db,
            source_item=item,
            threshold=settings.match_threshold,
        )
        created_matches: list[Match] = []
        for cand in candidates:
            existing = db.scalar(
                select(Match).where(
                    Match.lost_item_id == cand.lost_item.id,
                    Match.found_item_id == cand.found_item.id,
                )
            )
            if existing is not None:
                created_matches.append(existing)
                continue

            match = Match(
                lost_item_id=cand.lost_item.id,
                found_item_id=cand.found_item.id,
                visual_score=cand.visual_score,
                text_score=cand.text_score,
                location_score=cand.location_score,
                time_score=cand.time_score,
                total_score=cand.total_score,
                rationale=cand.rationale,
                status="PENDING",
            )
            db.add(match)
            db.flush()
            created_matches.append(match)

        traces.append(
            self._record_trace(
                db=db,
                trace_group_id=trace_group_id,
                item_id=item.id,
                match_id=created_matches[0].id if created_matches else None,
                agent_name=self.matcher_agent.name,
                step_order=2,
                status="SUCCESS",
                input_summary={
                    "source_item_id": item.id,
                    "report_type": item.report_type,
                    "threshold": settings.match_threshold,
                },
                output_summary={
                    "matches_found": len(created_matches),
                    "top_score": created_matches[0].total_score if created_matches else 0.0,
                },
                confidence=created_matches[0].total_score if created_matches else None,
                duration_ms=match_ms,
            )
        )

        # Step 3: NotifierAgent (if any match met threshold)
        if created_matches:
            top_match = created_matches[0]
            alerts, notify_ms = self.notifier_agent.notify_match_found(
                db=db,
                match=top_match,
                lost_item=top_match.lost_item,
                found_item=top_match.found_item,
            )
            traces.append(
                self._record_trace(
                    db=db,
                    trace_group_id=trace_group_id,
                    item_id=item.id,
                    match_id=top_match.id,
                    agent_name=self.notifier_agent.name,
                    step_order=3,
                    status="SUCCESS",
                    input_summary={"match_id": top_match.id, "total_score": top_match.total_score},
                    output_summary={
                        "notifications_dispatched": len(alerts),
                        "item_status": item.status,
                    },
                    confidence=top_match.total_score,
                    duration_ms=notify_ms,
                )
            )

        db.commit()
        db.refresh(item)
        for m in created_matches:
            db.refresh(m)
        return created_matches, traces

    async def on_verification_started(
        self,
        db: Session,
        match: Match,
        claimant_handle: str,
    ) -> tuple[VerificationClaim, list[AgentTrace]]:
        """Generate 3 ownership verification questions via VerifierAgent."""
        existing = db.scalar(
            select(VerificationClaim)
            .where(
                VerificationClaim.match_id == match.id,
                VerificationClaim.claimant_handle == claimant_handle,
            )
            .order_by(VerificationClaim.created_at.desc())
        )
        if existing is not None:
            return existing, []

        found_item = match.found_item
        q_res = self.verifier_agent.generate_questions(found_item)
        claim = VerificationClaim(
            match_id=match.id,
            claimant_handle=claimant_handle,
            questions=q_res.questions,
            expected_answers_context=q_res.expected_context,
            attempt_count=0,
            verdict="PENDING",
        )
        db.add(claim)
        db.flush()

        trace_group_id = str(uuid4())
        trace = self._record_trace(
            db=db,
            trace_group_id=trace_group_id,
            item_id=found_item.id,
            match_id=match.id,
            agent_name=self.verifier_agent.name,
            step_order=1,
            status="SUCCESS" if q_res.source == "gemini" else "FALLBACK",
            input_summary={"match_id": match.id, "action": "generate_questions"},
            output_summary={"question_count": len(q_res.questions), "source": q_res.source},
            confidence=q_res.confidence,
            duration_ms=q_res.duration_ms,
        )
        db.commit()
        db.refresh(claim)
        return claim, [trace]

    async def on_verification_submitted(
        self,
        db: Session,
        match: Match,
        claim: VerificationClaim,
        answers: list[str],
    ) -> tuple[VerificationClaim, list[AgentTrace]]:
        """Evaluate submitted answers, enforce 3-attempt lockout, and issue handover code."""
        if claim.verdict == "VERIFIED":
            return claim, []

        if claim.attempt_count >= MAX_VERIFICATION_ATTEMPTS:
            claim.verdict = "REJECTED"
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Maximum verification attempts (3) exceeded. This claim is locked.",
            )

        found_item = match.found_item
        lost_item = match.lost_item

        claim.attempt_count += 1
        claim.submitted_answers = answers

        eval_res = self.verifier_agent.evaluate_answers(
            claim=claim,
            submitted_answers=answers,
            found_item=found_item,
        )

        verdict = eval_res.verdict
        notes = eval_res.evaluation_notes
        if verdict != "VERIFIED" and claim.attempt_count >= MAX_VERIFICATION_ATTEMPTS:
            verdict = "REJECTED"
            notes = (
                f"{notes} Maximum attempts ({MAX_VERIFICATION_ATTEMPTS}) reached; claim locked."
            )

        claim.verdict = verdict
        claim.confidence_score = eval_res.confidence_score
        claim.evaluation_notes = notes

        trace_group_id = str(uuid4())
        traces: list[AgentTrace] = [
            self._record_trace(
                db=db,
                trace_group_id=trace_group_id,
                item_id=found_item.id,
                match_id=match.id,
                agent_name=self.verifier_agent.name,
                step_order=1,
                status="SUCCESS" if eval_res.source == "gemini" else "FALLBACK",
                input_summary={
                    "claim_id": claim.id,
                    "attempt_number": claim.attempt_count,
                },
                output_summary={
                    "verdict": verdict,
                    "confidence_score": eval_res.confidence_score,
                    "source": eval_res.source,
                },
                confidence=eval_res.confidence_score,
                duration_ms=eval_res.duration_ms,
            )
        ]

        _, handover_code, notify_ms = self.notifier_agent.notify_verification_result(
            db=db,
            match=match,
            lost_item=lost_item,
            found_item=found_item,
            verdict=verdict,
            confidence=eval_res.confidence_score,
            claimant_handle=claim.claimant_handle,
        )
        if handover_code:
            claim.handover_code = handover_code

        traces.append(
            self._record_trace(
                db=db,
                trace_group_id=trace_group_id,
                item_id=found_item.id,
                match_id=match.id,
                agent_name=self.notifier_agent.name,
                step_order=2,
                status="SUCCESS",
                input_summary={"verdict": verdict},
                output_summary={
                    "handover_code_issued": bool(handover_code),
                    "item_status": found_item.status,
                },
                confidence=eval_res.confidence_score,
                duration_ms=notify_ms,
            )
        )

        db.commit()
        db.refresh(claim)
        return claim, traces

    async def on_recovery_confirmed(
        self,
        db: Session,
        item: Item,
        handover_code: str,
    ) -> tuple[Item, list[AgentTrace]]:
        """Validate 6-character handover code and mark item/match RECOVERED."""
        started = time.perf_counter()
        normalized_code = handover_code.strip().upper()
        claim = db.scalar(
            select(VerificationClaim).where(
                VerificationClaim.handover_code == normalized_code,
                VerificationClaim.verdict == "VERIFIED",
            )
        )
        if claim is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or unverified handover code.",
            )

        match = db.get(Match, claim.match_id)
        if match is None or item.id not in (match.lost_item_id, match.found_item_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Handover code does not belong to this item.",
            )

        _, notify_ms = self.notifier_agent.notify_recovery_confirmed(db=db, item=item, match=match)
        trace = self._record_trace(
            db=db,
            trace_group_id=str(uuid4()),
            item_id=item.id,
            match_id=match.id,
            agent_name=self.notifier_agent.name,
            step_order=1,
            status="SUCCESS",
            input_summary={"item_id": item.id, "action": "confirm_recovery"},
            output_summary={"new_status": "RECOVERED"},
            confidence=1.0,
            duration_ms=max(notify_ms, int((time.perf_counter() - started) * 1000)),
        )
        db.commit()
        db.refresh(item)
        return item, [trace]

    @staticmethod
    def _record_trace(
        db: Session,
        trace_group_id: str,
        item_id: str | None,
        match_id: str | None,
        agent_name: str,
        step_order: int,
        status: str,
        input_summary: dict[str, object],
        output_summary: dict[str, object],
        confidence: float | None,
        duration_ms: int,
    ) -> AgentTrace:
        trace = AgentTrace(
            trace_group_id=trace_group_id,
            item_id=item_id,
            match_id=match_id,
            agent_name=agent_name,
            step_order=step_order,
            status=status,
            input_summary=input_summary,
            output_summary=output_summary,
            confidence=confidence,
            duration_ms=duration_ms,
        )
        db.add(trace)
        db.flush()
        return trace
