"""API integration tests for ownership verification, lockout, and recovery."""

from fastapi.testclient import TestClient


def _get_backpack_match_id(client: TestClient) -> tuple[str, str]:
    matches = client.get("/api/v1/matches").json()["matches"]
    for match in matches:
        if "Backpack" in match["lost_item"]["title"]:
            return match["id"], match["found_item"]["id"]
    raise AssertionError("Seeded backpack match not found")


def test_verification_success_reveals_marks_and_allows_recovery(auth_client: TestClient) -> None:
    """Passing the 3-question challenge issues a handover code and unlocks recovery."""
    match_id, found_item_id = _get_backpack_match_id(auth_client)

    start_resp = auth_client.post(
        f"/api/v1/matches/{match_id}/verify/start",
        json={"claimant_handle": "mrivera@campus.edu"},
    )
    assert start_resp.status_code == 200
    start_data = start_resp.json()
    assert len(start_data["questions"]) == 3
    assert start_data["attempts_remaining"] == 3

    submit_resp = auth_client.post(
        f"/api/v1/matches/{match_id}/verify/submit",
        json={
            "claim_id": start_data["claim_id"],
            "answers": [
                "Faded blue carabiner clipped to brass zipper pull",
                "Small blue ink stain inside the front pocket",
                "Name tag inside reading M. Rivera, Herschel at Main Library",
            ],
        },
    )
    assert submit_resp.status_code == 200
    submit_data = submit_resp.json()
    assert submit_data["verdict"] == "VERIFIED"
    handover_code = submit_data["handover_code"]
    assert handover_code is not None and len(handover_code) == 6

    # Private distinguishing marks are now visible on verified item detail
    detail = auth_client.get(f"/api/v1/items/{found_item_id}").json()
    assert detail["item"]["status"] == "VERIFIED"
    assert detail["item"]["private_distinguishing_marks"] is not None

    # Wrong handover code fails
    bad_recover = auth_client.patch(
        f"/api/v1/items/{found_item_id}/recover",
        json={"handover_code": "ZZZZZZ"},
    )
    assert bad_recover.status_code == 400

    # Valid handover code marks RECOVERED
    ok_recover = auth_client.patch(
        f"/api/v1/items/{found_item_id}/recover",
        json={"handover_code": handover_code},
    )
    assert ok_recover.status_code == 200
    assert ok_recover.json()["item"]["status"] == "RECOVERED"


def test_wrong_answers_and_brute_force_lockout(auth_client: TestClient) -> None:
    """Three failed verification attempts lock out further guessing with HTTP 429."""
    match_id, _ = _get_backpack_match_id(auth_client)

    start_data = auth_client.post(
        f"/api/v1/matches/{match_id}/verify/start",
        json={"claimant_handle": "attacker@campus.edu"},
    ).json()
    claim_id = start_data["claim_id"]

    wrong_answers = ["red stripe", "broken buckle", "lost at cafeteria"]
    for expected_remaining in (2, 1, 0):
        attempt = auth_client.post(
            f"/api/v1/matches/{match_id}/verify/submit",
            json={"claim_id": claim_id, "answers": wrong_answers},
        )
        assert attempt.status_code == 200
        body = attempt.json()
        assert body["attempts_remaining"] == expected_remaining
        assert body["handover_code"] is None
        if expected_remaining == 0:
            assert body["verdict"] == "REJECTED"

    # 4th attempt is locked out
    locked = auth_client.post(
        f"/api/v1/matches/{match_id}/verify/submit",
        json={"claim_id": claim_id, "answers": wrong_answers},
    )
    assert locked.status_code == 429
