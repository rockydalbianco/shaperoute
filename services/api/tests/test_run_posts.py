"""The post of a run kept on the server (TASK-258, ADR-0222): what the app
laid on the picture it shared, written whole at each share, read back with
the run. Against a real PostgreSQL, as test_activities. A flight's numbers
in its post (TASK-479 part F4a): kept only for a flight, given back in every
list of posts."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_drawings import drawn, public_id, saved

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import (
    MAX_POST_EMOJI,
    MAX_POST_VARIO,
    POST_FLIGHT_ACTIVITY,
    PlaceNames,
    PostFlightNumbersBody,
    RunPostBody,
    RunPostRequestBody,
)
from shaperoute_api.app import create_app
from shaperoute_api.db import Database

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"

FAST_HASHER = PasswordHasher(time_cost=1, memory_cost=1024, parallelism=1)
KEY = "7c2e91a4b05d3f68"
OTHER_KEY = "e5d0a83f19c7b246"
SHARED_AT = datetime(2026, 10, 6, 10, 15, tzinfo=UTC)
# An app that shows flights says so (reads.py): an older one is shown none.
FLYING = {"X-MuW-Reads": POST_FLIGHT_ACTIVITY}


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def no_place(url: str) -> Any:
    return {"results": []}


@pytest.fixture
def client(migrated_database_url: str) -> TestClient:
    database = Database(migrated_database_url)
    database.migrate()
    return TestClient(
        create_app(
            FileSource(Path("unused.graphml")),
            accounts=Accounts(database, now=lambda: SHARED_AT, hasher=FAST_HASHER),
            run_places=PlaceNames("test-key", fetch=no_place),
        )
    )


def signed_up(client: TestClient, **changes: Any) -> dict[str, str]:
    body = {**_load("sign-up-request.json"), **changes}
    answer = client.post("/accounts", json=body)
    assert answer.status_code == 201
    return {"Authorization": f"Bearer {answer.json()['token']}"}


def with_a_run(client: TestClient, me: dict[str, str], key: str = KEY) -> None:
    saved = client.put(
        f"/me/activities/{key}", json=_load("activity-request.json"), headers=me
    )
    assert saved.status_code == 201


# --- The contract, without a database ---


def test_the_fixtures_are_the_contract() -> None:
    # Written before TASK-479 part F4a: a post without a flight's numbers.
    request = _load("run-post-request.json")
    assert set(request) == set(RunPostRequestBody.model_fields) - {"flight_numbers"}
    RunPostRequestBody.model_validate(request)
    kept = _load("run-post.json")
    assert set(kept) == set(RunPostBody.model_fields) - {"flight_numbers"}
    RunPostBody.model_validate(kept)
    assert {k: v for k, v in kept.items() if k != "shared_at"} == request


def test_the_flight_fixtures_are_the_contract() -> None:
    request = _load("run-post-request-flight.json")
    assert set(request) == set(RunPostRequestBody.model_fields)
    numbers = request["flight_numbers"]
    assert set(numbers) == set(PostFlightNumbersBody.model_fields)
    # As sent, so as kept: already rounded.
    body = RunPostRequestBody.model_validate(request)
    assert body.model_dump(mode="json") == request
    kept = _load("run-post-flight.json")
    assert set(kept) == set(RunPostBody.model_fields)
    assert RunPostBody.model_validate(kept).model_dump(mode="json") == kept
    assert {k: v for k, v in kept.items() if k != "shared_at"} == request


def test_the_climb_is_a_number_of_the_post() -> None:
    # TASK-529 (ADR-0425): the four numbers, as the app sends them.
    request = _load("run-post-request-climb.json")
    assert set(request) == set(RunPostRequestBody.model_fields) - {"flight_numbers"}
    body = RunPostRequestBody.model_validate(request)
    assert body.results == ["distance", "time", "pace", "climb"]
    assert body.model_dump(mode="json") == request


def test_a_post_without_numbers_is_written_as_before() -> None:
    request = _load("run-post-request.json")
    body = RunPostRequestBody.model_validate({**request, "flight_numbers": None})
    assert body.model_dump(mode="json") == request


def test_the_numbers_are_kept_rounded() -> None:
    numbers = PostFlightNumbersBody.model_validate(
        {
            "xc": {"points": 38.4249, "kind": "flat", "closed": True},
            "max_alt_m": 2741.4,
            "best_climb_mps": 3.449,
            "vario": [1.26, -0.04, 19.99],
        }
    )
    assert numbers.model_dump(mode="json") == {
        "xc": {"points": 38.42, "kind": "flat", "closed": True},
        "max_alt_m": 2741.0,
        "best_climb_mps": 3.4,
        "vario": [1.3, 0.0, 20.0],
    }
    assert "-0.0" not in numbers.model_dump_json()


def _numbers(**change: Any) -> dict[str, Any]:
    return {**_load("run-post-request-flight.json")["flight_numbers"], **change}


@pytest.mark.parametrize(
    "change",
    [
        {"vario": [0.5] * (MAX_POST_VARIO + 1)},
        {"vario": [20.5]},
        {"vario": [-21.0]},
        {"xc": {"points": 12.0, "kind": "free", "closed": True}},
        {"xc": {"points": -1.0, "kind": "fai", "closed": False}},
        {"xc": {"points": 12.0, "kind": "square", "closed": False}},
        {"xc": {"points": 12.0, "kind": "fai", "closed": False, "pilot": "Ann"}},
        {"max_alt_m": 20_000.0},
        {"best_climb_mps": -0.5},
        {"best_climb_mps": 25.0},
        {"pilot": "Ann"},
    ],
)
def test_what_is_not_a_flight_s_numbers_is_refused(change: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        RunPostRequestBody.model_validate(
            {**_load("run-post-request.json"), "flight_numbers": _numbers(**change)}
        )


def test_each_number_is_needed_even_when_null() -> None:
    numbers = _numbers()
    del numbers["vario"]
    with pytest.raises(ValueError):
        PostFlightNumbersBody.model_validate(numbers)
    PostFlightNumbersBody.model_validate(
        {"xc": None, "max_alt_m": None, "best_climb_mps": None, "vario": None}
    )


@pytest.mark.parametrize(
    "change",
    [
        {"results": ["distance", "distance"]},
        {"results": ["climb", "climb"]},
        {"results": ["distance", "time", "pace", "climb", "climb"]},
        {"results": ["score"]},
        {"emoji": [{"emoji": "🔥", "x": 0.5, "y": 0.5}] * (MAX_POST_EMOJI + 1)},
        {"emoji": [{"emoji": "🔥", "x": 1.2, "y": 0.5}]},
        {"emoji": [{"emoji": "", "x": 0.5, "y": 0.5}]},
        {"title": "x" * 121},
        {"picture": "data:image/png;base64,AAAA"},
    ],
)
def test_what_is_not_a_post_is_refused(change: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        RunPostRequestBody.model_validate({**_load("run-post-request.json"), **change})


# --- With a database ---


def test_the_post_is_kept_with_the_run_and_comes_back_whole(client: TestClient) -> None:
    me = signed_up(client)
    with_a_run(client, me)
    # Before any share: a run without a post.
    assert client.get(f"/me/activities/{KEY}", headers=me).json()["post"] is None

    request = _load("run-post-request.json")
    kept = client.put(f"/me/activities/{KEY}/post", json=request, headers=me)
    assert kept.status_code == 200
    assert kept.json() == {**request, "shared_at": "2026-10-06T10:15:00Z"}
    # The whole run has it; the list does not.
    assert client.get(f"/me/activities/{KEY}", headers=me).json()["post"] == kept.json()
    (listed,) = client.get("/me/activities", headers=me).json()["activities"]
    assert "post" not in listed


def test_sharing_again_writes_the_post_whole_over_the_one_before(
    client: TestClient,
) -> None:
    me = signed_up(client)
    with_a_run(client, me)
    client.put(
        f"/me/activities/{KEY}/post", json=_load("run-post-request.json"), headers=me
    )
    plain = {"title": None, "results": ["distance"], "emoji": []}
    again = client.put(f"/me/activities/{KEY}/post", json=plain, headers=me)
    assert again.status_code == 200
    assert again.json() == {**plain, "shared_at": "2026-10-06T10:15:00Z"}
    assert (
        client.get(f"/me/activities/{KEY}", headers=me).json()["post"] == again.json()
    )


def test_a_post_needs_a_run_of_this_account(client: TestClient) -> None:
    me = signed_up(client)
    other = signed_up(client, email="other@example.com", username="other_runner")
    with_a_run(client, me)
    request = _load("run-post-request.json")
    missing = client.put(f"/me/activities/{OTHER_KEY}/post", json=request, headers=me)
    assert missing.status_code == 404
    assert missing.json()["error"]["message"] == "No activity with this key."
    # Another account's run is not this one's.
    not_mine = client.put(f"/me/activities/{KEY}/post", json=request, headers=other)
    assert not_mine.status_code == 404
    assert client.get(f"/me/activities/{KEY}", headers=me).json()["post"] is None


def test_the_post_goes_with_the_run(client: TestClient) -> None:
    me = signed_up(client)
    with_a_run(client, me)
    client.put(
        f"/me/activities/{KEY}/post", json=_load("run-post-request.json"), headers=me
    )
    assert client.delete(f"/me/activities/{KEY}", headers=me).status_code == 204
    # The same key saved again starts without a post.
    with_a_run(client, me)
    assert client.get(f"/me/activities/{KEY}", headers=me).json()["post"] is None


# --- A flight's numbers, with a database (TASK-479 part F4a) ---


def _feed_post(client: TestClient, headers: dict[str, str], drawing_id: str) -> Any:
    feed = client.get("/feed", headers=headers).json()["posts"]
    (post,) = [p for p in feed if p["id"] == drawing_id]
    return post


def test_a_flight_keeps_its_numbers_and_the_feed_shows_them(
    client: TestClient,
) -> None:
    me = signed_up(client)
    them = {
        **signed_up(client, email="other@example.com", username="other_pilot"),
        **FLYING,
    }
    saved(client, me, key=KEY, activity=POST_FLIGHT_ACTIVITY)
    drawing_id = drawn(client, me, key=KEY)["id"]
    request = _load("run-post-request-flight.json")
    kept = client.put(f"/me/activities/{KEY}/post", json=request, headers=me)
    assert kept.status_code == 200, kept.text
    assert kept.json() == {**request, "shared_at": "2026-10-06T10:15:00Z"}
    assert client.get(f"/me/activities/{KEY}", headers=me).json()["post"] == kept.json()
    # Every list of posts gives them: the Feed, the profile, the drawing.
    numbers = request["flight_numbers"]
    assert _feed_post(client, them, drawing_id)["flight_numbers"] == numbers
    listed = client.get(
        f"/users/{public_id(client, me)}/drawings", headers=them
    ).json()["drawings"]
    assert listed[0]["flight_numbers"] == numbers
    page = client.get(f"/drawings/{drawing_id}", headers=them)
    assert page.status_code == 200, page.text
    assert page.json()["flight_numbers"] == numbers
    # Shared again without them: the post is written whole, as before.
    plain = _load("run-post-request.json")
    again = client.put(f"/me/activities/{KEY}/post", json=plain, headers=me)
    assert again.json() == {**plain, "shared_at": "2026-10-06T10:15:00Z"}
    assert _feed_post(client, them, drawing_id)["flight_numbers"] is None


def test_another_sport_keeps_no_numbers(client: TestClient) -> None:
    me = signed_up(client)
    saved(client, me, key=KEY)
    drawing_id = drawn(client, me, key=KEY)["id"]
    # A run sends them (an app that does not ask): dropped, not refused.
    request = _load("run-post-request-flight.json")
    kept = client.put(f"/me/activities/{KEY}/post", json=request, headers=me)
    assert kept.status_code == 200, kept.text
    without = {k: v for k, v in request.items() if k != "flight_numbers"}
    assert kept.json() == {**without, "shared_at": "2026-10-06T10:15:00Z"}
    assert (
        "flight_numbers"
        not in client.get(f"/me/activities/{KEY}", headers=me).json()["post"]
    )
    assert _feed_post(client, me, drawing_id)["flight_numbers"] is None
