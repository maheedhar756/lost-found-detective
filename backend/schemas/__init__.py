"""Pydantic v2 request and response schemas."""

from backend.schemas.auth import AuthTokenResponse, LoginRequest, RegisterRequest, UserResponse
from backend.schemas.item import (
    ItemCreateResponse,
    ItemDetailResponse,
    ItemListResponse,
    ItemPublic,
    ItemRecoverRequest,
    ItemRecoverResponse,
)
from backend.schemas.match import MatchListResponse, MatchPublic
from backend.schemas.notification import NotificationListResponse, NotificationPublic
from backend.schemas.trace import AgentTraceListResponse, AgentTracePublic
from backend.schemas.verification import (
    VerificationQuestionPublic,
    VerificationStartRequest,
    VerificationStartResponse,
    VerificationSubmitRequest,
    VerificationSubmitResponse,
)

__all__ = [
    "RegisterRequest",
    "LoginRequest",
    "UserResponse",
    "AuthTokenResponse",
    "ItemPublic",
    "ItemListResponse",
    "ItemDetailResponse",
    "ItemCreateResponse",
    "ItemRecoverRequest",
    "ItemRecoverResponse",
    "MatchPublic",
    "MatchListResponse",
    "VerificationQuestionPublic",
    "VerificationStartRequest",
    "VerificationStartResponse",
    "VerificationSubmitRequest",
    "VerificationSubmitResponse",
    "NotificationPublic",
    "NotificationListResponse",
    "AgentTracePublic",
    "AgentTraceListResponse",
]
