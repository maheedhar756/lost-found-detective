"""Ownership verification request and response schemas."""

from pydantic import BaseModel, Field, field_validator


class VerificationQuestionPublic(BaseModel):
    """Targeted ownership question (never contains expected answers)."""

    id: str
    prompt: str
    aspect: str


class VerificationStartRequest(BaseModel):
    """Request payload to start or resume a 3-question ownership claim."""

    claimant_handle: str | None = Field(default=None, max_length=120)

    @field_validator("claimant_handle")
    @classmethod
    def strip_handle(cls, value: str | None) -> str | None:
        """Trim whitespace when handle is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if cleaned and len(cleaned) < 2:
            raise ValueError("Claimant handle must be at least 2 characters.")
        return cleaned or None


class VerificationStartResponse(BaseModel):
    """Response with 3 verification questions and remaining attempt count."""

    claim_id: str
    match_id: str
    questions: list[VerificationQuestionPublic]
    attempts_remaining: int
    verdict: str
    handover_code: str | None = None


class VerificationSubmitRequest(BaseModel):
    """Submitted claimant answers for the 3 verification questions."""

    claim_id: str = Field(..., min_length=1, max_length=64)
    answers: list[str] = Field(..., min_length=3, max_length=3)

    @field_validator("answers")
    @classmethod
    def validate_answers(cls, values: list[str]) -> list[str]:
        """Ensure each of the 3 answers is non-empty."""
        cleaned = [v.strip() for v in values]
        if any(not v for v in cleaned):
            raise ValueError("All 3 verification answers must be provided.")
        return cleaned


class VerificationSubmitResponse(BaseModel):
    """Result of VerifierAgent evaluation for a verification attempt."""

    claim_id: str
    match_id: str
    verdict: str
    confidence_score: float
    attempts_remaining: int
    evaluation_notes: str
    handover_code: str | None = None
