"""Pilates in the API (TASK-676 part A, ADR-0492).

A pilates session is saved as a yoga session is (test_yoga_api.py): a run of
`pilates` without a track, what it followed kept where a routine is
(stretch_sessions), by the same PUT /me/stretch-sessions/{key} with
`activity` "pilates" in its body. No route request may ask it, it gives no
personal best, it is never sent to Strava and no outing of a group is of it.

The server had it first (part A); the contract has it since part B, and the
app says `pilates` in X-MuW-Reads: only such an app receives a session.
"""

from __future__ import annotations

import json
import re
import shutil
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, get_args

import psycopg
import pytest
from fastapi.testclient import TestClient
from route_engine.models import SUPPORTED_ACTIVITIES, InvalidRequestError
from route_engine.walking import API_ACTIVITIES
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    signed_up,
    wall,  # noqa: F401
)
from test_sport_registry_api import in_the_contract

from shaperoute_api.activities import (
    RECORD_ACTIVITIES,
    TRACKLESS_ACTIVITIES,
    RunActivity,
)
from shaperoute_api.activity_graphs import check_supported
from shaperoute_api.db import Database, migrations
from shaperoute_api.group_runs import OUTING_SPORTS
from shaperoute_api.personal_bests import SPORTS, Sport
from shaperoute_api.reads import (
    INDOOR_ACTIVITIES,
    KINDS,
    NEWER_ACTIVITIES,
    OLD_APP,
    READS_HEADER,
    reads_from,
)
from shaperoute_api.safety_checkins import NO_MAP_ACTIVITIES
from shaperoute_api.sport_words import sport_words
from shaperoute_api.sports import SPORTS_BY_ACTIVITY
from shaperoute_api.strava import SPORT_TYPES
from shaperoute_api.stretch_sessions import SessionActivity, StretchSessionRequestBody

