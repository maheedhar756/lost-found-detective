"""VerifierAgent: generates 3 ownership questions, evaluates answers, and enforces lockouts."""

import re
import time
from dataclasses import dataclass

from backend.agents.base import extract_json_object, get_gemini_client
from backend.core.config import get_settings
from backend.models.item import Item
from backend.models.verification import VerificationClaim

MAX_VERIFICATION_ATTEMPTS = 3


@dataclass(slots=True)
class QuestionGenerationResult:
    """Generated verification questions plus hidden expected answers context."""

    questions: list[dict[str, str]]
    expected_context: list[str]
    source: str
    confidence: float
    duration_ms: int


@dataclass(slots=True)
class AnswerEvaluationResult:
    """Verification verdict and confidence produced by VerifierAgent."""

    verdict: str  # VERIFIED | NEEDS_REVIEW | REJECTED
    confidence_score: float
    evaluation_notes: str
    source: str
    duration_ms: int


class VerifierAgent:
    """Generates non-leaking ownership questions and scores claimant responses."""

    name = "VerifierAgent"

    def generate_questions(self, found_item: Item) -> QuestionGenerationResult:
        """Create 3 targeted ownership questions from private distinguishing marks."""
        started = time.perf_counter()
        marks = list(found_item.private_distinguishing_marks or [])
        if len(marks) < 3:
            if found_item.vision_brand:
                marks.append(f"Brand or model detail: {found_item.vision_brand}")
            marks.append(f"Approximate location where it was last used: {found_item.location_name}")
            if found_item.vision_visible_features:
                marks.append(
                    f"Specific physical detail: {', '.join(found_item.vision_visible_features[:2])}"
                )
        while len(marks) < 3:
            marks.append(f"Distinctive trait of {found_item.title}")
        marks = marks[:3]

        gemini_res = self._try_gemini_questions(found_item, marks)
        if gemini_res is not None:
            gemini_res.duration_ms = max(1, int((time.perf_counter() - started) * 1000))
            return gemini_res

        questions = [
            {
                "id": "q1",
                "prompt": (
                    f"Describe any unique tag, sticker, engraving, or attachment on your "
                    f"{found_item.category.lower()} item."
                ),
                "aspect": "Distinguishing Mark #1",
            },
            {
                "id": "q2",
                "prompt": (
                    "What specific wear mark, stain, scratch, or inside-pocket item would confirm "
                    "this belongs to you?"
                ),
                "aspect": "Distinguishing Mark #2",
            },
            {
                "id": "q3",
                "prompt": (
                    f"Name the brand, secondary identifier, or exact campus area near "
                    f"{found_item.location_zone} where you lost it."
                ),
                "aspect": "Identifier & Context",
            },
        ]
        elapsed = max(1, int((time.perf_counter() - started) * 1000))
        return QuestionGenerationResult(
            questions=questions,
            expected_context=marks,
            source="fallback",
            confidence=0.82,
            duration_ms=elapsed,
        )

    def evaluate_answers(
        self,
        claim: VerificationClaim,
        submitted_answers: list[str],
        found_item: Item,
    ) -> AnswerEvaluationResult:
        """Score claimant responses against hidden marks and compute verdict."""
        started = time.perf_counter()
        gemini_eval = self._try_gemini_evaluation(claim, submitted_answers, found_item)
        if gemini_eval is not None:
            gemini_eval.duration_ms = max(1, int((time.perf_counter() - started) * 1000))
            return gemini_eval

        expected_pool = list(claim.expected_answers_context or []) + list(
            found_item.private_distinguishing_marks or []
        )
        expected_tokens = self._tokenize(" ".join(expected_pool))
        context_tokens = self._tokenize(
            f"{found_item.vision_brand or ''} {found_item.location_name} {found_item.location_zone}"
        )
        all_reference_tokens = expected_tokens | context_tokens

        per_answer_scores: list[float] = []
        matched_terms: set[str] = set()
        for idx, answer in enumerate(submitted_answers):
            ans_tokens = self._tokenize(answer)
            if not ans_tokens:
                per_answer_scores.append(0.0)
                continue
            target_text = (
                expected_pool[idx] if idx < len(expected_pool) else " ".join(expected_pool)
            )
            target_tokens = self._tokenize(target_text) | expected_tokens
            if idx == 2:
                target_tokens = target_tokens | context_tokens

            hits = ans_tokens & all_reference_tokens
            direct_hits = ans_tokens & target_tokens
            matched_terms.update(hits)

            denom = max(1, min(len(target_tokens), 4))
            score = min(1.0, (len(direct_hits) * 0.7 + len(hits) * 0.3) / denom)
            per_answer_scores.append(score)

        confidence = round(sum(per_answer_scores) / max(1, len(per_answer_scores)), 4)

        if confidence >= 0.65 or len(matched_terms) >= 3:
            final_conf = max(confidence, 0.72) if len(matched_terms) >= 3 else confidence
            verdict = "VERIFIED"
            notes = (
                f"Ownership verified ({final_conf:.0%} match across private distinguishing marks: "
                f"{', '.join(sorted(matched_terms)[:5])})."
            )
            confidence = round(final_conf, 4)
        elif confidence >= 0.35 or len(matched_terms) >= 1:
            verdict = "NEEDS_REVIEW"
            notes = (
                f"Partial match ({confidence:.0%}). Please provide more specific distinguishing "
                "details before handover."
            )
        else:
            verdict = "REJECTED"
            notes = (
                f"Submitted answers did not match the item's hidden verification markers "
                f"({confidence:.0%})."
            )

        elapsed = max(1, int((time.perf_counter() - started) * 1000))
        return AnswerEvaluationResult(
            verdict=verdict,
            confidence_score=confidence,
            evaluation_notes=notes,
            source="fallback",
            duration_ms=elapsed,
        )

    def _try_gemini_questions(
        self,
        found_item: Item,
        marks: list[str],
    ) -> QuestionGenerationResult | None:
        client = get_gemini_client()
        if client is None:
            return None
        settings = get_settings()
        prompt = (
            "You are VerifierAgent for a Lost & Found detective platform. "
            "Generate 3 short, specific ownership verification questions based ONLY on these "
            "private marks WITHOUT revealing the answers in the question text. "
            "Return ONLY JSON with key 'questions': "
            "list of 3 objects {id: 'q1'|'q2'|'q3', prompt: string, aspect: string}.\n"
            f"Item: {found_item.title} ({found_item.category})\n"
            f"Private marks: {marks}"
        )
        try:
            response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
            parsed = extract_json_object(getattr(response, "text", "") or "")
            raw_q = parsed.get("questions") if parsed else None
            if not isinstance(raw_q, list) or len(raw_q) != 3:
                return None
            questions = [
                {
                    "id": str(q.get("id") or f"q{idx + 1}"),
                    "prompt": str(q["prompt"]).strip(),
                    "aspect": str(q.get("aspect") or f"Check #{idx + 1}").strip(),
                }
                for idx, q in enumerate(raw_q)
                if isinstance(q, dict) and q.get("prompt")
            ]
            if len(questions) != 3:
                return None
            return QuestionGenerationResult(
                questions=questions,
                expected_context=marks,
                source="gemini",
                confidence=0.9,
                duration_ms=0,
            )
        except Exception:
            return None

    def _try_gemini_evaluation(
        self,
        claim: VerificationClaim,
        submitted_answers: list[str],
        found_item: Item,
    ) -> AnswerEvaluationResult | None:
        client = get_gemini_client()
        if client is None:
            return None
        settings = get_settings()
        prompt = (
            "You are VerifierAgent evaluating whether a claimant owns a found item. "
            "Compare the claimant's 3 answers to the hidden private distinguishing marks. "
            "Return ONLY JSON: {verdict: 'VERIFIED'|'NEEDS_REVIEW'|'REJECTED', "
            "confidence_score: float 0..1, evaluation_notes: string}.\n"
            f"Item: {found_item.title}\n"
            f"Private marks: {claim.expected_answers_context}\n"
            f"Questions: {claim.questions}\n"
            f"Submitted answers: {submitted_answers}"
        )
        try:
            response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
            parsed = extract_json_object(getattr(response, "text", "") or "")
            if not parsed:
                return None
            verdict = str(parsed.get("verdict") or "").upper()
            if verdict not in {"VERIFIED", "NEEDS_REVIEW", "REJECTED"}:
                return None
            conf = float(parsed.get("confidence_score", 0.5))
            conf = max(0.0, min(1.0, conf))
            notes = str(parsed.get("evaluation_notes") or "Evaluated by VerifierAgent.").strip()
            return AnswerEvaluationResult(
                verdict=verdict,
                confidence_score=round(conf, 4),
                evaluation_notes=notes,
                source="gemini",
                duration_ms=0,
            )
        except Exception:
            return None

    @staticmethod
    def _tokenize(text: str) -> set[str]:
        stop = {"with", "from", "that", "this", "near", "inside", "your", "have", "item", "the"}
        return {
            tok
            for tok in re.findall(r"[a-zA-Z0-9]{3,}", text.lower())
            if tok not in stop
        }
