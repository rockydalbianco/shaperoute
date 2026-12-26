"""A match indoors (TASK-552 part B6a, ADR-0436), in a real PostgreSQL: a run
of football or five-a-side saved without a track, its metres estimated from
the steps, its match kept on it without a pitch; an app that does not read
`indoor` never receives it. Its migration (0110) widens runs_track_check and
keeps the rest."""

from __future__ import annotations

import json
import re
import shutil
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    KEY,
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    saved,
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.db import Database, migrations
from shaperoute_api.indoor_matches import (
    INDOOR_SPORTS,
    MAX_DISTANCE_M,
    MAX_MATCH,
    MAX_SPEED_M_S,
    IndoorMatchRequestBody,
)
from shaperoute_api.matches import MATCH_SPORTS
from shaperoute_api.reads import (
    INDOOR,
    INDOOR_ACTIVITIES,
    KINDS,
    READS_HEADER,
    reads_from,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
MIGRATION = "0110_indoor_matches.sql"
INDOOR_KEY = "4d3c2b1a0f9e8d7c"
# The app of part B6b, which reads a match indoors (fixtures/reads.json).
INDOOR_APP = json.loads((FIXTURES / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
# The app of before part B6b: the same, without `indoor`.
THIS_APP = ",".join(kind for kind in INDOOR_APP.split(",") if kind != INDOOR)
Headers = dict[str, str]


def indoor(**changes: Any) -> dict[str, Any]:
    body = json.loads((FIXTURES / "indoor-match.json").read_text(encoding="utf-8"))
    return {**body, **changes}


def reading(headers: Headers, kinds: str = INDOOR_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


@pytest.fixture(autouse=True)
def after_the_match(wall: WallClock) -> None:  # noqa: F811
    # The example match is of the evening of 2026-12-04.
    wall.t = datetime(2026, 12, 4, 21, 0, tzinfo=UTC)


def kept(
    app: TestClient, headers: Headers, key: str = INDOOR_KEY, **changes: Any
) -> Any:
    answer = app.put(
        f"/me/indoor-matches/{key}", json=indoor(**changes), headers=headers
    )
    assert answer.status_code == 201, answer.text
    return answer.json()


# --- The contract, without a database ---


def test_the_example_is_a_request() -> None:
    body = IndoorMatchRequestBody.model_validate(indoor())
    # From 19:00 to 20:10, half-time inside.
    assert body.duration_s() == 4_200
    assert body.distance_m == 5_400
    assert body.distance_m < MAX_SPEED_M_S * body.duration_s()


def test_the_sports_indoors_are_the_sports_of_a_match() -> None:
    # Basketball, tennis and padel come with their parts (D, H); the
    # migration and X-MuW-Reads already know them.
    assert INDOOR_SPORTS == MATCH_SPORTS
    assert set(INDOOR_SPORTS) <= set(INDOOR_ACTIVITIES)
    assert "golf" not in INDOOR_ACTIVITIES


def test_without_an_estimate_the_metres_are_none() -> None:
    body = {key: value for key, value in indoor().items() if key != "distance_m"}
    assert IndoorMatchRequestBody.model_validate(body).distance_m == 0


@pytest.mark.parametrize(
    "changes",
    [
        {"activity": "golf"},
        {"activity": "running"},
        {"activity": "basketball"},
        {"ended_at": "2026-12-04T19:00:00Z"},
        {"ended_at": "2026-12-04T18:59:00Z"},
        {"ended_at": "2026-12-05T01:00:01Z"},
        {"distance_m": -1},
        {"distance_m": MAX_DISTANCE_M + 1},
        {"distance_m": 5_400.5},
        {"heart_avg_bpm": None},
        {"heart_avg_bpm": 190},
        {"heart_max_bpm": 231},
        {"track": []},
        {"pitch": None},
    ],
)
def test_a_wrong_match_is_refused(changes: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        IndoorMatchRequestBody.model_validate(indoor(**changes))


def test_six_hours_is_the_longest_match() -> None:
    body = IndoorMatchRequestBody.model_validate(
        indoor(started_at="2026-12-04T15:00:00Z", ended_at="2026-12-04T21:00:00Z")
    )
    assert body.duration_s() == MAX_MATCH.total_seconds()


# --- X-MuW-Reads, without a database ---


def test_a_match_indoors_needs_its_sport_trackless_and_indoor() -> None:
    assert KINDS.index(INDOOR) == KINDS.index("pool") + 1
    today = reads_from([THIS_APP])
    assert not today.indoor
    assert today.shows("football")
    assert today.shows("gym", tracked=False)
    assert not today.shows("football", tracked=False)
    assert not today.shows("futsal", tracked=False)
    later = reads_from([INDOOR_APP])
    assert later.indoor
    assert later.shows("football", tracked=False)
    assert later.shows("swimming", tracked=False)
    # Without `trackless`, `indoor` alone shows nothing without a track.
    assert not reads_from(["football,indoor"]).shows("football", tracked=False)


def test_the_sql_leaves_out_a_match_indoors_and_a_pool_for_who_reads_neither() -> None:
    sql = reads_from(["swimming,football,futsal,trackless"]).sql(
        "r.activity", "r.track IS NOT NULL"
    )
    assert sql == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'swimming', 'football',"
        " 'futsal') AND (r.activity NOT IN ('swimming', 'football', 'futsal',"
        " 'running', 'cycling') OR r.track IS NOT NULL))"
    )
    # With `pool`, `indoor` and, for a run indoors (TASK-672 part S2),
    # `indoor_run`, nothing is left out.
    assert (
        reads_from(["swimming,football,trackless,pool,indoor,indoor_run"]).sql(
            "r.activity", "r.track IS NOT NULL"
        )
        == "(r.activity IN ('running', 'cycling', 'paddling', 'swimming', 'football'))"
    )
    # With `pool` and `indoor_run` only the matches are.
    assert reads_from(["football,trackless,pool,indoor_run"]).sql(
        "r.activity", "r.track IS NOT NULL"
    ) == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'football')"
        " AND (r.activity <> 'football' OR r.track IS NOT NULL))"
    )


# --- The database ---


def test_a_match_indoors_is_saved_once(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    first = kept(client, me)
    assert first == {
        "id": INDOOR_KEY,
        "activity": "football",
        "started_at": "2026-12-04T19:00:00Z",
        "duration_s": 4_200,
        "distance_m": 5_400,
        "heart_avg_bpm": 148,
        "heart_max_bpm": 186,
        "heart_shown": True,
    }
    again = client.put(
        f"/me/indoor-matches/{INDOOR_KEY}", json=indoor(distance_m=1), headers=me
    )
    assert again.status_code == 200
    assert again.json() == first
    assert client.get(f"/me/indoor-matches/{INDOOR_KEY}", headers=me).json() == first
    stranger = other(client)
    assert (
        client.get(f"/me/indoor-matches/{INDOOR_KEY}", headers=stranger).status_code
        == 404
    )


def test_without_a_token_401(
    client: TestClient,  # noqa: F811
) -> None:
    assert client.get(f"/me/indoor-matches/{INDOOR_KEY}").status_code == 401
    assert (
        client.put(f"/me/indoor-matches/{INDOOR_KEY}", json=indoor()).status_code == 401
    )


def test_without_the_heart_rate_or_the_estimate(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    body = {
        key: value
        for key, value in indoor(activity="futsal").items()
        if not key.startswith("heart") and key != "distance_m"
    }
    answer = client.put(f"/me/indoor-matches/{INDOOR_KEY}", json=body, headers=me)
    assert answer.status_code == 201, answer.text
    assert answer.json() == {
        "id": INDOOR_KEY,
        "activity": "futsal",
        "started_at": "2026-12-04T19:00:00Z",
        "duration_s": 4_200,
        "distance_m": 0,
    }


def test_too_fast_for_a_player_or_from_the_future_is_refused(
    client: TestClient, wall: WallClock  # noqa: F811
) -> None:
    me = signed_up(client)
    # 20 km in 70 minutes: no one, half-time and all.
    answer = client.put(
        f"/me/indoor-matches/{INDOOR_KEY}", json=indoor(distance_m=20_000), headers=me
    )
    assert answer.status_code == 422
    wall.t = datetime(2026, 12, 3, 18, 0, tzinfo=UTC)
    answer = client.put(f"/me/indoor-matches/{INDOOR_KEY}", json=indoor(), headers=me)
    assert answer.status_code == 422
    assert client.get(f"/me/indoor-matches/{INDOOR_KEY}", headers=me).status_code == 404


def test_the_key_of_a_run_is_not_a_match_indoors(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me)
    answer = client.put(f"/me/indoor-matches/{KEY}", json=indoor(), headers=me)
    assert answer.status_code == 409
    assert client.get(f"/me/indoor-matches/{KEY}", headers=me).status_code == 404


def test_golf_and_every_other_run_keep_their_track(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    with database.connect() as conn:
        row = conn.execute(
            "SELECT user_id, activity, track IS NULL AS lineless, pauses FROM runs"
        ).fetchone()
        assert (row["activity"], row["lineless"], row["pauses"]) == (
            "football",
            True,
            [],
        )
        # A run goes without one since 0135 (TASK-672 part S2), indoors.
        for activity in ("golf", "hiking"):
            with pytest.raises(psycopg.errors.CheckViolation), conn.transaction():
                conn.execute(
                    "INSERT INTO runs (user_id, key, track, started_at, distance_m,"
                    " duration_s, created_at, activity) VALUES"
                    " (%s, 'abcdefgh12345678', NULL, now(), 0, 60, now(), %s)",
                    (row["user_id"], activity),
                )


def test_an_app_that_does_not_read_indoor_never_receives_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me)
    kept(client, me)
    # The app of before the header, and the one of today (no `indoor`): the
    # run with its track only.
    for headers in (me, reading(me, THIS_APP)):
        listed = client.get("/me/activities", headers=headers)
        assert listed.status_code == 200, listed.text
        assert [a["id"] for a in listed.json()["activities"]] == [KEY]
    listed = client.get("/me/activities", headers=reading(me))
    assert listed.status_code == 200, listed.text
    found = {a["id"]: a for a in listed.json()["activities"]}
    assert set(found) == {KEY, INDOOR_KEY}
    assert found[INDOOR_KEY]["activity"] == "football"
    assert found[INDOOR_KEY]["track_preview"] == []
    assert found[INDOOR_KEY]["distance_m"] == 5_400


def test_deleting_the_run_deletes_the_match_indoors(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    assert client.delete(f"/me/activities/{INDOOR_KEY}", headers=me).status_code == 204
    assert client.get(f"/me/indoor-matches/{INDOOR_KEY}", headers=me).status_code == 404


# --- The migration ---


def _track_check(db: Database) -> list[str]:
    with db.connect() as conn:
        row = conn.execute(
            "SELECT pg_get_constraintdef(oid) AS check FROM pg_constraint"
            " WHERE conname = 'runs_track_check'"
        ).fetchone()
    assert row is not None
    return re.findall(r"'([a-z_]+)'", str(row["check"]))


def test_the_migration_widens_the_track_check_and_keeps_its_order(
    database_url: str, tmp_path: Path
) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    before = _track_check(migrated)
    assert before == ["gym", "swimming", "stretching", "yoga"]
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    assert _track_check(migrated) == [
        *before,
        "football",
        "futsal",
        "basketball",
        "tennis",
        "padel",
    ]
    assert set(INDOOR_ACTIVITIES) <= set(_track_check(migrated))


# --- Its match, without a pitch (matches.py) ---


def _match(**changes: Any) -> dict[str, Any]:
    body = json.loads((FIXTURES / "match.json").read_text(encoding="utf-8"))
    return {**body, **changes}


def test_its_match_is_kept_on_it_inside_its_time_without_a_pitch(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    path = f"/me/matches/{INDOOR_KEY}"
    first = client.put(path, json=_match(), headers=me)
    assert first.status_code == 201, first.text
    assert first.json()["activity"] == "football"
    assert first.json()["pitch"] is None and first.json()["heat"] is None
    # The halves inside its 70 minutes, a little slack at the end as for a
    # track; after it, no.
    late = _match(
        halves=[{"from_s": 120, "to_s": 1980}, {"from_s": 2280, "to_s": 4400}]
    )
    assert client.put(path, json=late, headers=me).status_code == 422
    # Indoors there is no map: no pitch, no heat map.
    corners = json.loads((FIXTURES / "match-pitch.json").read_text(encoding="utf-8"))
    heated = json.loads((FIXTURES / "match-heat.json").read_text(encoding="utf-8"))
    for extra in ({"pitch": corners}, heated):
        answer = client.put(path, json=_match(**extra), headers=me)
        assert answer.status_code == 422, answer.text
    assert client.get(path, headers=me).json() == first.json()


def test_the_season_has_a_match_indoors_only_for_an_app_that_reads_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    assert (
        client.put(f"/me/matches/{INDOOR_KEY}", json=_match(), headers=me).status_code
        == 201
    )
    params = {"sport": "football", "from": "2026-08-01", "to": "2027-07-31"}
    for headers in (me, reading(me, THIS_APP)):
        answer = client.get("/me/matches", params=params, headers=headers)
        assert answer.status_code == 200, answer.text
        assert answer.json()["matches"] == []
        assert answer.json()["totals"]["played"] == 0
    answer = client.get("/me/matches", params=params, headers=reading(me))
    assert answer.status_code == 200, answer.text
    (row,) = answer.json()["matches"]
    assert (row["id"], row["indoor"], row["distance_m"]) == (INDOOR_KEY, True, 5_400)
    assert (row["score_us"], row["score_them"], row["goals"]) == (4, 2, 2)
    assert answer.json()["totals"]["played"] == 1


# --- Published without a line (drawings.py) ---


def test_it_is_published_without_a_line_only_to_an_app_that_reads_it(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me)
    drawing_id = str(drawn(client, me, INDOOR_KEY, activity="football")["id"])
    with database.connect() as conn:
        row = conn.execute("SELECT track IS NULL AS lineless, trackless FROM drawings")
        assert tuple(row.fetchone().values()) == (True, True)
    seen = client.get(f"/drawings/{drawing_id}", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert (seen.json()["activity"], seen.json()["track"]) == ("football", [])
    # The app of before the header and the one of today have none of it.
    for headers in (reader, reading(reader, THIS_APP)):
        assert client.get(f"/drawings/{drawing_id}", headers=headers).status_code == 404
        feed = client.get("/feed", headers=headers)
        assert feed.status_code == 200, feed.text
        assert feed.json()["posts"] == []


def test_a_drawing_cannot_change_what_a_match_indoors_was(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    for activity in ("running", "gym", "futsal", "swimming"):
        drawn(client, me, INDOOR_KEY, status=422, activity=activity)
    drawn(client, me, INDOOR_KEY, activity="football")
    # Without an activity, it stays what it was.
    drawn(client, me, INDOOR_KEY)
