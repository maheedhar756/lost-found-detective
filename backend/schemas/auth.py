"""Authentication request and response Pydantic schemas."""

import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterRequest(BaseModel):
    """Payload to register a new campus user account."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    campus_id: str | None = Field(default=None, max_length=40)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        """Trim and validate full name."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        """Normalize and validate email format."""
        cleaned = value.strip().lower()
        if not EMAIL_RE.match(cleaned):
            raise ValueError("Please enter a valid campus email address.")
        return cleaned

    @field_validator("campus_id")
    @classmethod
    def clean_campus_id(cls, value: str | None) -> str | None:
        """Normalize optional campus ID."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class LoginRequest(BaseModel):
    """Payload to authenticate an existing user."""

    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        """Normalize email for lookup."""
        return value.strip().lower()


class UserResponse(BaseModel):
    """Public user profile returned to authenticated clients."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str
    campus_id: str | None = None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    """Bearer access token response paired with user profile."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserResponse

