"""The water sports in the API (TASK-533 part A, ADR-0428).

An outing under sail (`sailing`), a windsurf (`windsurfing`), a kitesurf
(`kitesurfing`) and a surf session (`surfing`) are recorded without a shape,
as a day of alpinism: saved, listed and opened as any run, read only by the
apps that say so, sent to Strava as "Sail", "Windsurf", "Kitesurf" and
"Surfing" and written in a GPX with their own <type>. No route request may
ask one, they count nothing in the shape game and give no personal best.
Their migration widens the check of runs and, for the outings of a group
without a route (0090), the check of group runs, keeping what was there
before.

The server had them before the contract (part A); since the app part (B)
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
from test_sport_registry_api import APP_LATER, FIELD, in_the_contract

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
MIGRATION = "0095_water_sports.sql"
# In the order of RunActivity, each with what Strava calls it.
STRAVA = {
    "sailing": "Sail",
    "windsurfing": "Windsurf",
    "kitesurfing": "Kitesurf",
    "surfing": "Surfing",
}
WATER = tuple(STRAVA)
each = pytest.mark.parametrize("sport", WATER)


# --- the order, and the contract that has them too -----------------------------


def test_the_water_sports_are_recorded_without_a_shape_after_alpinism() -> None:
    assert RECORD_ACTIVITIES == (
        "skiing",
        "xc_skiing",
        "ski_touring",
        "paragliding",
        "alpinism",
        *WATER,
        # The field sports after them (TASK-552).
        *FIELD,
    )
    order = list(get_args(RunActivity))
    first = order.index("alpinism") + 1
    assert tuple(order[first : first + len(WATER)]) == WATER
    # Then the field sports (TASK-552), and what is saved without a track:
    # the gym, the stretching.
    assert tuple(order[first + len(WATER) :]) == (*FIELD, *TRACKLESS_ACTIVITIES)


def test_the_contract_has_them_in_the_same_order() -> None:
    run_activities = json.loads((CONTRACT / "run-activities.json").read_text())
    reads = json.loads((CONTRACT / "reads.json").read_text())
    contract = json.loads((CONTRACT / "contract.json").read_text())
    assert in_the_contract(get_args(RunActivity)) == run_activities["run_activities"]
    assert list(RECORD_ACTIVITIES) == run_activities["record_activities"]
    assert in_the_contract(KINDS) == reads["kinds"]
    for sport in WATER:
        # The contract of the routes keeps only what is drawn: no line there.
        assert sport not in contract["activities"]
        assert sport not in contract["distance_limits_m"]


@each
def test_no_route_is_planned_on_the_water_for_them(sport: str) -> None:
    if sport in APP_LATER:
        # Sailing is drawn by the API since part G2b, before the app plans it.
        assert sport in API_ACTIVITIES and sport in SUPPORTED_ACTIVITIES
        check_supported(sport)
        return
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
    assert (registered.description is None) == (sport not in APP_LATER)
    assert SPORT_TYPES[sport] == STRAVA[sport]
    assert gpx_type(sport) == sport


@each
def test_its_gpx_says_what_it_is(sport: str) -> None:
    gpx = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1">'
        "<trk><name>Out</name><trkseg/></trk></gpx>\n"
    )
    typed = with_type(gpx, sport)
    assert re.search(rf"<name>Out</name>\s*<type>{sport}</type>", typed)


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
    # may be of a water sport, and plan an outing of it without a route.
    assert sport in GROUP_SPORTS
    assert sport in OUTING_SPORTS


# --- what an app reads ------------------------------------------------------------


@each
def test_only_an_app_that_says_it_reads_it(sport: str) -> None:
    assert sport in NEWER_ACTIVITIES and sport in KINDS
    assert not OLD_APP.shows(sport)
    # The app of today says what the contract has: the four of them, since
    # the app part (B).
    reads = json.loads((CONTRACT / "reads.json").read_text())
    assert reads_from([reads["this_app"]]).shows(sport)
    # An app of before the app part did not say them; one that says this one
    # alone reads it and not the other three.
    before = ",".join(k for k in reads["this_app"].split(",") if k not in WATER)
    assert not reads_from([before]).shows(sport)
    said = reads_from([f"{before},{sport}"])
    assert [one for one in WATER if said.shows(one)] == [sport]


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
    # An app that does not say it reads it sees nothing: not the app of
    # today, nor one that says another water sport.
    assert client.get("/me/activities", headers=me).json()["activities"] == []
    other = next(one for one in WATER if one != sport)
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
    # The same 5 km at 12 km/h: a run's best, none on the water.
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
    assert not any(sport in kept for kept in before.values() for sport in WATER)
    with migrated.connect() as conn:
        track_check = conn.execute(
            "SELECT pg_get_constraintdef(oid) AS check FROM pg_constraint"
            " WHERE conname = 'runs_track_check'"
        ).fetchone()
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    after = _checks(migrated)
    expected: dict[str, Any] = {
        **before,
        **{name: [*before[name], *WATER] for name in WIDENED},
    }
    assert after == expected
    # The track is always there: its check stays as it was.
    with migrated.connect() as conn:
        assert (
            conn.execute(
                "SELECT pg_get_constraintdef(oid) AS check FROM pg_constraint"
                " WHERE conname = 'runs_track_check'"
            ).fetchone()
            == track_check
        )
    # Every activity of a run is let in once all migrations up to this one
    # ran, but the ones of a later migration, yoga (TASK-531) and the field
    # sports (TASK-552), and every sport of an outing without a route in a
    # group run but the field sports.
    # And the e-bike (0120, TASK-605), and pilates (0137, TASK-676).
    later = {"yoga", *FIELD, "e_biking", "pilates"}
    assert set(get_args(RunActivity)) - later <= set(after["runs_activity_check"])
    assert set(OUTING_SPORTS) - later <= set(after["group_runs_activity_check"])
