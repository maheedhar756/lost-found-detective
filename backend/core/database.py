"""SQLAlchemy 2.0 database engine, session factory, and cold-start initializer."""

from collections.abc import Generator
from pathlib import Path
from threading import Lock

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.core.config import get_settings


class Base(DeclarativeBase):
    """Declarative base for all SQLAlchemy ORM models."""


_cold_start_lock = Lock()


def build_engine(database_url: str | None = None):
    """Create a SQLAlchemy engine with SQLite threading support when needed."""
    url = database_url or get_settings().database_url
    connect_args: dict[str, object] = {}
    if url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        if url.startswith("sqlite:///") and ":memory:" not in url:
            db_path = Path(url.removeprefix("sqlite:///"))
            db_path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(url, connect_args=connect_args, future=True)


engine = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)


def init_db(target_engine=None) -> None:
    """Create all database tables if they do not exist."""
    import backend.models  # noqa: F401

    Base.metadata.create_all(bind=target_engine or engine)


def ensure_db_ready(db: Session) -> None:
    """Idempotently create tables and seed demo data on serverless cold starts."""
    from backend.models.item import Item
    from backend.services.seed_service import seed_demo_data

    with _cold_start_lock:
        init_db(db.get_bind())
        item_count = int(db.scalar(select(func.count(Item.id))) or 0)
        if item_count == 0:
            seed_demo_data(db)


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped database session per FastAPI request."""
    db = SessionLocal()
    try:
        ensure_db_ready(db)
        yield db
    finally:
        db.close()
