"""Shared Gemini SDK helper and structured trace dataclasses."""

import json
import re
from dataclasses import dataclass
from typing import Any

from backend.core.config import get_settings


@dataclass(slots=True)
class StepTracePayload:
    """Structured output recorded as an AgentTrace row by LostFoundOrchestrator."""

    agent_name: str
    status: str  # SUCCESS | FALLBACK | FAILED
    input_summary: dict[str, Any]
    output_summary: dict[str, Any]
    confidence: float | None
    duration_ms: int


def extract_json_object(raw_text: str) -> dict[str, Any] | None:
    """Parse JSON from an LLM response, tolerating markdown code fences."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


def get_gemini_client() -> Any | None:
    """Return a google-genai Client if GEMINI_API_KEY is configured, else None."""
    settings = get_settings()
    if not settings.gemini_api_key.strip():
        return None
    try:
        from google import genai

        return genai.Client(api_key=settings.gemini_api_key.strip())
    except Exception:
        return None
