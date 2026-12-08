"""Shared pytest fixtures for isolated offline backend testing."""

from collections.abc import Generator
from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session, sessionmaker

from backend.core import config, database
from backend.core.firebase_admin import reset_firebase_cache
from backend.core.security import rate_limiter
from backend.main import create_app
from backend.services.seed_service import seed_demo_data


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Provide an isolated SQLite DB, upload dir, and cleared settings cache per test."""
    db_file = tmp_path / "test_lostfound.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", "")
    monkeypatch.setenv("SECRET_KEY", "pytest-deterministic-signing-key-32bytes")
    monkeypatch.setenv("RATE_LIMIT_REPORT_PER_MINUTE", "15")
    monkeypatch.setenv("RATE_LIMIT_VERIFY_PER_MINUTE", "20")
    monkeypatch.setenv("RATE_LIMIT_AUTH_PER_MINUTE", "20")

    config.get_settings.cache_clear()
    rate_limiter.reset()
    reset_firebase_cache()

    test_engine = database.build_engine(f"sqlite:///{db_file.as_posix()}")
    test_session_local = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
        class_=Session,
    )
    monkeypatch.setattr(database, "engine", test_engine)
    monkeypatch.setattr(database, "SessionLocal", test_session_local)

    database.init_db(test_engine)
    with test_session_local() as db:
        seed_demo_data(db)

    yield {
        "engine": test_engine,
        "session_factory": test_session_local,
        "upload_dir": upload_dir,
    }

    test_engine.dispose()
    config.get_settings.cache_clear()
    rate_limiter.reset()
    reset_firebase_cache()


@pytest.fixture()
def db_session(isolated_env) -> Generator[Session, None, None]:
    """Yield an isolated SQLAlchemy session."""
    factory = isolated_env["session_factory"]
    with factory() as session:
        yield session


@pytest.fixture()
def client(isolated_env) -> Generator[TestClient, None, None]:
    """Yield a FastAPI TestClient wired to the isolated DB session."""
    app = create_app()
    factory = isolated_env["session_factory"]

    def override_get_db() -> Generator[Session, None, None]:
        with factory() as session:
            yield session

    app.dependency_overrides[database.get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def auth_client(client: TestClient) -> TestClient:
    """Return a TestClient authenticated as the seeded demo student."""
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "maheedhar@campus.edu", "password": "CampusDemo@2026"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    client.headers.update({"Authorization": f"Bearer {token}"})
    return client


def make_test_image_bytes(
    width: int = 200,
    height: int = 160,
    color: tuple[int, int, int] = (24, 48, 120),
    fmt: str = "PNG",
) -> bytes:
    """Generate an in-memory PNG/JPEG/WEBP image buffer for upload tests."""
    buf = BytesIO()
    img = Image.new("RGB", (width, height), color=color)
    img.save(buf, format=fmt)
    return buf.getvalue()
