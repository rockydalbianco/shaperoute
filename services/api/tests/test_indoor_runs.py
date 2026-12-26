"""A run, a walk or a ride indoors added from Apple Health (TASK-672 part
S2, ADR-0489): saved without a track as an imported run, shown only to an
app that reads `indoor_run`, out of the game and the bests, and the check of
the track widened for its three sports by migration 0135."""

from __future__ import annotations

import json
import re
import shutil
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_drawings import (
    KEY,
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    follows,
    other,
    public_id,
    saved,
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.activities import EARLIEST_RUN
from shaperoute_api.db import Database, migrations
from shaperoute_api.indoor_runs import (
    ENDS_LATER,
    HEALTH_AHEAD,
    INDOOR_RUN_SPORTS,
    MAX_SPEED_M_S,
    NOT_AN_INDOOR_RUN,
    TOO_FAST,
    IndoorRunRequestBody,
)
from shaperoute_api.reads import (
    INDOOR_RUN,
    INDOOR_RUN_ACTIVITIES,
    READS_HEADER,
    reads_from,
)

Headers = dict[str, str]

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
MIGRATION = "0135_indoor_runs.sql"
# Apple Health's own id of the workout, without its dashes.
INDOOR_KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed"
# The app out today (fixtures/reads.json), which says `trackless` and not
# `indoor_run`, and the one of part A2, which says it.
TODAY_APP = json.loads((FIXTURES / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
INDOOR_APP = f"{TODAY_APP},{INDOOR_RUN}"


def indoor(**changes: Any) -> dict[str, Any]:
    body = json.loads((FIXTURES / "indoor-run.json").read_text(encoding="utf-8"))
    return {**body, **changes}


def reading(headers: Headers, kinds: str = INDOOR_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


@pytest.fixture(autouse=True)
def after_the_run(wall: WallClock) -> None:  # noqa: F811
    # The example is of the evening of 2026-11-05, ended at 17:45.
    wall.t = datetime(2026, 11, 5, 18, 10, tzinfo=UTC)


def kept(
    app: TestClient, headers: Headers, key: str = INDOOR_KEY, **changes: Any
) -> Any:
    answer = app.put(f"/me/indoor-runs/{key}", json=indoor(**changes), headers=headers)
    assert answer.status_code == 201, answer.text
    return answer.json()


# --- The contract, without a database ---


def test_the_example_is_a_request() -> None:
    body = IndoorRunRequestBody.model_validate(indoor())
    assert (body.activity, body.distance_m, body.duration_s()) == (
        "running",
        8200,
        2400,
    )
    assert (body.heart_avg_bpm, body.heart_max_bpm, body.heart_shown) == (
        151,
        176,
        True,
    )
    # Without metres and without a heart rate: the time alone.
    bare = {k: v for k, v in indoor().items() if k.endswith("_at") or k == "activity"}
    assert IndoorRunRequestBody.model_validate(bare).distance_m == 0


def test_its_sports_are_the_ones_the_header_hides() -> None:
    assert set(INDOOR_RUN_SPORTS) == set(INDOOR_RUN_ACTIVITIES) == set(MAX_SPEED_M_S)


@pytest.mark.parametrize(
    "changes",
    [
        # Ended before it began, and longer than a day.
        {"ended_at": "2026-11-05T16:59:00Z"},
        {"ended_at": "2026-11-06T17:00:01Z"},
        {"distance_m": -1},
        # Whole metres: the app rounds what Health has.
        {"distance_m": 8200.5},
        # Its pauses are whole seconds, and leave a second of it at least.
        {"paused_s": -1},
        {"paused_s": 2700},
        {"paused_s": 12.5},
        {"distance_m": 1_000_001},
        # A sport that has its own way without a track, or none.
        {"activity": "gym"},
        {"activity": "swimming"},
        {"activity": "hiking"},
        # Both or neither, the average not above the maximum, in the limits.
        {"heart_max_bpm": None},
        {"heart_avg_bpm": 180, "heart_max_bpm": 176},
        {"heart_avg_bpm": 29},
        {"heart_max_bpm": 231},
        # Always imported: the body says no source, and nothing of a track.
        {"source": "muw"},
        {"track": []},
    ],
)
def test_a_wrong_run_is_refused(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        IndoorRunRequestBody.model_validate(indoor(**changes))


# --- Saved once, as an imported run ---


def test_it_is_saved_once_without_a_track_as_imported(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client)
    path = f"/me/indoor-runs/{INDOOR_KEY}"
    first = kept(client, me, heart_shown=False)
    assert first == {
        "id": INDOOR_KEY,
        "activity": "running",
        "started_at": "2026-11-05T17:00:00Z",
        "duration_s": 2400,
        "distance_m": 8200,
        "heart_avg_bpm": 151,
        "heart_max_bpm": 176,
        "heart_shown": False,
    }
    assert client.get(path, headers=me).json() == first
    # The same workout of Apple Health has the same key: it stays as it was.
    again = client.put(path, json=indoor(distance_m=5000), headers=me)
    assert again.status_code == 200, again.text
    assert again.json() == first
    with database.connect() as conn:
        rows = conn.execute("SELECT source, track, pauses FROM runs").fetchall()
        assert [(r["source"], r["track"], r["pauses"]) for r in rows] == [
            ("file", None, [])
        ]
        # No hook of a run with its track.
        for table in ("game_runs", "run_bests"):
            row = conn.execute(f"SELECT count(*) AS n FROM {table}").fetchone()
            assert row is not None
            assert row["n"] == 0, table


def test_its_time_is_without_its_pauses(
    client: TestClient,  # noqa: F811
) -> None:
    # Forty-five minutes on the treadmill, five of them standing: forty of
    # running, as a run MuW records counts its own.
    me = signed_up(client)
    assert kept(client, me)["duration_s"] == 45 * 60 - 300
    whole = IndoorRunRequestBody.model_validate(indoor(paused_s=0))
    assert whole.duration_s() == 45 * 60
    left_out = {k: v for k, v in indoor().items() if k != "paused_s"}
    assert IndoorRunRequestBody.model_validate(left_out).duration_s() == 45 * 60
    # All but a second of it paused is still a workout.
    assert IndoorRunRequestBody.model_validate(indoor(paused_s=2699)).duration_s() == 1


def test_saved_again_show_heart_rate_can_only_be_turned_off(
    client: TestClient,  # noqa: F811
) -> None:
    # The first save went and the post did not: the form is sent again.
    me, reader = signed_up(client), other(client)
    path = f"/me/indoor-runs/{INDOOR_KEY}"
    first = kept(client, me)
    assert first["heart_shown"] is True
    off = client.put(path, json=indoor(heart_shown=False, distance_m=5000), headers=me)
    assert off.status_code == 200, off.text
    # That column alone: the metres stay the ones saved.
    assert off.json() == {**first, "heart_shown": False}
    assert client.get(path, headers=me).json() == off.json()
    # Never back on by a save: who hid it would show it by sending again.
    on = client.put(path, json=indoor(heart_shown=True), headers=me)
    assert on.status_code == 200, on.text
    assert on.json()["heart_shown"] is False
    drawing_id = drawn(client, me, INDOOR_KEY, title="Treadmill")["id"]
    seen = client.get(f"/drawings/{drawing_id}", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert (seen.json().get("stats") or {}).get("heart") is None


def test_one_without_a_heart_rate_stays_as_it_was_when_saved_again(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    bare = {k: v for k, v in indoor().items() if not k.startswith("heart_")}
    path = f"/me/indoor-runs/{INDOOR_KEY}"
    first = client.put(path, json=bare, headers=me)
    assert first.status_code == 201, first.text
    again = client.put(path, json={**bare, "heart_shown": False}, headers=me)
    assert again.status_code == 200, again.text
    assert again.json() == first.json()


def test_without_metres_or_heart_rate_it_answers_none_of_them(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    bare = {k: v for k, v in indoor().items() if k.endswith("_at")}
    answer = client.put(
        f"/me/indoor-runs/{INDOOR_KEY}",
        json={**bare, "activity": "walking"},
        headers=me,
    )
    assert answer.status_code == 201, answer.text
    assert answer.json()["distance_m"] == 0
    assert not any(name.startswith("heart_") for name in answer.json())


def test_another_account_has_no_run_of_this_key(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me)
    assert (
        client.get(f"/me/indoor-runs/{INDOOR_KEY}", headers=reader).status_code == 404
    )
    assert client.get(f"/me/indoor-runs/{INDOOR_KEY}").status_code == 401


def test_the_key_of_a_run_muw_recorded_stays_that_run(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me)
    answer = client.put(f"/me/indoor-runs/{KEY}", json=indoor(), headers=me)
    assert answer.status_code == 409, answer.text
    assert answer.json()["error"]["message"] == NOT_AN_INDOOR_RUN
    assert client.get(f"/me/indoor-runs/{KEY}", headers=me).status_code == 404
    mine = client.get("/me/activities", headers=me).json()["activities"]
    assert [(a["id"], a["source"]) for a in mine] == [(KEY, "muw")]
    assert len(mine[0]["track_preview"]) >= 2


def test_it_is_over_when_it_is_added(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    path = f"/me/indoor-runs/{INDOOR_KEY}"
    ended = datetime.fromisoformat(indoor()["ended_at"])
    # Not the day a recording may be ahead: the minutes two clocks differ by.
    wall.t = ended - HEALTH_AHEAD - timedelta(seconds=1)
    late = client.put(path, json=indoor(), headers=me)
    assert late.status_code == 422, late.text
    assert late.json()["error"]["message"] == ENDS_LATER
    wall.t = ended - HEALTH_AHEAD
    assert client.put(path, json=indoor(), headers=me).status_code == 201


def test_one_from_before_muw_is_refused(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    start = EARLIEST_RUN - timedelta(hours=1)
    answer = client.put(
        f"/me/indoor-runs/{INDOOR_KEY}",
        json=indoor(
            started_at=start.isoformat(),
            ended_at=(start + timedelta(minutes=30)).isoformat(),
        ),
        headers=me,
    )
    assert answer.status_code == 422, answer.text


@pytest.mark.parametrize("sport", INDOOR_RUN_SPORTS)
def test_faster_than_anyone_is_refused(
    client: TestClient,  # noqa: F811
    sport: str,
) -> None:
    me = signed_up(client)
    path = f"/me/indoor-runs/{INDOOR_KEY}"
    most = int(MAX_SPEED_M_S[sport] * 2400)
    fast = client.put(
        path, json=indoor(activity=sport, distance_m=most + 1), headers=me
    )
    assert fast.status_code == 422, fast.text
    assert fast.json()["error"]["message"] == TOO_FAST
    at_most = client.put(path, json=indoor(activity=sport, distance_m=most), headers=me)
    assert at_most.status_code == 201, at_most.text


# --- Only for an app that reads it ---


def test_the_header_hides_one_without_a_track_and_never_one_with() -> None:
    today, tomorrow = reads_from([TODAY_APP]), reads_from([INDOOR_APP])
    for sport in INDOOR_RUN_ACTIVITIES:
        assert today.shows(sport)
        assert not today.shows(sport, tracked=False)
        assert tomorrow.shows(sport, tracked=False)
    # `indoor_run` alone is not enough: it has no line.
    assert not reads_from(["walking,indoor_run"]).shows("running", tracked=False)


def test_my_activities_hold_it_only_for_an_app_that_reads_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me)
    kept(client, me)
    # No header, and the app out today: the run with its track alone.
    for headers in (me, reading(me, TODAY_APP)):
        mine = client.get("/me/activities", headers=headers).json()["activities"]
        assert [a["id"] for a in mine] == [KEY]
    mine = client.get("/me/activities", headers=reading(me)).json()["activities"]
    by_key = {a["id"]: a for a in mine}
    assert set(by_key) == {KEY, INDOOR_KEY}
    run = by_key[INDOOR_KEY]
    assert (run["activity"], run["source"], run["track_preview"]) == (
        "running",
        "file",
        [],
    )
    assert (run["distance_m"], run["duration_s"]) == (8200, 2400)


def test_its_post_is_not_there_for_an_app_of_before(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    follows(client, reader, me)
    kept(client, me)
    drawing_id = drawn(client, me, INDOOR_KEY, title="Treadmill")["id"]
    owner = public_id(client, me)

    def feed(headers: Headers) -> list[str]:
        answer = client.get("/feed", headers=headers)
        assert answer.status_code == 200, answer.text
        return [post["id"] for post in answer.json()["posts"]]

    def profile(headers: Headers) -> list[str]:
        answer = client.get(f"/users/{owner}/drawings", headers=headers)
        assert answer.status_code == 200, answer.text
        return [drawing["id"] for drawing in answer.json()["drawings"]]

    for kinds in (None, TODAY_APP, "walking,indoor_run"):
        headers = reader if kinds is None else reading(reader, kinds)
        assert feed(headers) == [], kinds
        assert profile(headers) == [], kinds
        assert client.get(f"/drawings/{drawing_id}", headers=headers).status_code == 404
        mine = me if kinds is None else reading(me, kinds)
        assert client.get("/me/drawings", headers=mine).json()["drawings"] == []
    assert feed(reading(reader)) == [drawing_id]
    assert profile(reading(reader)) == [drawing_id]
    seen = client.get(f"/drawings/{drawing_id}", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert (seen.json()["activity"], seen.json()["source"]) == ("running", "file")
    assert seen.json()["track"] == []


def test_published_it_keeps_its_sport_and_makes_no_badge(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me)
    # Not a workout at the gym, not another sport: the run it is.
    for sport in ("gym", "walking", "swimming"):
        drawn(client, me, INDOOR_KEY, status=422, title="Treadmill", activity=sport)
    drawing = drawn(client, me, INDOOR_KEY, title="Treadmill", activity="running")
    assert drawing["activity"] == "running"
    profile = client.get(f"/users/{public_id(client, me)}", headers=reading(reader))
    assert profile.status_code == 200, profile.text
    assert profile.json()["badges"] == []


def test_deleting_the_account_deletes_it(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    with database.connect() as conn:
        conn.execute("DELETE FROM users")
        row = conn.execute("SELECT count(*) AS n FROM runs").fetchone()
        assert row is not None
        assert row["n"] == 0


def test_the_same_key_on_another_account_is_another_run(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    mine = kept(client, me)
    theirs = kept(client, reader, activity="cycling", distance_m=20_000)
    assert theirs["activity"] == "cycling"
    path = f"/me/indoor-runs/{INDOOR_KEY}"
    assert client.get(path, headers=me).json() == mine
    assert client.get(path, headers=reader).json() == theirs


def test_less_than_a_second_is_no_workout() -> None:
    with pytest.raises(ValidationError):
        IndoorRunRequestBody.model_validate(
            indoor(ended_at="2026-11-05T17:00:00.900Z", distance_m=0)
        )
    IndoorRunRequestBody.model_validate(
        indoor(ended_at="2026-11-05T17:00:01Z", distance_m=0, paused_s=0)
    )


def test_its_figures_are_kept_without_any_split(
    client: TestClient,  # noqa: F811
) -> None:
    # The calories of Apple Health go where every run's go.
    me = signed_up(client)
    kept(client, me)
    answer = client.put(
        f"/me/activities/{INDOOR_KEY}/stats", json={"kcal": 355}, headers=me
    )
    assert answer.status_code == 200, answer.text
    stats = answer.json()
    assert stats["kcal"] == 355
    assert stats["heart"] == {"avg_bpm": 151, "max_bpm": 176}
    assert not stats.get("splits_km") and not stats.get("splits_mile")


def test_with_show_heart_rate_off_only_its_owner_sees_heart_and_calories(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me, heart_shown=False)
    kcal = client.put(
        f"/me/activities/{INDOOR_KEY}/stats", json={"kcal": 355}, headers=me
    )
    assert kcal.status_code == 200, kcal.text
    drawing_id = drawn(client, me, INDOOR_KEY, title="Treadmill")["id"]
    path = f"/drawings/{drawing_id}"
    own = client.get(path, headers=reading(me)).json()["stats"]
    assert (own["heart"], own["kcal"]) == ({"avg_bpm": 151, "max_bpm": 176}, 355)
    seen = client.get(path, headers=reading(reader))
    assert seen.status_code == 200, seen.text
    stats = seen.json().get("stats") or {}
    assert stats.get("heart") is None and stats.get("kcal") is None


def test_the_search_and_the_calendar_follow_the_header(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me)
    drawing_id = drawn(client, me, INDOOR_KEY, title="Treadmill")["id"]

    def found(headers: Headers) -> list[str]:
        answer = client.get("/search/drawings", headers=headers)
        assert answer.status_code == 200, answer.text
        return [post["id"] for post in answer.json()["posts"]]

    def days(headers: Headers) -> list[Any]:
        answer = client.get(
            "/me/activity-calendar",
            params={"tz": "Europe/Rome", "month": "2026-11"},
            headers=headers,
        )
        assert answer.status_code == 200, answer.text
        return list(answer.json()["days"])

    for kinds in (None, TODAY_APP):
        assert found(reader if kinds is None else reading(reader, kinds)) == []
        assert days(me if kinds is None else reading(me, kinds)) == []
    assert found(reading(reader)) == [drawing_id]
    (day,) = days(reading(me))
    assert [one["activity"] for one in day["activities"]] == ["running"]


# --- The migration ---


def _track_check(db: Database) -> list[str]:
    with db.connect() as conn:
        row = conn.execute(
            "SELECT pg_get_constraintdef(oid) AS check FROM pg_constraint"
            " WHERE conname = 'runs_track_check'"
        ).fetchone()
    assert row is not None
    return re.findall(r"'([a-z_]+)'", str(row["check"]))


def _trackless_run(conn: psycopg.Connection[Any], user_id: int, activity: str) -> None:
    conn.execute(
        "INSERT INTO runs (user_id, key, track, pauses, started_at, distance_m,"
        " duration_s, created_at, activity)"
        " VALUES (%s, %s, NULL, '[]'::jsonb, now(), 0, 600, now(), %s)",
        (user_id, f"{activity:0<16}"[:16].replace("_", "0"), activity),
    )


def test_the_migration_widens_the_track_check_and_keeps_what_was_there(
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
    assert {"gym", "swimming", "yoga", "football", "padel"} <= set(before)
    assert not set(INDOOR_RUN_ACTIVITIES) & set(before)
    # The rows without a track kept before it: a workout at the gym, a swim
    # in a pool, a yoga session, a match indoors.
    with migrated.connect() as conn:
        user = conn.execute(
            "INSERT INTO users (email, username, password_hash, created_at,"
            " confirmed_16_at) VALUES ('a@example.com', 'runner_1', 'x', now(), now())"
            " RETURNING id"
        ).fetchone()
        assert user is not None
        for activity in before:
            _trackless_run(conn, user["id"], activity)
        with pytest.raises(psycopg.errors.CheckViolation), conn.transaction():
            _trackless_run(conn, user["id"], "running")
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    # What went without a track before, in its order, then the three.
    assert _track_check(migrated) == [*before, *INDOOR_RUN_ACTIVITIES]
    with migrated.connect() as conn:
        # Added without reading the table: a plain ADD would say validated.
        added = conn.execute(
            "SELECT convalidated FROM pg_constraint"
            " WHERE conname = 'runs_track_check'"
        ).fetchone()
        assert added is not None
        assert added["convalidated"] is False
        rows = conn.execute("SELECT activity FROM runs ORDER BY id").fetchall()
        assert [row["activity"] for row in rows] == before
        for activity in INDOOR_RUN_ACTIVITIES:
            _trackless_run(conn, user["id"], activity)
        # The check still holds for the others.
        with pytest.raises(psycopg.errors.CheckViolation), conn.transaction():
            _trackless_run(conn, user["id"], "hiking")
        # Every row passes it: it can be validated whenever wanted.
        conn.execute("ALTER TABLE runs VALIDATE CONSTRAINT runs_track_check")


def test_applied_twice_by_hand_it_lists_each_sport_once(
    database_url: str,
) -> None:
    migrated = Database(database_url)
    migrated.migrate()
    once = _track_check(migrated)
    sql = next(p for p in migrations() if p.name == MIGRATION).read_text("utf-8")
    with migrated.connect() as conn, conn.transaction():
        conn.execute(sql)  # type: ignore[arg-type]
    assert _track_check(migrated) == once
    assert len(once) == len(set(once))
