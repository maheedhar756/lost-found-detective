"""Security tests: upload validation, path traversal, headers, and rate limiting."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from backend.core import config
from backend.core.security import rate_limiter


def test_security_headers_and_csp(client: TestClient) -> None:
    """All responses carry defensive security headers and preview-safe CSP."""
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Frame-Options"] == "DENY"
    assert resp.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    csp = resp.headers["Content-Security-Policy"]
    assert "img-src 'self' data: blob:" in csp


def test_rejects_oversized_upload(auth_client: TestClient) -> None:
    """Uploads exceeding 5 MB are rejected with 413."""
    oversized = b"\x89PNG\r\n\x1a\n" + (b"0" * (5 * 1024 * 1024 + 64))
    resp = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "FOUND",
            "title": "Oversized Upload Test",
            "description": "Testing max upload size enforcement",
            "location_name": "Main Library",
            "event_time": datetime.now(UTC).isoformat(),
            "contact_handle": "tester@campus.edu",
        },
        files={"image": ("huge.png", oversized, "image/png")},
    )
    assert resp.status_code == 413


def test_rejects_spoofed_image_and_bad_mime(auth_client: TestClient) -> None:
    """Spoofed executable/text bytes disguised as JPEG or invalid MIME are rejected with 400."""
    spoofed = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "FOUND",
            "title": "Spoofed File Test",
            "description": "Testing Pillow magic byte verification",
            "location_name": "Main Library",
            "event_time": datetime.now(UTC).isoformat(),
            "contact_handle": "tester@campus.edu",
        },
        files={"image": ("malware.jpg", b"#!/bin/sh\necho pwned\n", "image/jpeg")},
    )
    assert spoofed.status_code == 400

    bad_mime = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "FOUND",
            "title": "Bad MIME Test",
            "description": "Testing disallowed MIME type rejection",
            "location_name": "Main Library",
            "event_time": datetime.now(UTC).isoformat(),
            "contact_handle": "tester@campus.edu",
        },
        files={"image": ("doc.pdf", b"%PDF-1.4...", "application/pdf")},
    )
    assert bad_mime.status_code == 400


def test_blocks_path_traversal_on_asset_routes(client: TestClient) -> None:
    """Path traversal attempts on upload and seed-asset endpoints are rejected."""
    r1 = client.get("/api/v1/uploads/..%2F..%2Fetc%2Fpasswd")
    assert r1.status_code in (400, 404)

    r2 = client.get("/api/v1/seed-assets/../../main.py")
    assert r2.status_code in (400, 404)

    r3 = client.get("/api/v1/uploads/not-a-uuid.png")
    assert r3.status_code == 400


def test_rate_limiting_on_report_creation(auth_client: TestClient, monkeypatch) -> None:
    """Exceeding per-minute report creation rate limit returns HTTP 429."""
    monkeypatch.setenv("RATE_LIMIT_REPORT_PER_MINUTE", "2")
    config.get_settings.cache_clear()
    rate_limiter.reset()

    payload = {
        "report_type": "LOST",
        "title": "Rate Limit Umbrella",
        "description": "Black umbrella left near Student Union",
        "location_name": "Student Union",
        "event_time": datetime.now(UTC).isoformat(),
        "contact_handle": "rl@campus.edu",
    }
    assert auth_client.post("/api/v1/items", data=payload).status_code == 201
    assert auth_client.post("/api/v1/items", data=payload).status_code == 201
    third = auth_client.post("/api/v1/items", data=payload)
    assert third.status_code == 429
