"""Authentication, token verification, and endpoint protection tests."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient


def test_register_login_and_me_flow(client: TestClient) -> None:
    """Registering a new account issues a valid Bearer token for /auth/me and login."""
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Nair",
            "email": "priya.nair@campus.edu",
            "campus_id": "STU-9910",
            "password": "StrongPassword!2026",
        },
    )
    assert reg_resp.status_code == 201
    reg_data = reg_resp.json()
    assert reg_data["token_type"] == "bearer"
    assert reg_data["user"]["email"] == "priya.nair@campus.edu"
    assert reg_data["user"]["full_name"] == "Priya Nair"

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {reg_data['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "priya.nair@campus.edu"

    # Duplicate email registration returns 409 Conflict
    dup_resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Duplicate",
            "email": "priya.nair@campus.edu",
            "password": "AnotherPassword!2026",
        },
    )
    assert dup_resp.status_code == 409

    # Login with registered credentials succeeds
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "priya.nair@campus.edu", "password": "StrongPassword!2026"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["campus_id"] == "STU-9910"


def test_seeded_demo_login_and_invalid_password(client: TestClient) -> None:
    """Seeded demo student logs in cleanly and wrong passwords return 401."""
    ok_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "maheedhar@campus.edu", "password": "CampusDemo@2026"},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["user"]["full_name"] == "Maheedhar A."

    bad_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "maheedhar@campus.edu", "password": "WrongPassword!"},
    )
    assert bad_resp.status_code == 401


def test_protected_routes_require_valid_bearer_token(client: TestClient) -> None:
    """Unauthenticated or tampered requests to mutation endpoints return 401."""
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer tampered.token.here"},
        ).status_code
        == 401
    )

    unauth_item = client.post(
        "/api/v1/items",
        data={
            "report_type": "LOST",
            "title": "Unauthenticated Bag",
            "description": "Should require login",
            "location_name": "Main Library",
            "event_time": datetime.now(UTC).isoformat(),
        },
    )
    assert unauth_item.status_code == 401

    matches = client.get("/api/v1/matches").json()["matches"]
    match_id = matches[0]["id"]
    found_item_id = matches[0]["found_item"]["id"]

    assert (
        client.post(f"/api/v1/matches/{match_id}/verify/start", json={}).status_code == 401
    )
    assert (
        client.post(
            f"/api/v1/matches/{match_id}/verify/submit",
            json={"claim_id": "c1", "answers": ["a", "b", "c"]},
        ).status_code
        == 401
    )
    assert (
        client.patch(
            f"/api/v1/items/{found_item_id}/recover",
            json={"handover_code": "ABCDEF"},
        ).status_code
        == 401
    )


def test_authenticated_report_auto_populates_contact_handle(auth_client: TestClient) -> None:
    """Omitting contact_handle auto-populates from authenticated user's email."""
    resp = auth_client.post(
        "/api/v1/items",
        data={
            "report_type": "LOST",
            "title": "Black Umbrella",
            "description": "Compact black umbrella left near Engineering Hall.",
            "category": "Accessories",
            "location_name": "Engineering Hall",
            "location_zone": "Engineering",
            "event_time": datetime.now(UTC).isoformat(),
        },
    )
    assert resp.status_code == 201
    assert resp.json()["item"]["contact_hint"].startswith("ma***@campus.edu")

