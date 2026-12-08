"""Safe Firebase Admin Firestore mirroring helper (optional, non-blocking)."""

import json
import logging
import os
from threading import Lock
from typing import Any

from backend.core.config import get_settings
from backend.models.item import Item
from backend.models.match import Match

logger = logging.getLogger(__name__)

_init_lock = Lock()
_cached_raw_json: str | None = None
_firestore_client: Any | None = None


def _get_raw_credentials_json() -> str:
    """Return FIREBASE_SERVICE_ACCOUNT_JSON from environment or settings."""
    env_val = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    if env_val:
        return env_val
    return get_settings().firebase_service_account_json.strip()


def is_firebase_admin_configured() -> bool:
    """Return True when FIREBASE_SERVICE_ACCOUNT_JSON contains a valid JSON object."""
    raw = _get_raw_credentials_json()
    if not raw:
        return False
    try:
        parsed = json.loads(raw)
        return isinstance(parsed, dict) and bool(parsed.get("project_id"))
    except (ValueError, TypeError):
        return False


def get_firestore_client() -> Any | None:
    """Lazily initialize Firebase Admin SDK and return a Firestore client, or None."""
    global _cached_raw_json, _firestore_client

    raw = _get_raw_credentials_json()
    if not raw:
        return None

    with _init_lock:
        if _firestore_client is not None and _cached_raw_json == raw:
            return _firestore_client

        try:
            import firebase_admin
            from firebase_admin import credentials, firestore

            cred_dict = json.loads(raw)
            if not isinstance(cred_dict, dict):
                raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON must be a JSON object.")

            private_key = cred_dict.get("private_key")
            if isinstance(private_key, str):
                cred_dict["private_key"] = private_key.replace("\\n", "\n")

            if not firebase_admin._apps:
                cred = credentials.Certificate(cred_dict)
                firebase_admin.initialize_app(cred)

            _firestore_client = firestore.client()
            _cached_raw_json = raw
            return _firestore_client
        except Exception as exc:
            logger.warning("Firebase Admin initialization skipped: %s", exc)
            _firestore_client = None
            _cached_raw_json = None
            return None


def reset_firebase_cache() -> None:
    """Reset cached Firestore client state (primarily for unit tests)."""
    global _cached_raw_json, _firestore_client
    with _init_lock:
        _cached_raw_json = None
        _firestore_client = None


def sync_item_to_firestore(item: Item) -> bool:
    """Mirror an Item record to Firestore safely without blocking API responses."""
    client = get_firestore_client()
    if client is None:
        return False
    try:
        payload = {
            "id": item.id,
            "report_type": item.report_type,
            "status": item.status,
            "title": item.title,
            "description": item.description,
            "category": item.category,
            "location_name": item.location_name,
            "location_zone": item.location_zone,
            "event_time": item.event_time.isoformat() if item.event_time else None,
            "image_url": item.image_url,
            "vision_colors": list(item.vision_colors or []),
            "vision_brand": item.vision_brand,
            "vision_visible_features": list(item.vision_visible_features or []),
            "alt_text": item.alt_text,
            "vision_source": item.vision_source,
            "created_at": item.created_at.isoformat() if item.created_at else None,
            "updated_at": item.updated_at.isoformat() if item.updated_at else None,
        }
        client.collection("items").document(item.id).set(payload, merge=True)
        return True
    except Exception as exc:
        logger.warning("Firestore item sync failed for %s: %s", item.id, exc)
        return False


def sync_match_to_firestore(match: Match) -> bool:
    """Mirror a Match record to Firestore safely without blocking API responses."""
    client = get_firestore_client()
    if client is None:
        return False
    try:
        payload = {
            "id": match.id,
            "lost_item_id": match.lost_item_id,
            "found_item_id": match.found_item_id,
            "visual_score": match.visual_score,
            "text_score": match.text_score,
            "location_score": match.location_score,
            "time_score": match.time_score,
            "total_score": match.total_score,
            "rationale": match.rationale,
            "status": match.status,
            "created_at": match.created_at.isoformat() if match.created_at else None,
        }
        client.collection("matches").document(match.id).set(payload, merge=True)
        return True
    except Exception as exc:
        logger.warning("Firestore match sync failed for %s: %s", match.id, exc)
        return False
