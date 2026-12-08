"""Tests for optional Firebase Admin Firestore mirroring."""

import json
import sys
from datetime import UTC, datetime
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend.core import firebase_admin as fb_mod
from backend.models.item import Item
from backend.models.match import Match


def test_health_reports_firebase_disabled_when_env_empty(client: TestClient) -> None:
    """Healthcheck includes firebase_configured=False when credentials are absent."""
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.json()["firebase_configured"] is False
    assert fb_mod.is_firebase_admin_configured() is False


def test_sync_helpers_no_op_safely_when_unconfigured(isolated_env: dict[str, object]) -> None:
    """Sync helpers return False cleanly without raising when unconfigured."""
    item = Item(
        id="item-1",
        report_type="LOST",
        status="OPEN",
        title="Test Item",
        description="Test description",
        category="Other",
        location_name="Library",
        location_zone="Library",
        event_time=datetime.now(UTC),
        contact_handle="u@campus.edu",
    )
    match = Match(
        id="match-1",
        lost_item_id="item-1",
        found_item_id="item-2",
        visual_score=0.8,
        text_score=0.8,
        location_score=0.9,
        time_score=0.9,
        total_score=0.83,
        rationale="Test rationale",
        status="PENDING",
    )
    assert fb_mod.sync_item_to_firestore(item) is False
    assert fb_mod.sync_match_to_firestore(match) is False


def test_firebase_private_key_newline_normalization_and_sync(
    isolated_env: dict[str, object],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Escaped \\n sequences in private_key are normalized and Firestore writes succeed."""
    fb_mod.reset_firebase_cache()
    captured_certs: list[dict[str, object]] = []
    written_docs: list[tuple[str, str, dict[str, object]]] = []

    class FakeDoc:
        def __init__(self, collection_name: str, doc_id: str) -> None:
            self.collection_name = collection_name
            self.doc_id = doc_id

        def set(self, payload: dict[str, object], merge: bool = False) -> None:
            assert merge is True
            written_docs.append((self.collection_name, self.doc_id, payload))

    class FakeCollection:
        def __init__(self, name: str) -> None:
            self.name = name

        def document(self, doc_id: str) -> FakeDoc:
            return FakeDoc(self.name, doc_id)

    class FakeFirestoreClient:
        @staticmethod
        def collection(name: str) -> FakeCollection:
            return FakeCollection(name)

    fake_firebase_admin = SimpleNamespace(
        _apps=[],
        initialize_app=lambda cred: fake_firebase_admin._apps.append(cred),
        credentials=SimpleNamespace(
            Certificate=lambda d: captured_certs.append(d) or d,
        ),
        firestore=SimpleNamespace(client=lambda: FakeFirestoreClient()),
    )

    monkeypatch.setitem(sys.modules, "firebase_admin", fake_firebase_admin)
    monkeypatch.setitem(sys.modules, "firebase_admin.credentials", fake_firebase_admin.credentials)
    monkeypatch.setitem(sys.modules, "firebase_admin.firestore", fake_firebase_admin.firestore)

    cred_payload = {
        "type": "service_account",
        "project_id": "findguard-demo",
        "private_key": "-----BEGIN PRIVATE KEY-----\\nLINE1\\n-----END PRIVATE KEY-----\\n",
        "client_email": "firebase@findguard-demo.iam.gserviceaccount.com",
    }
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", json.dumps(cred_payload))

    assert fb_mod.is_firebase_admin_configured() is True

    item = Item(
        id="i-sync",
        report_type="FOUND",
        status="OPEN",
        title="Synced Bottle",
        description="Green bottle",
        category="Other",
        location_name="Quad",
        location_zone="Science Quad",
        event_time=datetime.now(UTC),
        contact_handle="desk@campus.edu",
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    assert fb_mod.sync_item_to_firestore(item) is True
    assert len(captured_certs) == 1
    assert "\nLINE1\n" in str(captured_certs[0]["private_key"])
    assert "\\n" not in str(captured_certs[0]["private_key"])
    assert written_docs[0][0] == "items"
    assert written_docs[0][1] == "i-sync"
    assert "private_distinguishing_marks" not in written_docs[0][2]

    fb_mod.reset_firebase_cache()


def test_sync_handles_invalid_json_without_raising(
    isolated_env: dict[str, object],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Malformed FIREBASE_SERVICE_ACCOUNT_JSON fails gracefully with False."""
    fb_mod.reset_firebase_cache()
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", "{not-valid-json")
    assert fb_mod.is_firebase_admin_configured() is False
    assert fb_mod.get_firestore_client() is None
