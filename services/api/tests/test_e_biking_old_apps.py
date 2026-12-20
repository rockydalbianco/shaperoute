"""An app older than the e-bike never receives an e-bike live (TASK-605
part A1b, ADR-0471): the Feed's row of lives and a profile's lives keep, as
the Feed does (X-MuW-Reads, reads.py), the lives of a sport the app does not
read. The apps of OTA 39-43 and 1.2.2 name a live's sport with a profile of
their own and fail on one they do not know (LivesRow, activityName). An app
that reads the e-bike receives them all, as before."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.reads import READS_HEADER

CONTRACT = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
THIS_APP = json.loads((CONTRACT / "reads.json").read_text("utf-8"))["this_app"]
# What the newest app of before says (OTA 43); the older ones say less.
BEFORE = ",".join(kind for kind in THIS_APP.split(",") if kind != "e_biking")
NOW = datetime(2026, 11, 14, 8, 0, tzinfo=UTC)
# A race the next day at 09:00 in Milan.
RACE = "2026-11-15T08:00:00Z"
Headers = dict[str, str]


@pytest.fixture(autouse=True)
def at_now(wall: WallClock) -> None:  # noqa: F811
    wall.t = NOW


def person(app: TestClient, name: str) -> Headers:
    return signed_up(app, email=f"{name}@example.com", username=name)


def pid(app: TestClient, headers: Headers) -> str:
    return str(app.get("/me", headers=headers).json()["public_id"])


def follow(app: TestClient, follower: Headers, followed: Headers) -> None:
    """`follower` follows `followed`, the request accepted."""
    asked = app.post(f"/users/{pid(app, followed)}/follow", headers=follower)
    assert asked.is_success, asked.text
    accept = f"/me/follow-requests/{pid(app, follower)}/accept"
    assert app.post(accept, headers=followed).is_success


def reading(headers: Headers, kinds: str) -> Headers:
    return {**headers, READS_HEADER: kinds}


def live_in_feed(app: TestClient, owner: Headers, activity: str) -> str:
    body = {"activity": activity, "link": False, "audience_feed": "everyone"}
    answer = app.post("/me/live-shares", json=body, headers=owner)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def planned(app: TestClient, owner: Headers, activity: str) -> str:
    body = {
        "activity": activity,
        "title": "Lake loop",
        "starts_at": RACE,
        "audience_feed": "everyone",
        "heart_visible": False,
    }
    answer = app.post("/me/planned-lives", json=body, headers=owner)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def sports(lives: list[dict[str, Any]]) -> list[str]:
    return sorted(live["activity"] for live in lives)


def test_the_row_keeps_an_e_bike_live_from_an_app_of_before(
    client: TestClient,  # noqa: F811
) -> None:
    ada, cleo, bob = (
        person(client, "ada"),
        person(client, "cleo"),
        person(client, "bob"),
    )
    follow(client, bob, ada)
    follow(client, bob, cleo)
    live_in_feed(client, ada, "e_biking")
    live_in_feed(client, cleo, "cycling")
    planned(client, ada, "e_biking")

    def row(kinds: str | None) -> list[str]:
        headers = bob if kinds is None else reading(bob, kinds)
        answer = client.get("/lives", headers=headers)
        assert answer.status_code == 200, answer.text
        return sports(answer.json()["lives"])

    # This app: every live, as before A1b.
    assert row(THIS_APP) == ["cycling", "e_biking", "e_biking"]
    # The newest app of before, and an app that says nothing.
    assert row(BEFORE) == ["cycling"]
    assert row(None) == ["cycling"]


def test_the_rows_pages_skip_the_e_bike_lives_of_an_app_of_before(
    client: TestClient,  # noqa: F811
) -> None:
    ada, cleo, bob = (
        person(client, "ada"),
        person(client, "cleo"),
        person(client, "bob"),
    )
    follow(client, bob, ada)
    follow(client, bob, cleo)
    live_in_feed(client, ada, "e_biking")
    live_in_feed(client, cleo, "cycling")
    planned(client, cleo, "running")
    old = reading(bob, BEFORE)
    first = client.get("/lives", params={"limit": 1}, headers=old).json()
    assert sports(first["lives"]) == ["cycling"] and first["next"] is not None
    rest = client.get(
        "/lives", params={"limit": 1, "cursor": first["next"]}, headers=old
    ).json()
    assert sports(rest["lives"]) == ["running"] and rest["next"] is None


def test_a_profile_keeps_its_e_bike_lives_from_an_app_of_before(
    client: TestClient,  # noqa: F811
) -> None:
    ada, cleo = person(client, "ada"), person(client, "cleo")
    live_in_feed(client, ada, "e_biking")
    planned(client, ada, "cycling")
    path = f"/users/{pid(client, ada)}/lives"

    def lives(kinds: str) -> list[str]:
        answer = client.get(path, headers=reading(cleo, kinds))
        assert answer.status_code == 200, answer.text
        return sports(answer.json())

    assert lives(THIS_APP) == ["cycling", "e_biking"]
    assert lives(BEFORE) == ["cycling"]
