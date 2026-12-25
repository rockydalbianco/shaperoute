"""Yoga in the API (TASK-531 parts B1 and B2, ADR-0426).

A yoga session is a stretching session saved as another activity: a run of
`yoga` without a track, its practice kept where a routine is
(stretch_sessions), by the same PUT /me/stretch-sessions/{key} with
`activity` "yoga" in its body. A request that does not say is a stretching
session, as every app before sends it. No route request may ask it, it gives
no personal best, it is never sent to Strava and no outing of a group is of
it. Its migration widens the two checks of runs and keeps the others.

The server had it before the contract (part B1); since part B2 the contract
of packages/shared-types has it too, and its example session
(fixtures/yoga-session.json). An app that says `yoga` and `trackless` in
X-MuW-Reads receives a session; one of before does not.
"""

from __future__ import annotations

import json
import re
import shutil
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
from test_sport_registry_api import FIELD, in_the_contract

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
    KINDS,
    NEWER_ACTIVITIES,
    OLD_APP,
    READS_HEADER,
    reads_from,
)
from shaperoute_api.sports import SPORTS_BY_ACTIVITY
from shaperoute_api.strava import SPORT_TYPES
from shaperoute_api.stretch_sessions import SessionActivity, StretchSessionRequestBody

REPO = Path(__file__).resolve().parents[3]
CONTRACT = REPO / "packages" / "shared-types" / "fixtures"
MIGRATION = "0096_yoga.sql"
YOGA = "yoga"
YOGA_KEY = "5a4b3c2d1e0f9a8b"
STRETCH_KEY = "7c6b5a4f3e2d1c0b"
# The app of today, which says `yoga` (part B2); and the one of before, which
# reads a stretching session and no yoga.
YOGA_APP = json.loads((CONTRACT / "reads.json").read_text(encoding="utf-8"))["this_app"]
TODAY_APP = ",".join(kind for kind in YOGA_APP.split(",") if kind != YOGA)
Headers = dict[str, str]


def session(**changes: Any) -> dict[str, Any]:
    """The example stretching session, as a yoga practice unless changed."""
    body = json.loads((CONTRACT / "stretch-session.json").read_text(encoding="utf-8"))
    return {**body, "routine": "yoga_morning", "activity": YOGA, **changes}


