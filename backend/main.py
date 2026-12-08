"""FastAPI application entrypoint serving /api/v1/* and the React SPA."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.api.v1.router import api_v1_router
from backend.core import database
from backend.core.config import get_settings
from backend.core.security import SecurityHeadersMiddleware
from backend.services.seed_service import seed_demo_data

FRONTEND_DIST_DIR = Path(__file__).resolve().parents[1] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite/DB tables and seed demo items on startup."""
    database.init_db()
    with database.SessionLocal() as db:
        seed_demo_data(db)
    yield


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    app.include_router(api_v1_router)

    if FRONTEND_DIST_DIR.is_dir():
        assets_dir = FRONTEND_DIST_DIR / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="spa-assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found.")
            candidate = (FRONTEND_DIST_DIR / full_path).resolve()
            if (
                full_path
                and candidate.is_file()
                and FRONTEND_DIST_DIR.resolve() in candidate.parents
            ):
                return FileResponse(candidate)
            return FileResponse(FRONTEND_DIST_DIR / "index.html")

    return app


app = create_app()
