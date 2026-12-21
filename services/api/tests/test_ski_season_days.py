"""The days of skiing of a season, one by one (TASK-549 part A, ADR-0433):
GET /me/ski-days gives the asker's own days of skiing between two days, the
latest first, published or not, with resort, snow, the sums of their parts
and their post's first photos.

The days are the 5.1 km of the bests' tests (test_personal_bests.py), on the
first of November 2026 plus `day`.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID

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
    published,
    saved,
    signed_up,
)
from test_ski_day_parts import DESCENT, LIFT
from test_ski_resorts_api import NOW, _resorts
from test_ski_season import FASTER, OTHERS_KEY, SEASON, _with_parts

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.ski_day_parts import StoredPartBody
from shaperoute_api.ski_resorts import save_resorts
from shaperoute_api.ski_season import install_ski_season
from shaperoute_api.ski_season_days import (
    MAX_DAYS,
    PHOTOS_SHOWN,
    SkiDayPostBody,
    SkiSeasonDayBody,
    SkiSeasonDaysBody,
    day_of,
    posts_of,
)

DRAWING = UUID("5f0c2a9e-3b7d-4c1a-9e2f-8d6b1a4c7e30")
ROW = {
    "key": KEYS[0],
    "started_at": datetime(2026, 11, 28, 8, 40, tzinfo=UTC),
    "distance_m": 31250,
    "duration_s": 15000,
    "place": "Andalo",
    "snow": "groomed",
    "resort_id": "aaa1",
    "resort_name": "Test Valley",
}


def _parts(*rows: dict[str, Any]) -> list[StoredPartBody]:
    return [StoredPartBody.model_validate(row) for row in rows]


def _photo(n: int, minutes: int = 0) -> dict[str, Any]:
    return {
        "drawing_id": DRAWING,
        "n": n,
        "width": 1080,
        "height": 810,
        "updated_at": NOW + timedelta(minutes=minutes),
    }


def test_a_day_sums_its_descents_and_counts_its_lifts() -> None:
    day = day_of(ROW, _parts(LIFT, DESCENT, LIFT, FASTER), None)
    assert day.has_parts
    assert (day.descents, day.lifts) == (2, 2)
    assert day.vertical_m == 698.5
    assert day.skied_m == 4000
    assert day.top_mps == 22.5
    assert day.moving_s == 600 + 880 + 600 + 880
    assert day.resort is not None and day.resort.id == "aaa1"
    assert day.snow == "groomed"


def test_a_day_without_parts_is_there_without_numbers() -> None:
    day = day_of({**ROW, "resort_id": None, "snow": None}, [], None)
    assert not day.has_parts
    assert (day.descents, day.lifts, day.vertical_m, day.top_mps) == (0, 0, 0, None)
    assert (day.resort, day.snow) == (None, None)


def test_a_post_gives_its_first_photos_in_its_order() -> None:
    drawing = {"id": DRAWING, "visibility": "followers", "item_order": None}
    rows = [_photo(n) for n in range(1, 6)]
    post = posts_of([drawing], rows)[DRAWING]
    assert post.photo_count == 5
    assert [p.n for p in post.photos] == [1, 2, 3]
    assert len(post.photos) == PHOTOS_SHOWN
    assert post.photos[0].url.startswith(f"/drawings/{DRAWING}/photos/1?v=")
    ordered = posts_of(
        [{**drawing, "item_order": ["photo:4", "drawing", "photo:2"]}], rows
    )
    assert [p.n for p in ordered[DRAWING].photos] == [4, 2, 1]


def test_a_post_without_photos_has_none() -> None:
    drawing = {"id": DRAWING, "visibility": "only_me", "item_order": None}
    post = posts_of([drawing], [])[DRAWING]
    assert (post.photos, post.photo_count) == ([], 0)


@pytest.fixture
def client(database: Database) -> TestClient:  # noqa: F811
    with database.connect() as conn:
        save_resorts(conn, _resorts(), NOW)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=WallClock(), hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    install_ski_season(app)
    return TestClient(app)


def _set(database: Database, key: str, **columns: Any) -> None:  # noqa: F811
    names = ", ".join(f"{name} = %s" for name in columns)
    with database.connect() as conn:
        conn.execute(
            f"UPDATE runs SET {names} WHERE key = %s", (*columns.values(), key)
        )


def _photos(database: Database, drawing_id: str, count: int) -> None:  # noqa: F811
    with database.connect() as conn:
        for n in range(1, count + 1):
            conn.execute(
                "INSERT INTO drawing_photos"
                " (drawing_id, n, jpeg, width, height, updated_at)"
                " VALUES (%s, %s, %s, 1080, 810, %s)",
                (drawing_id, n, b"\xff\xd8\xff", NOW),
            )


def test_every_day_of_ones_own_the_latest_first_published_or_not(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="skiing"))
    saved(client, me, KEYS[1], five_k(30, day=3, activity="skiing"))
    _with_parts(database, KEYS[1], [LIFT, DESCENT])
    _set(database, KEYS[1], ski_resort_id="aaa1", snow="powder")
    shared = published(client, me, KEYS[1], "followers")
    _photos(database, shared, 4)
    # A run, and another's day, are not there.
    saved(client, me, KEYS[2], five_k(30, day=2))
    saved(client, other, OTHERS_KEY, five_k(30, day=2, activity="skiing"))
    answer = client.get("/me/ski-days", params=SEASON, headers=me)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert (body["from"], body["to"]) == ("2026-11-01", "2027-04-30")
    assert [day["key"] for day in body["days"]] == [KEYS[1], KEYS[0]]
    latest, first = body["days"]
    assert latest["resort"] == {"id": "aaa1", "name": "Test Valley, Testtal"}
    assert latest["snow"] == "powder"
    assert (latest["descents"], latest["lifts"], latest["vertical_m"]) == (1, 1, 398.5)
    assert latest["post"]["id"] == shared
    assert latest["post"]["visibility"] == "followers"
    assert latest["post"]["photo_count"] == 4
    assert len(latest["post"]["photos"]) == PHOTOS_SHOWN
    # Never published: no post, no parts, still a day.
    assert first["post"] is None
    assert (first["has_parts"], first["resort"]) == (False, None)
    assert first["distance_m"] > 5000


def test_a_day_only_one_sees_says_so(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="skiing"))
    mine = published(client, me, KEYS[0], "only_me")
    body = client.get("/me/ski-days", params=SEASON, headers=me).json()
    post = body["days"][0]["post"]
    assert (post["id"], post["visibility"], post["photo_count"]) == (mine, "only_me", 0)


def test_only_the_days_asked_and_sensible_days(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="skiing"))
    before = {"from": "2026-10-01", "to": "2026-11-01"}
    assert client.get("/me/ski-days", params=before, headers=me).json()["days"] == []
    assert client.get("/me/ski-days", params=SEASON).status_code == 401
    backwards = {"from": "2027-04-30", "to": "2026-11-01"}
    assert client.get("/me/ski-days", params=backwards, headers=me).status_code == 422
    long = {"from": "2026-01-01", "to": "2027-12-31"}
    assert client.get("/me/ski-days", params=long, headers=me).status_code == 422
    assert MAX_DAYS == 400


def test_the_example_is_the_body() -> None:
    example = json.loads(
        (FIXTURES / "ski-season-days.json").read_text(encoding="utf-8")
    )
    body = SkiSeasonDaysBody.model_validate(
        {**example, "from_day": example["from"], "to_day": example["to"]}
    )
    assert set(example["days"][0]) == set(SkiSeasonDayBody.model_fields)
    assert set(example["days"][0]["post"]) == set(SkiDayPostBody.model_fields)
    assert body.model_dump(mode="json", by_alias=True) == example