def reading(headers: Headers, kinds: str = YOGA_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


@pytest.fixture(autouse=True)
def after_the_session(wall: WallClock) -> None:  # noqa: F811
    # The example session is of the morning of 2026-11-05.
    wall.t = datetime(2026, 11, 5, 8, 0, tzinfo=UTC)


def kept(app: TestClient, headers: Headers, key: str = YOGA_KEY, **changes: Any) -> Any:
    answer = app.put(
        f"/me/stretch-sessions/{key}", json=session(**changes), headers=headers
    )
    assert answer.status_code == 201, answer.text
    return answer.json()


# --- the sport, without a database -----------------------------------------------


def test_yoga_is_a_sport_without_a_track_after_the_stretching() -> None:
    sport = SPORTS_BY_ACTIVITY[YOGA]
    assert sport.trackless and not sport.record_only
    assert sport.zones is None and sport.bests is None
    assert sport.description is None and sport.gpx_type is None
    # A pilates session after it (TASK-676 part A).
    assert TRACKLESS_ACTIVITIES == ("gym", "stretching", YOGA, "pilates")
    # The last of the activities, after the ones with a track.
    assert get_args(RunActivity)[-4:] == TRACKLESS_ACTIVITIES
    assert YOGA not in RECORD_ACTIVITIES


def test_a_session_is_of_the_stretching_or_of_yoga_and_has_no_track() -> None:
    # Or of pilates, since TASK-676 part A (test_pilates_api.py).
    assert get_args(SessionActivity) == ("stretching", YOGA, "pilates")
    assert set(get_args(SessionActivity)) <= set(TRACKLESS_ACTIVITIES)


def test_no_route_no_best_no_strava_and_no_outing_of_a_group() -> None:
    assert YOGA not in API_ACTIVITIES
    assert YOGA not in SUPPORTED_ACTIVITIES
    with pytest.raises(InvalidRequestError):
        check_supported(YOGA)
    assert YOGA not in SPORTS
    assert YOGA not in get_args(Sport)
    # What has no track is never sent to Strava (strava.SPORT_TYPES).
    assert YOGA not in SPORT_TYPES
    # An outing without a route is of a sport recorded outdoors.
    assert YOGA not in OUTING_SPORTS


def test_the_contract_has_it_in_the_same_order() -> None:
    run_activities = json.loads((CONTRACT / "run-activities.json").read_text())
    reads = json.loads((CONTRACT / "reads.json").read_text())
    assert in_the_contract(get_args(RunActivity)) == run_activities["run_activities"]
    trackless = run_activities["trackless_activities"]
    assert in_the_contract(TRACKLESS_ACTIVITIES) == trackless
    # Then a pilates session (TASK-676 part B).
    assert run_activities["run_activities"][-2] == YOGA
    assert in_the_contract(KINDS) == reads["kinds"]
    assert YOGA in YOGA_APP.split(",") and YOGA not in TODAY_APP.split(",")
    # The contract of the routes keeps only what is drawn: no line there.
    contract = json.loads((CONTRACT / "contract.json").read_text())
    assert YOGA not in contract["activities"]
    assert YOGA not in contract["distance_limits_m"]


def test_the_example_of_the_contract_is_a_yoga_session() -> None:
    example = json.loads((CONTRACT / "yoga-session.json").read_text(encoding="utf-8"))
    body = StretchSessionRequestBody.model_validate(example)
    assert (body.activity, body.routine) == (YOGA, "morning")
    assert body.duration_s() == 600
    plain = json.loads((CONTRACT / "stretch-session.json").read_text(encoding="utf-8"))
    assert set(example) == set(plain) | {"activity"}


# --- what an app reads ------------------------------------------------------------


def test_no_app_of_before_reads_it() -> None:
    assert YOGA in NEWER_ACTIVITIES and YOGA in KINDS
    order = list(get_args(RunActivity))
    assert list(NEWER_ACTIVITIES) == [a for a in order if a in NEWER_ACTIVITIES]
    assert not OLD_APP.shows(YOGA, tracked=False)
    today = reads_from([TODAY_APP])
    assert today.shows("stretching", tracked=False)
    assert not today.shows(YOGA, tracked=False)
    # The app of today says it, and what has no track.
    assert reads_from([YOGA_APP]).shows(YOGA, tracked=False)
    assert not reads_from([YOGA]).shows(YOGA, tracked=False)


# --- the request ------------------------------------------------------------------


def test_the_example_is_a_yoga_session_and_without_activity_a_stretching_one() -> None:
    body = StretchSessionRequestBody.model_validate(session())
    assert (body.activity, body.routine) == (YOGA, "yoga_morning")
    assert body.duration_s() == 600
    plain = session()
    del plain["activity"]
    assert StretchSessionRequestBody.model_validate(plain).activity == "stretching"


@pytest.mark.parametrize("activity", ["gym", "running", "swimming", "boxing", "", None])
def test_a_session_of_another_activity_is_refused(activity: Any) -> None:
    with pytest.raises(ValueError):
        StretchSessionRequestBody.model_validate(session(activity=activity))


# --- the database -----------------------------------------------------------------


def test_a_yoga_session_is_saved_once_as_a_run_of_yoga(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    first = kept(client, me)
    assert first == {
        "id": YOGA_KEY,
        "started_at": "2026-11-05T06:30:00Z",
        "duration_s": 600,
        "routine": "yoga_morning",
        "minutes": 10,
        "exercises": 10,
        "activity": YOGA,
    }
    # Sent again, as a stretching session too, it stays what it was.
    again = client.put(
        f"/me/stretch-sessions/{YOGA_KEY}",
        json=session(activity="stretching", minutes=3),
        headers=me,
    )
    assert again.status_code == 200
    assert again.json() == first
    assert client.get(f"/me/stretch-sessions/{YOGA_KEY}", headers=me).json() == first
    with database.connect() as conn:
        row = conn.execute(
            "SELECT r.activity, r.track IS NULL AS lineless, r.distance_m, s.routine"
            " FROM runs r JOIN stretch_sessions s ON s.run_id = r.id"
        ).fetchone()
        assert tuple(row.values()) == (YOGA, True, 0, "yoga_morning")
        # A run of another sport still needs its track.
        user = conn.execute("SELECT id FROM users").fetchone()
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute(
                "INSERT INTO runs (user_id, key, track, started_at, distance_m,"
                " duration_s, created_at, activity) VALUES"
                " (%s, 'abcdefgh12345678', NULL, now(), 0, 60, now(), 'running')",
                (user["id"],),
            )


def test_an_unknown_activity_is_refused_by_the_endpoint(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    answer = client.put(
        f"/me/stretch-sessions/{YOGA_KEY}", json=session(activity="gym"), headers=me
    )
    assert answer.status_code == 422
    assert client.get(f"/me/stretch-sessions/{YOGA_KEY}", headers=me).status_code == 404


def test_it_is_in_my_activities_only_for_an_app_that_reads_yoga(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    kept(client, me, STRETCH_KEY, activity="stretching", routine="morning")
    mine = client.get("/me/activities", headers=reading(me))
    assert mine.status_code == 200, mine.text
    assert {a["id"]: a["activity"] for a in mine.json()["activities"]} == {
        YOGA_KEY: YOGA,
        STRETCH_KEY: "stretching",
    }
    # The app of today has the stretching session and no yoga; one that
    # says `yoga` without `trackless`, neither.
    today = client.get("/me/activities", headers=reading(me, TODAY_APP))
    assert [a["id"] for a in today.json()["activities"]] == [STRETCH_KEY]
    lined = client.get("/me/activities", headers=reading(me, f"stretching,{YOGA}"))
    assert lined.json()["activities"] == []


def test_deleting_the_run_deletes_its_practice(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    assert client.delete(f"/me/activities/{YOGA_KEY}", headers=me).status_code == 204
    with database.connect() as conn:
        count = conn.execute("SELECT count(*) AS n FROM stretch_sessions").fetchone()
        assert count["n"] == 0
    assert client.get(f"/me/stretch-sessions/{YOGA_KEY}", headers=me).status_code == 404


# --- published without a line -----------------------------------------------------


def test_it_is_published_without_a_line_with_its_practice(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me)
    drawing_id = str(drawn(client, me, YOGA_KEY, activity=YOGA)["id"])
    with database.connect() as conn:
        row = conn.execute("SELECT track IS NULL AS lineless, trackless FROM drawings")
        assert tuple(row.fetchone().values()) == (True, True)
    seen = client.get(f"/drawings/{drawing_id}", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert (seen.json()["activity"], seen.json()["track"]) == (YOGA, [])
    figures = client.get(f"/drawings/{drawing_id}/stretch", headers=reading(reader))
    assert figures.status_code == 200, figures.text
    assert figures.json() == {"routine": "yoga_morning", "minutes": 10, "exercises": 10}
    feed = client.get("/feed", headers=reading(reader))
    assert [post["id"] for post in feed.json()["posts"]] == [drawing_id]
    # An app of before the header, and the app of today, which reads the
    # stretching and no yoga, have none of it.
    for headers in (reader, reading(reader, TODAY_APP)):
        assert client.get(f"/drawings/{drawing_id}", headers=headers).status_code == 404
        assert (
            client.get(f"/drawings/{drawing_id}/stretch", headers=headers).status_code
            == 404
        )
        feed = client.get("/feed", headers=headers)
        assert feed.status_code == 200, feed.text
        assert feed.json()["posts"] == []


# --- the migration ----------------------------------------------------------------

CHECKS = (
    "favorites_activity_check",
    "runs_activity_check",
    "group_runs_activity_check",
    "run_bests_sport_check",
    "runs_track_check",
)


def _checks(db: Database) -> dict[str, list[str]]:
    with db.connect() as conn:
        rows = conn.execute(
            "SELECT conname, pg_get_constraintdef(oid) AS check FROM pg_constraint"
            " WHERE conname = ANY(%s)",
            (list(CHECKS),),
        ).fetchall()
    return {
        str(row["conname"]): re.findall(r"'([a-z_]+)'", str(row["check"]))
        for row in rows
    }


def test_the_migration_adds_it_to_the_two_checks_of_runs_and_keeps_the_rest(
    database_url: str, tmp_path: Path
) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    before = _checks(migrated)
    assert set(before) == set(CHECKS)
    assert not any(YOGA in kept_names for kept_names in before.values())
    assert before["runs_track_check"] == ["gym", "swimming", "stretching"]
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    after = _checks(migrated)
    assert after == {
        **before,
        "runs_activity_check": [*before["runs_activity_check"], YOGA],
        "runs_track_check": [*before["runs_track_check"], YOGA],
    }
    # Every activity of a run is let in once all migrations up to this one
    # ran, and what goes without a track is what the API saves without one
    # (a swim in a pool besides, TASK-400).
    # But the field sports, of a later migration (TASK-552), and the e-bike
    # (0120, TASK-605), and pilates (0137, TASK-676).
    later = {*FIELD, "e_biking", "pilates"}
    assert set(get_args(RunActivity)) - later <= set(after["runs_activity_check"])
    assert set(after["runs_track_check"]) == {
        *TRACKLESS_ACTIVITIES,
        "swimming",
    } - {"pilates"}
