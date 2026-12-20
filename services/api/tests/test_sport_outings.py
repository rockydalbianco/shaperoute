"""The outings of a sport without «Draw» (TASK-526 part A, ADR-0421): GET
/me/sport-outings lists the asker's own outings of one sport between two
days, the latest first, with the climb the API counted and the highest point
of the profile the phone sent.

The outings are the 5.1 km of the bests' tests (test_personal_bests.py), on
the first of November 2026 plus `day`.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_personal_bests import (
    FAST_HASHER,
    FIXTURES,
    KEYS,
    WallClock,
    database,  # noqa: F401  (the fixture of the bests' tests)
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.sport_outings import (
    MAX_OUTING_DAYS,
    SportOutingsBody,
    install_sport_outings,
)

SEASON = {"activity": "ski_touring", "from": "2026-07-01", "to": "2027-06-30"}
OTHERS_KEY = "d4e5f60718293a4b"


@pytest.fixture
def client(database: Database) -> TestClient:  # noqa: F811
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=WallClock(), hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    install_sport_outings(app)
    return TestClient(app)


def _climbed(database: Database, key: str, climb_m: int) -> None:  # noqa: F811
    with database.connect() as conn:
        conn.execute("UPDATE runs SET climb_m = %s WHERE key = %s", (climb_m, key))


def _with_profile(
    database: Database, key: str, heights: list[float]  # noqa: F811
) -> None:
    profile = [
        {"distance_m": i * 500.0, "altitude_m": height}
        for i, height in enumerate(heights)
    ]
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO run_stats (run_id, stats, updated_at)"
            " SELECT id, %s::jsonb, %s FROM runs WHERE key = %s",
            (json.dumps({"elevation": profile}), datetime.now(UTC), key),
        )


def test_only_ones_own_outings_of_the_sport_the_latest_first(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="ski_touring"))
    _climbed(database, KEYS[0], 1240)
    _with_profile(database, KEYS[0], [1620.0, 2861.44, 2400.0])
    saved(client, me, KEYS[1], five_k(30, day=3, activity="ski_touring"))
    # Another sport, and another's outing, do not count.
    saved(client, me, KEYS[2], five_k(30, day=2, activity="alpinism"))
    saved(client, other, OTHERS_KEY, five_k(30, day=2, activity="ski_touring"))
    answer = client.get("/me/sport-outings", params=SEASON, headers=me)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert (body["activity"], body["from"], body["to"]) == (
        "ski_touring",
        "2026-07-01",
        "2027-06-30",
    )
    assert [outing["id"] for outing in body["outings"]] == [KEYS[1], KEYS[0]]
    latest, first = body["outings"]
    # Saved without heights: no climb, no top.
    assert (latest["climb_m"], latest["top_m"]) == (None, None)
    assert (first["climb_m"], first["top_m"]) == (1240, 2861.4)
    assert first["distance_m"] > 5000
    assert first["duration_s"] > 0
    mountaineering = client.get(
        "/me/sport-outings", params={**SEASON, "activity": "alpinism"}, headers=me
    )
    assert [outing["id"] for outing in mountaineering.json()["outings"]] == [KEYS[2]]
    # Outside the days asked, nothing.
    before = client.get(
        "/me/sport-outings",
        params={**SEASON, "from": "2026-10-01", "to": "2026-11-01"},
        headers=me,
    )
    assert before.json()["outings"] == []


def test_the_outings_need_an_account_a_sport_without_draw_and_sensible_days(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    assert client.get("/me/sport-outings", params=SEASON).status_code == 401

    def status(**params: str) -> int:
        answer = client.get("/me/sport-outings", params=params, headers=me)
        return answer.status_code

    assert status(**{**SEASON, "activity": "running"}) == 422
    assert status(**{**SEASON, "from": "2027-06-30", "to": "2026-07-01"}) == 422
    assert status(**{**SEASON, "from": "2026-01-01", "to": "2027-12-31"}) == 422
    assert status() == 422
    # The last day Python counts has no day after it: 422, not a 500
    # (TASK-573 part C1); the day before it is a season like any other.
    assert status(**{**SEASON, "from": "9999-12-31", "to": "9999-12-31"}) == 422
    assert status(**{**SEASON, "from": "9999-12-30", "to": "9999-12-30"}) == 200
    assert MAX_OUTING_DAYS == 400


def test_the_example_is_the_body() -> None:
    example = json.loads((FIXTURES / "sport-outings.json").read_text(encoding="utf-8"))
    assert set(example) == {"from", "to"} | (
        set(SportOutingsBody.model_fields) - {"from_day", "to_day"}
    )
    SportOutingsBody.model_validate(
        {**example, "from_day": example["from"], "to_day": example["to"]}
    )
