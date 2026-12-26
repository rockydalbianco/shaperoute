"""The field sports in the API (TASK-552 parts A and B1, ADR-0436).

A football match (`football`), a five-a-side match (`futsal`), a basketball
game (`basketball`), a round of golf (`golf`), a tennis match (`tennis`) and
a padel match (`padel`) are recorded without a shape, as the water sports:
saved, listed and opened as any run, read only by the apps that say so, sent
to Strava as "Soccer" (both kinds of football), "Basketball", "Golf",
"Tennis" and "Padel" and written in a GPX with their own <type>. No route
request may ask one, they count nothing in the shape game and give no
personal best. Their migration widens the check of runs and, for the outings
of a group without a route (0090), the check of group runs, keeping what was
there before.

The server had them before the contract (part A); since the app part (B1)
the contract of packages/shared-types has them too, in the same order, and
an app that says them in X-MuW-Reads receives them.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from typing import Any, get_args

import pytest
from fastapi.testclient import TestClient
from route_engine.models import SUPPORTED_ACTIVITIES, InvalidRequestError
from route_engine.walking import API_ACTIVITIES
from test_game_rules import Runner
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    five_k,
    saved,
    signed_up,
)
from test_sport_registry_api import FIELD, WATER, in_the_contract

from shaperoute_api.activities import (
    RECORD_ACTIVITIES,
    TRACKLESS_ACTIVITIES,
    RunActivity,
)
from shaperoute_api.activity_graphs import check_supported
from shaperoute_api.db import Database, migrations
from shaperoute_api.game_rules import NOT_RUNNING, ON_FOOT, evaluate
from shaperoute_api.group_runs import OUTING_SPORTS
from shaperoute_api.groups import SPORTS as GROUP_SPORTS
from shaperoute_api.personal_bests import SPORTS, Sport
from shaperoute_api.reads import KINDS, NEWER_ACTIVITIES, OLD_APP, reads_from
from shaperoute_api.run_gpx import gpx_type, with_type
from shaperoute_api.sports import SPORTS_BY_ACTIVITY
from shaperoute_api.strava import SPORT_TYPES

REPO = Path(__file__).resolve().parents[3]
CONTRACT = REPO / "packages" / "shared-types" / "fixtures"
MIGRATION = "0101_field_sports.sql"
# In the order of RunActivity, each with what Strava calls it: Strava has no
# five-a-side, so both kinds of football are "Soccer".
STRAVA = {
    "football": "Soccer",
    "futsal": "Soccer",
    "basketball": "Basketball",
    "golf": "Golf",
    "tennis": "Tennis",
    "padel": "Padel",
}
each = pytest.mark.parametrize("sport", FIELD)


# --- the order, and the contract that has them too -------------------------------


def test_they_are_the_sports_of_the_task_in_its_order() -> None:
    assert tuple(STRAVA) == FIELD


def test_they_are_recorded_without_a_shape_after_the_water_sports() -> None:
    assert RECORD_ACTIVITIES == (
        "skiing",
        "xc_skiing",
        "ski_touring",
        "paragliding",
        "alpinism",
        *WATER,
        *FIELD,
    )
    order = list(get_args(RunActivity))
    first = order.index("surfing") + 1
    assert tuple(order[first : first + len(FIELD)]) == FIELD
    # Then what is saved without a track: the gym, the stretching, yoga.
    assert tuple(order[first + len(FIELD) :]) == TRACKLESS_ACTIVITIES


def test_the_contract_has_them_in_the_same_order() -> None:
    run_activities = json.loads((CONTRACT / "run-activities.json").read_text())
    reads = json.loads((CONTRACT / "reads.json").read_text())
    contract = json.loads((CONTRACT / "contract.json").read_text())
    assert in_the_contract(get_args(RunActivity)) == run_activities["run_activities"]
    assert list(RECORD_ACTIVITIES) == run_activities["record_activities"]
    assert in_the_contract(KINDS) == reads["kinds"]
    for sport in FIELD:
        # The contract of the routes keeps only what is drawn: no line there.
        assert sport not in contract["activities"]
        assert sport not in contract["distance_limits_m"]


@each
def test_no_route_is_planned_for_them(sport: str) -> None:
    assert sport not in API_ACTIVITIES
    assert sport not in SUPPORTED_ACTIVITIES
    with pytest.raises(InvalidRequestError):
        check_supported(sport)


# --- the sports -------------------------------------------------------------------


@each
def test_the_sport(sport: str) -> None:
    registered = SPORTS_BY_ACTIVITY[sport]
    assert registered.record_only and not registered.trackless
    assert registered.bests is None and registered.zones is None
    assert registered.description is None
    assert SPORT_TYPES[sport] == STRAVA[sport]
    assert gpx_type(sport) == sport


@each
def test_its_gpx_says_what_it_is(sport: str) -> None:
    gpx = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1">'
        "<trk><name>Match</name><trkseg/></trk></gpx>\n"
    )
    typed = with_type(gpx, sport)
    assert re.search(rf"<name>Match</name>\s*<type>{sport}</type>", typed)


@each
def test_it_counts_nothing_in_the_shape_game(sport: str) -> None:
    assert sport not in ON_FOOT
    game = evaluate(Runner().run(6_000, 1.5).fixes, [], sport)
    assert not game.counted and game.reason == NOT_RUNNING
    assert game.counted_m == 0 and game.best_s == {}


@each
def test_it_has_no_bests(sport: str) -> None:
    assert sport not in SPORTS
    assert sport not in get_args(Sport)


# --- the groups -------------------------------------------------------------------


@each
def test_a_group_and_its_outings_take_it(sport: str) -> None:
    # Both lists are RunActivity's own (groups.py, group_runs.py): a group
    # may be of a field sport, and plan a match of it without a route.
    assert sport in GROUP_SPORTS
    assert sport in OUTING_SPORTS


# --- what an app reads ------------------------------------------------------------


@each
def test_only_an_app_that_says_it_reads_it(sport: str) -> None:
    assert sport in NEWER_ACTIVITIES and sport in KINDS
    assert not OLD_APP.shows(sport)
    # The app of today says what the contract has: the six of them, since
    # the app part (B1).
    reads = json.loads((CONTRACT / "reads.json").read_text())
    assert reads_from([reads["this_app"]]).shows(sport)
    # An app of before the app part did not say them; one that says this one
    # alone reads it and not the other five.
    before = ",".join(k for k in reads["this_app"].split(",") if k not in FIELD)
    assert not reads_from([before]).shows(sport)
    said = reads_from([f"{before},{sport}"])
    assert [one for one in FIELD if said.shows(one)] == [sport]


def test_the_newer_activities_are_in_the_order_of_run_activity() -> None:
    order = list(get_args(RunActivity))
    assert list(NEWER_ACTIVITIES) == [a for a in order if a in NEWER_ACTIVITIES]


# --- saved ------------------------------------------------------------------------


@each
def test_it_is_saved_listed_and_opened(
    sport: str, client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(90, activity=sport))
    # An app that does not say it reads it sees nothing: not an app of
    # before, nor one that says another field sport.
    assert client.get("/me/activities", headers=me).json()["activities"] == []
    other = next(one for one in FIELD if one != sport)
    assert (
        client.get("/me/activities", headers={**me, "X-MuW-Reads": other}).json()[
            "activities"
        ]
        == []
    )
    (listed,) = client.get(
        "/me/activities", headers={**me, "X-MuW-Reads": sport}
    ).json()["activities"]
    assert listed["activity"] == sport
    whole = client.get(f"/me/activities/{KEYS[0]}", headers=me).json()
    assert whole["activity"] == sport
    assert len(whole["track"]) == 52


@each
def test_it_gives_no_personal_best(
    sport: str, client: TestClient, database: Database  # noqa: F811
) -> None:
    # The same 5 km at 12 km/h: a run's best, none on a pitch.
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(30))
    saved(client, me, KEYS[1], five_k(30, day=1, activity=sport))
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT a.activity, count(b.run_id) AS bests FROM runs a"
            " LEFT JOIN run_bests b ON b.run_id = a.id GROUP BY a.activity"
        ).fetchall()
    bests = {row["activity"]: row["bests"] for row in rows}
    assert bests["running"] > 0
    assert bests[sport] == 0


# --- the migration ----------------------------------------------------------------

CHECKS = (
    "favorites_activity_check",
    "runs_activity_check",
    "group_runs_activity_check",
    "run_bests_sport_check",
)
WIDENED = ("runs_activity_check", "group_runs_activity_check")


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


def _track_check(db: Database) -> Any:
    with db.connect() as conn:
        return conn.execute(
            "SELECT pg_get_constraintdef(oid) AS check FROM pg_constraint"
            " WHERE conname = 'runs_track_check'"
        ).fetchone()


def test_the_migration_adds_them_to_runs_and_group_runs_and_keeps_the_rest(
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
    assert not any(sport in kept for kept in before.values() for sport in FIELD)
    track_check = _track_check(migrated)
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    after = _checks(migrated)
    expected: dict[str, Any] = {
        **before,
        **{name: [*before[name], *FIELD] for name in WIDENED},
    }
    assert after == expected
    # The track is always there in this part: its check stays as it was.
    assert _track_check(migrated) == track_check
    # Every activity of a run is let in once all migrations up to this one
    # ran, and every sport of an outing without a route in a group run;
    # but the e-bike and pilates, of later migrations (0120, TASK-605; 0137,
    # TASK-676).
    later = {"e_biking", "pilates"}
    assert set(get_args(RunActivity)) - later <= set(after["runs_activity_check"])
    assert set(OUTING_SPORTS) - later <= set(after["group_runs_activity_check"])


@each
def test_the_database_takes_a_match_and_refuses_a_name_it_does_not_know(
    sport: str, client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(90, activity=sport))
    with database.connect() as conn:
        (row,) = conn.execute("SELECT activity FROM runs").fetchall()
    assert row["activity"] == sport
    # A name the checks do not list is still refused, by the API before
    # the database.
    response = client.put(
        f"/me/activities/{KEYS[1]}",
        headers=me,
        json=five_k(90, day=1, activity="curling"),
    )
    assert response.status_code == 422
