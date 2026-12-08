"""Application settings loaded via Pydantic BaseSettings."""

import secrets
import tempfile
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_data_dir() -> Path:
    """Return a cross-platform writable directory for SQLite and uploads."""
    base = Path(tempfile.gettempdir()) / "findguard"
    base.mkdir(parents=True, exist_ok=True)
    return base


class Settings(BaseSettings):
    """FindGuard AI runtime configuration."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "FindGuard AI"
    environment: str = "development"
    port: int = 8080

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    firebase_service_account_json: str = ""
    secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    auth_token_ttl_seconds: int = 86400

    database_url: str = Field(
        default_factory=lambda: f"sqlite:///{(_default_data_dir() / 'lostfound.db').as_posix()}"
    )
    upload_dir: str = Field(
        default_factory=lambda: str(_default_data_dir() / "uploads")
    )

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"
    max_upload_bytes: int = 5 * 1024 * 1024
    max_image_dimension: int = 1024
    rate_limit_report_per_minute: int = 15
    rate_limit_verify_per_minute: int = 20
    rate_limit_auth_per_minute: int = 20
    match_threshold: float = 0.55

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def upload_path(self) -> Path:
        """Ensure and return the upload directory Path."""
        path = Path(self.upload_dir)
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings instance."""
    settings = Settings()
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    if settings.database_url.startswith("sqlite:///"):
        db_file = Path(settings.database_url.removeprefix("sqlite:///"))
        db_file.parent.mkdir(parents=True, exist_ok=True)
    return settings
