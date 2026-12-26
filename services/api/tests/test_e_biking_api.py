"""The e-bike in the API (TASK-605 part A1, ADR-0471).

An `e_biking` request is 10-30 km and the engine draws it as a ride on the
bike zones, as a gravel ride. Its GPX says what it is; saved, it goes to
Strava as an "EBikeRide", stays out of the shape game as a ride, and has
personal bests of its own over a ride's distances (the user's choice 2).
The database takes it in the three tables that check the activity and in
the bests, keeping what was there before (migration 0120).

The apps of before (OTA 39-43, build 1.2.2) never say `e_biking` in
X-MuW-Reads: none of them is ever sent an e-bike ride (ADR-0328). This app
says it, as it shows one.

No network: the planner is a stand-in that says which network it was given.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from typing import Any, get_args

import pytest
from fastapi.testclient import TestClient
from route_engine.models import SUPPORTED_ACTIVITIES
from route_engine.network import BIKE_NETWORK_NAME
from route_engine.walking import API_ACTIVITIES, API_DISTANCE_LIMITS_M, engine_activity
from test_cycling import RESULT, TOWN, loading
from test_drawings import (
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)
from test_favorites import request as favorite_request
from test_game_rules import Runner
from test_gravel_mtb_api import _ride, four_networks
from test_sport_registry_api import APP_ACTIVITIES, in_the_contract

from shaperoute_api.activities import RunActivity
from shaperoute_api.activity_graphs import (
    ZONES_IN_MEMORY,
    ActivityGraphs,
    check_supported,
)
from shaperoute_api.app import create_app
from shaperoute_api.course_file import FIT_SPORTS, PARTNER_SPEEDS_MPS
from shaperoute_api.db import Database, migrations
from shaperoute_api.game_rules import NOT_RUNNING, evaluate
from shaperoute_api.group_shape_rules import same_sport
from shaperoute_api.personal_bests import SPORTS, Sport, bests, run_bests
from shaperoute_api.reads import (
    EVERYTHING,
    NEWER_ACTIVITIES,
    OLD_APP,
    READS_HEADER,
    reads_from,
)
from shaperoute_api.run_gpx import gpx_type
from shaperoute_api.schemas import ACTIVITY_DESCRIPTION, RouteRequestBody
from shaperoute_api.sport_words import sport_words
from shaperoute_api.sports import SPORTS_BY_ACTIVITY
from shaperoute_api.sports.cycling import BY_BIKE
from shaperoute_api.strava import SPORT_TYPES

REPO = Path(__file__).resolve().parents[3]
CONTRACT = REPO / "packages" / "shared-types" / "fixtures"
MIGRATION = "0120_e_biking.sql"
E_BIKE, GRAVEL = "e_biking", "gravel_biking"
HEART: dict[str, Any] = {
    "start": list(TOWN),
    "shape": "heart",
    "distance_m": 20_000,
}
THIS_APP = json.loads((CONTRACT / "reads.json").read_text("utf-8"))["this_app"]
# What the newest app of before says (OTA 43); the older ones say less.
BEFORE = ",".join(kind for kind in THIS_APP.split(",") if kind != "e_biking")
Headers = dict[str, str]


# --- the contract ----------------------------------------------------------------


def test_the_e_bike_is_an_activity_of_the_api_10_to_30_km() -> None:
    check_supported(E_BIKE)
    assert API_DISTANCE_LIMITS_M[E_BIKE] == (10_000, 30_000)
    assert E_BIKE in get_args(RunActivity)
    # The API's, drawn as a ride, the last after the gravel ride.
    assert E_BIKE not in SUPPORTED_ACTIVITIES
    assert API_ACTIVITIES[-1] == E_BIKE
    assert API_ACTIVITIES.index(E_BIKE) == API_ACTIVITIES.index(GRAVEL) + 1
    contract = json.loads((CONTRACT / "contract.json").read_text())
    assert contract["activities"] == list(APP_ACTIVITIES)
    assert contract["activities"][-1] == E_BIKE
    assert contract["distance_limits_m"][E_BIKE] == [10_000, 30_000]
    run_activities = json.loads((CONTRACT / "run-activities.json").read_text())
    assert run_activities["run_activities"] == in_the_contract(get_args(RunActivity))


def test_the_request_of_shared_types_is_one() -> None:
    request = json.loads((CONTRACT / "route-request-e_biking.json").read_text())
    body = RouteRequestBody.model_validate(request)
    assert body.activity == E_BIKE
    low, high = API_DISTANCE_LIMITS_M[E_BIKE]
    assert low <= body.distance_m <= high


def test_the_description_says_how_it_is_drawn() -> None:
    assert "e_biking is drawn as cycling, on the bike network" in ACTIVITY_DESCRIPTION


def test_an_e_bike_ride_is_drawn_as_a_ride() -> None:
    assert engine_activity(E_BIKE, 20_000) == "cycling"


# --- the sport --------------------------------------------------------------------


def test_the_sport_of_the_e_bike() -> None:
    sport = SPORTS_BY_ACTIVITY[E_BIKE]
    assert not sport.record_only and not sport.trackless
    # A ride's bests, kept apart from a ride's (the user's choice 2).
    assert sport.bests is BY_BIKE
    assert SPORT_TYPES[E_BIKE] == "EBikeRide"
    assert gpx_type(E_BIKE) == E_BIKE
    # It rides the bike zones, as a gravel ride does.
    assert sport.zones is None
    assert E_BIKE not in ZONES_IN_MEMORY


def test_its_name_is_e_bike_in_every_language() -> None:
    words = sport_words(E_BIKE)
    assert words is not None
    assert set(words.values()) == {"E-bike"}


def test_a_course_for_the_watch_is_a_ride() -> None:
    assert FIT_SPORTS[E_BIKE] == FIT_SPORTS["cycling"]
    # A partner a little faster than a ride's.
    assert PARTNER_SPEEDS_MPS["cycling"] < PARTNER_SPEEDS_MPS[E_BIKE]


def test_it_does_a_bike_s_pieces_of_a_group_shape() -> None:
    for other in ("cycling", GRAVEL, "mountain_biking"):
        assert same_sport(E_BIKE, other)
    assert not same_sport(E_BIKE, "running")


# --- where it is drawn ------------------------------------------------------------


def test_the_api_draws_it_on_the_bike_zones(tmp_path: Path) -> None:
    graphs = ActivityGraphs.from_cache(tmp_path)
    assert graphs.for_activity(E_BIKE) is graphs.for_activity("cycling")


def test_an_e_bike_ride_goes_on_the_bike_network() -> None:
    graphs, foot, bike, mtb = four_networks()
    seen: list[tuple[str, str]] = []
    app = TestClient(create_app(graphs, planner=loading(RESULT, seen)))
    response = app.post("/routes", json={**HEART, "activity": E_BIKE})
    assert response.status_code == 200, response.json()
    assert seen == [("cycling", BIKE_NETWORK_NAME)]
    assert len(bike.asked) == 1 and foot.asked == [] and mtb.asked == []


@pytest.mark.parametrize("distance", [5_000, 9_999, 30_001, 40_000])
def test_out_of_its_distances_it_is_refused(distance: int) -> None:
    graphs, _, _, _ = four_networks()
    app = TestClient(create_app(graphs, planner=loading(RESULT, [])))
    body = {**HEART, "activity": E_BIKE, "distance_m": distance}
    answer = app.post("/routes", json=body)
    assert answer.status_code == 422
    assert answer.json()["error"]["code"] == "invalid_request"
    assert f"for {E_BIKE}" in answer.json()["error"]["message"]


# --- the shape game and the bests -------------------------------------------------


def test_it_stays_out_of_the_shape_game_as_a_ride() -> None:
    fixes = Runner().run(8_000, 6.0).fixes
    game, ride = evaluate(fixes, [], E_BIKE), evaluate(fixes, [], "cycling")
    assert not game.counted and game.reason == NOT_RUNNING
    assert (game.counted, game.reason) == (ride.counted, ride.reason)


def test_it_has_a_ride_s_bests_of_its_own() -> None:
    sports: tuple[Sport, ...] = get_args(Sport)
    assert sports[-1] == E_BIKE
    assert list(SPORTS) == list(sports)
    track = _ride(21, 25.0)
    ride = bests(track, [], "cycling")
    assert set(ride) == {"10k", "20k"}
    assert bests(track, [], E_BIKE) == ride
    found = {(b.sport, b.distance) for b in run_bests(track, [])}
    assert {(E_BIKE, name) for name in ride} <= found


# --- what an app reads ------------------------------------------------------------


def test_an_app_of_before_never_reads_an_e_bike_ride() -> None:
    assert E_BIKE in NEWER_ACTIVITIES
    assert NEWER_ACTIVITIES.index(E_BIKE) == NEWER_ACTIVITIES.index(GRAVEL) + 1
    # Before the header, and every app since: OTA 39-43 and build 1.2.2 say
    # at most what this app says, without `e_biking`.
    assert BEFORE != THIS_APP
    for app in (OLD_APP, reads_from([BEFORE])):
        assert not app.shows(E_BIKE)
        assert f"'{E_BIKE}'" not in app.sql("r.activity", "r.track IS NOT NULL")
        assert f"'{E_BIKE}'" not in app.drawings_sql()
    assert reads_from([THIS_APP]).shows(E_BIKE)
    assert EVERYTHING.shows(E_BIKE)


def _reading(headers: Headers, kinds: str) -> Headers:
    return {**headers, READS_HEADER: kinds}


def test_an_e_bike_favorite_only_for_an_app_that_reads_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    body = favorite_request(activity=E_BIKE, distance_m=20_000, route_m=20_400)
    kept = client.put("/me/favorites/a7c3e1f05b9d2468", json=body, headers=me)
    assert kept.status_code in (200, 201), kept.text

    def listed(headers: Headers) -> list[str]:
        answer = client.get("/me/favorites", headers=headers)
        assert answer.status_code == 200, answer.text
        return [one["activity"] for one in answer.json()["favorites"]]

    # Before the header, then OTA 39-43 and build 1.2.2; then this app.
    assert listed(me) == []
    assert listed(_reading(me, BEFORE)) == []
    assert listed(_reading(me, THIS_APP)) == [E_BIKE]


# --- the migration ----------------------------------------------------------------

CHECKS = (
    "favorites_activity_check",
    "runs_activity_check",
    "group_runs_activity_check",
    "run_bests_sport_check",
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


def test_the_migration_adds_the_e_bike_to_the_four_tables_and_keeps_the_rest(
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
    assert not any(E_BIKE in kept for kept in before.values())
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    after = _checks(migrated)
    assert after == {name: [*kept, E_BIKE] for name, kept in before.items()}


def test_the_migrations_after_it_keep_it(database_url: str, tmp_path: Path) -> None:
    # 0121-0124 are applied after it, in whatever order the server meets them.
    migrated = Database(database_url)
    for path in migrations():
        shutil.copy(path, tmp_path / path.name)
    migrated.migrate(tmp_path)
    assert all(E_BIKE in kept for kept in _checks(migrated).values())