REPO = Path(__file__).resolve().parents[3]
CONTRACT = REPO / "packages" / "shared-types" / "fixtures"
MIGRATION = "0137_pilates.sql"
PILATES = "pilates"
PILATES_KEY = "9f8e7d6c5b4a3f2e"
YOGA_KEY = "5a4b3c2d1e0f9a8b"
# The app of today, which says `pilates` (part B); and the one of before, which
# reads a yoga session and no pilates.
PILATES_APP = json.loads((CONTRACT / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
TODAY_APP = ",".join(kind for kind in PILATES_APP.split(",") if kind != PILATES)
Headers = dict[str, str]


def session(**changes: Any) -> dict[str, Any]:
    """The example stretching session, as a pilates one unless changed."""
    body = json.loads((CONTRACT / "stretch-session.json").read_text(encoding="utf-8"))
    return {**body, "routine": "pilates_mat", "activity": PILATES, **changes}


def reading(headers: Headers, kinds: str = PILATES_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


@pytest.fixture(autouse=True)
def after_the_session(wall: WallClock) -> None:  # noqa: F811
    # The example session is of the morning of 2026-11-05.
    wall.t = datetime(2026, 11, 5, 8, 0, tzinfo=UTC)


def kept(
    app: TestClient, headers: Headers, key: str = PILATES_KEY, **changes: Any
) -> Any:
    answer = app.put(
        f"/me/stretch-sessions/{key}", json=session(**changes), headers=headers
    )
    assert answer.status_code == 201, answer.text
    return answer.json()


# --- the sport, without a database -----------------------------------------------


def test_pilates_is_a_sport_without_a_track_the_last_of_all() -> None:
    sport = SPORTS_BY_ACTIVITY[PILATES]
    assert sport.trackless and not sport.record_only
    assert sport.zones is None and sport.bests is None
    assert sport.description is None and sport.gpx_type is None
    assert sport.strava_type == "Pilates"
    assert get_args(RunActivity)[-1] == TRACKLESS_ACTIVITIES[-1] == PILATES
    assert PILATES not in RECORD_ACTIVITIES
    assert PILATES in get_args(SessionActivity)
    # A live of it has no map to check.
    assert PILATES in NO_MAP_ACTIVITIES


def test_its_name_is_pilates_in_every_language() -> None:
    words = sport_words(PILATES)
    assert words is not None
    assert dict(words) == dict.fromkeys(("en", "de", "it", "es", "fr"), "Pilates")


def test_no_route_no_best_no_strava_and_no_outing_of_a_group() -> None:
    assert PILATES not in API_ACTIVITIES
    assert PILATES not in SUPPORTED_ACTIVITIES
    with pytest.raises(InvalidRequestError):
        check_supported(PILATES)
    assert PILATES not in SPORTS
    assert PILATES not in get_args(Sport)
    # What has no track is never sent to Strava (strava.SPORT_TYPES).
    assert PILATES not in SPORT_TYPES
    # An outing without a route is of a sport recorded outdoors.
    assert PILATES not in OUTING_SPORTS


def test_the_contract_has_it_in_the_same_order() -> None:
    run_activities = json.loads((CONTRACT / "run-activities.json").read_text())
    reads = json.loads((CONTRACT / "reads.json").read_text())
    assert in_the_contract(get_args(RunActivity)) == run_activities["run_activities"]
    trackless = run_activities["trackless_activities"]
    assert in_the_contract(TRACKLESS_ACTIVITIES) == trackless
    assert run_activities["run_activities"][-1] == PILATES
    assert in_the_contract(KINDS) == reads["kinds"]
    assert PILATES in PILATES_APP.split(",") and PILATES not in TODAY_APP.split(",")
    # The contract of the routes keeps only what is drawn: no line there.
    contract = json.loads((CONTRACT / "contract.json").read_text())
    assert PILATES not in contract["activities"]
    assert PILATES not in contract["distance_limits_m"]


def test_the_example_of_the_contract_is_a_pilates_session() -> None:
    example = json.loads(
        (CONTRACT / "pilates-session.json").read_text(encoding="utf-8")
    )
    body = StretchSessionRequestBody.model_validate(example)
    assert (body.activity, body.routine) == (PILATES, "pilates_core")
    assert body.duration_s() == 900


# --- what an app reads ------------------------------------------------------------


def test_only_an_app_that_says_pilates_and_trackless_reads_it() -> None:
    assert NEWER_ACTIVITIES[-1] == PILATES and PILATES in KINDS
    assert not OLD_APP.shows(PILATES, tracked=False)
    today = reads_from([TODAY_APP])
    assert today.shows("yoga", tracked=False)
    assert not today.shows(PILATES, tracked=False)
    assert reads_from([PILATES_APP]).shows(PILATES, tracked=False)
    assert not reads_from([PILATES]).shows(PILATES, tracked=False)


# --- the database -----------------------------------------------------------------


def test_a_session_is_saved_once_as_a_run_of_pilates(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    first = kept(client, me)
    assert first == {
        "id": PILATES_KEY,
        "started_at": "2026-11-05T06:30:00Z",
        "duration_s": 600,
        "routine": "pilates_mat",
        "minutes": 10,
        "exercises": 10,
        "activity": PILATES,
    }
    # Sent again, as a yoga session too, it stays what it was.
    url = f"/me/stretch-sessions/{PILATES_KEY}"
    again = client.put(url, json=session(activity="yoga", minutes=3), headers=me)
    assert again.status_code == 200
    assert again.json() == first
    assert client.get(url, headers=me).json() == first
    with database.connect() as conn:
        row = conn.execute(
            "SELECT r.activity, r.track IS NULL AS lineless, r.distance_m, s.routine"
            " FROM runs r JOIN stretch_sessions s ON s.run_id = r.id"
        ).fetchone()
        assert tuple(row.values()) == (PILATES, True, 0, "pilates_mat")
    # Deleting the run deletes what it followed.
    assert client.delete(f"/me/activities/{PILATES_KEY}", headers=me).status_code == 204
    assert client.get(url, headers=me).status_code == 404
    with database.connect() as conn:
        count = conn.execute("SELECT count(*) AS n FROM stretch_sessions").fetchone()
        assert count["n"] == 0


def test_it_is_in_my_activities_only_for_an_app_that_reads_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    kept(client, me, YOGA_KEY, activity="yoga", routine="yoga_morning")
    mine = client.get("/me/activities", headers=reading(me))
    assert mine.status_code == 200, mine.text
    assert {a["id"]: a["activity"] for a in mine.json()["activities"]} == {
        PILATES_KEY: PILATES,
        YOGA_KEY: "yoga",
    }
    # The app of today has the yoga session and no pilates; one that says
    # `pilates` without `trackless`, neither.
    today = client.get("/me/activities", headers=reading(me, TODAY_APP))
    assert [a["id"] for a in today.json()["activities"]] == [YOGA_KEY]
    lined = client.get("/me/activities", headers=reading(me, f"yoga,{PILATES}"))
    assert lined.json()["activities"] == []


def test_it_is_published_without_a_line_only_to_an_app_that_reads_it(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me)
    drawing_id = str(drawn(client, me, PILATES_KEY, activity=PILATES)["id"])
    url = f"/drawings/{drawing_id}"
    seen = client.get(url, headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert (seen.json()["activity"], seen.json()["track"]) == (PILATES, [])
    figures = client.get(f"{url}/stretch", headers=reading(reader))
    assert figures.json() == {"routine": "pilates_mat", "minutes": 10, "exercises": 10}
    feed = client.get("/feed", headers=reading(reader))
    assert [post["id"] for post in feed.json()["posts"]] == [drawing_id]
    # An app of before the header, and the app of today, have none of it.
    for headers in (reader, reading(reader, TODAY_APP)):
        assert client.get(url, headers=headers).status_code == 404
        assert client.get(f"{url}/stretch", headers=headers).status_code == 404
        feed = client.get("/feed", headers=headers)
        assert feed.status_code == 200, feed.text
        assert feed.json()["posts"] == []


def test_a_request_without_activity_is_still_a_stretching_session() -> None:
    plain = session()
    del plain["activity"]
    assert StretchSessionRequestBody.model_validate(plain).activity == "stretching"


# --- the migration ----------------------------------------------------------------

CHECKS = (
    "favorites_activity_check",
    "runs_activity_check",
    "group_runs_activity_check",
    "run_bests_sport_check",
    "runs_track_check",
)
LINE = "ST_GeomFromEWKT('SRID=4326;LINESTRINGM(11 46 0, 11.001 46.001 60)')"


def _checks(db: Database) -> dict[str, list[str]]:
    with db.connect() as conn:
        rows = conn.execute(
            "SELECT conname, pg_get_constraintdef(oid) AS check"
            " FROM pg_constraint WHERE conname = ANY(%s)",
            (list(CHECKS),),
        ).fetchall()
    return {
        str(row["conname"]): re.findall(r"'([a-z_]+)'", str(row["check"]))
        for row in rows
    }


def _before(database_url: str, folder: Path) -> Database:
    """A database at every migration before this one."""
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, folder / path.name)
    db = Database(database_url)
    db.migrate(folder)
    return db


def _this_one(folder: Path) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    shutil.copy(ours[0], folder / MIGRATION)


def _run(conn: Any, user: Any, activity: str, *, tracked: bool) -> None:
    conn.execute(
        "INSERT INTO runs (user_id, key, track, started_at, distance_m,"
        " duration_s, created_at, activity) VALUES"
        f" (%s, %s, {LINE if tracked else 'NULL'}, now(), 0, 60, now(), %s)",
        (user, uuid.uuid4().hex, activity),
    )


def test_the_migration_keeps_every_sport_and_lets_pilates_in(
    database_url: str, tmp_path: Path
) -> None:
    db = _before(database_url, tmp_path)
    before = _checks(db)
    assert set(before) == set(CHECKS)
    assert not any(PILATES in names for names in before.values())
    # Every sport of today but pilates, and what goes without a track: with
    # others there too, as the runs indoors of TASK-672 (0135), whichever of
    # the two migrations comes first.
    sports = [a for a in get_args(RunActivity) if a != PILATES]
    lineless = [a for a in TRACKLESS_ACTIVITIES if a != PILATES]
    lineless += ["swimming", *INDOOR_ACTIVITIES]
    assert set(before["runs_activity_check"]) == set(sports)
    assert set(before["runs_track_check"]) >= set(lineless)
    with db.connect() as conn:
        added = conn.execute(
            "INSERT INTO users (email, password_hash, username, confirmed_16_at,"
            " created_at) VALUES ('ada@example.org', 'x', 'ada', now(), now())"
            " RETURNING id"
        ).fetchone()
        user = added["id"]
        for sport in sports:
            _run(conn, user, sport, tracked=True)
        for sport in lineless:
            _run(conn, user, sport, tracked=False)
    _this_one(tmp_path)
    assert db.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert db.migrate(tmp_path) == []
    assert _checks(db) == {
        **before,
        "runs_activity_check": [*before["runs_activity_check"], PILATES],
        "runs_track_check": [*before["runs_track_check"], PILATES],
    }
    with db.connect() as conn:
        # The rows of before are all there, and the same go in again.
        count = conn.execute("SELECT count(*) AS n FROM runs").fetchone()["n"]
        assert count == len(sports) + len(lineless)
        conn.execute("DELETE FROM runs")
        for sport in [*sports, PILATES]:
            _run(conn, user, sport, tracked=True)
        for sport in [*lineless, PILATES]:
            _run(conn, user, sport, tracked=False)
    # A sport nobody knows stays out, and a hike still needs its track.
    for sport, tracked, refused_by in (
        ("curling", True, "runs_activity_check"),
        ("hiking", False, "runs_track_check"),
    ):
        with pytest.raises(psycopg.errors.CheckViolation) as refused:
            with db.connect() as conn:
                _run(conn, user, sport, tracked=tracked)
        assert refused.value.diag.constraint_name == refused_by


def test_the_migration_does_not_wait_behind_a_busy_table(
    database_url: str, tmp_path: Path
) -> None:
    db = _before(database_url, tmp_path)
    before = _checks(db)
    text = [p for p in migrations() if p.name == MIGRATION][0].read_text("utf-8")
    assert text.count("SET LOCAL lock_timeout = '5s';") == 1
    # The same migration with a shorter wait: the test does not take 5 s.
    (tmp_path / MIGRATION).write_text(text.replace("'5s'", "'100ms'"), "utf-8")
    with db.connect() as busy:
        busy.execute("SELECT count(*) FROM runs")
        with pytest.raises(psycopg.errors.LockNotAvailable):
            db.migrate(tmp_path)
    # Nothing is left half done, and once the table is free it goes in.
    assert _checks(db) == before
    assert db.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
