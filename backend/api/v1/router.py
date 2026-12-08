"""API v1 router, healthcheck, and safe image/seed-asset serving."""

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.api.v1 import auth, items, matches, notifications, traces
from backend.core.config import get_settings
from backend.core.database import get_db
from backend.core.firebase_admin import is_firebase_admin_configured
from backend.core.image_utils import validate_seed_filename, validate_upload_filename

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(auth.router)
api_v1_router.include_router(items.router)
api_v1_router.include_router(matches.router)
api_v1_router.include_router(notifications.router)
api_v1_router.include_router(traces.router)

SEED_IMAGES_DIR = Path(__file__).resolve().parents[2] / "static" / "seed_images"


@api_v1_router.get("/health", tags=["system"])
async def healthcheck(db: Session = Depends(get_db)) -> dict[str, object]:
    """Return service health, database connectivity, and Gemini readiness flag."""
    settings = get_settings()
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "db_ok": True,
        "gemini_configured": bool(settings.gemini_api_key.strip()),
        "firebase_configured": is_firebase_admin_configured(),
    }


@api_v1_router.get("/uploads/{filename}", tags=["assets"])
async def serve_uploaded_image(filename: str) -> FileResponse:
    """Serve sanitized uploaded images using strict uuid4 filename validation."""
    safe_name = validate_upload_filename(filename)
    settings = get_settings()
    upload_root = settings.upload_path.resolve()
    target = (upload_root / safe_name).resolve()
    if target.parent != upload_root or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found.")
    return FileResponse(target)


@api_v1_router.get("/seed-assets/{filename}", tags=["assets"])
async def serve_seed_asset(filename: str) -> FileResponse:
    """Serve bundled demo SVG/PNG seed assets safely."""
    safe_name = validate_seed_filename(filename)
    seed_root = SEED_IMAGES_DIR.resolve()
    target = (seed_root / safe_name).resolve()
    if target.parent != seed_root or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found.")
    media_type = "image/svg+xml" if target.suffix == ".svg" else "image/png"
    return FileResponse(target, media_type=media_type)
