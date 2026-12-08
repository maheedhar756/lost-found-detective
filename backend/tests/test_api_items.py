"""API integration tests for items, seeding, pagination, image upload, and privacy."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient
from PIL import Image

from backend.tests.conftest import make_test_image_bytes


def test_health_and_seeded_demo_state(client: TestClient) -> None:
    """Startup seeds items, active matches, traces, and notifications immediately."""
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.json()["db_ok"] is True

    items_resp = client.get("/api/v1/items?limit=10&offset=0")
    assert items_resp.status_code == 200
    data = items_resp.json()
    assert data["total"] == 6
    assert len(data["items"]) == 6

    # Ensure private distinguishing marks are withheld and contact is masked
    for item in data["items"]:
        assert item["private_distinguishing_marks"] is None
        assert "***" in item["contact_hint"]

    matches_resp = client.get("/api/v1/matches")
    assert matches_resp.status_code == 200
    assert matches_resp.json()["total"] >= 2

    notif_resp = client.get("/api/v1/notifications")
    assert notif_resp.status_code == 200
    assert notif_resp.json()["unread_count"] >= 2

    traces_resp = client.get("/api/v1/traces")
    assert traces_resp.status_code == 200
    assert traces_resp.json()["total"] >= 4


def test_item_filtering_search_and_pagination(client: TestClient) -> None:
    """List endpoint supports limit/offset pagination and type/search filters."""
    page1 = client.get("/api/v1/items?limit=2&offset=0").json()
    page2 = client.get("/api/v1/items?limit=2&offset=2").json()
    assert len(page1["items"]) == 2
    assert len(page2["items"]) == 2
    assert page1["items"][0]["id"] != page2["items"][0]["id"]

    filtered = client.get("/api/v1/items?report_type=LOST&q=Herschel").json()
    assert filtered["total"] == 1
    assert "Herschel" in filtered["items"][0]["title"]


def test_create_item_resizes_image_and_serves_uuid_asset(
    auth_client: TestClient,
    isolated_env,
) -> None:
    """Uploading a large valid PNG resizes it to <= 1024px and saves under a uuid4 name."""
    large_png = make_test_image_bytes(width=1600, height=1200, color=(20, 45, 110), fmt="PNG")
    resp = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "LOST",
            "title": "Blue Mechanical Keyboard",
            "description": "Lost custom blue keyboard with artisan keycap in Engineering Hall.",
            "category": "Electronics",
            "location_name": "Engineering Hall Room 204",
            "location_zone": "Engineering",
            "event_time": datetime.now(UTC).isoformat(),
            "contact_handle": "coder@campus.edu",
        },
        files={"image": ("../../evil_name.png", large_png, "image/png")},
    )
    assert resp.status_code == 201
    payload = resp.json()
    item = payload["item"]
    assert item["image_url"].startswith("/api/v1/uploads/")
    assert "evil_name" not in item["image_url"]
    assert item["private_distinguishing_marks"] is None
    assert len(payload["traces"]) >= 2

    filename = item["image_url"].split("/")[-1]
    saved_file = isolated_env["upload_dir"] / filename
    assert saved_file.exists()
    with Image.open(saved_file) as img:
        assert max(img.size) <= 1024

    fetch_img = auth_client.get(item["image_url"])
    assert fetch_img.status_code == 200


def test_create_item_rejects_invalid_payloads(auth_client: TestClient) -> None:
    """Invalid report_type or malformed event_time yields 422."""
    bad_type = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "STOLEN",
            "title": "Valid Title",
            "description": "Valid description text",
            "location_name": "Library",
            "event_time": datetime.now(UTC).isoformat(),
            "contact_handle": "user@campus.edu",
        },
    )
    assert bad_type.status_code == 422

    bad_time = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "LOST",
            "title": "Valid Title",
            "description": "Valid description text",
            "location_name": "Library",
            "event_time": "not-a-timestamp",
            "contact_handle": "user@campus.edu",
        },
    )
    assert bad_time.status_code == 422
