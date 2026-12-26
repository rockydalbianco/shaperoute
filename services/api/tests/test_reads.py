"""What an app can show (TASK-387, ADR-0328): the header X-MuW-Reads read,
and the SQL it becomes, without a database."""

from __future__ import annotations

import json
import re
from dataclasses import replace
from pathlib import Path
from typing import Any, get_args

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from test_sport_registry_api import in_the_contract

from shaperoute_api.activities import RunActivity
from shaperoute_api.reads import (
    EVERYTHING,
    KINDS,
    NEWER_ACTIVITIES,
    OLD_APP,
    OLD_APP_ACTIVITIES,
    READS_HEADER,
    Reads,
    Shown,
    reads_from,
)

FIXTURE = (
    Path(__file__).resolve().parents[3]
    / "packages"
    / "shared-types"
    / "fixtures"
    / "reads.json"
)
TRACKED = "r.track IS NOT NULL"


def _fixture() -> dict[str, Any]:
    return dict(json.loads(FIXTURE.read_text(encoding="utf-8")))


def test_the_header_and_its_values_are_those_of_shared_types() -> None:
    # The same JSON is read by the app's src/api/reads.test.ts.
    fixture = _fixture()
    assert fixture["header"] == READS_HEADER
    assert list(OLD_APP_ACTIVITIES) == fixture["old_app_activities"]
    assert in_the_contract(KINDS) == fixture["kinds"]


def test_every_activity_a_run_says_is_read_by_someone() -> None:
    # A new activity of the API without its value here would reach no app.
    assert list(get_args(RunActivity)) == [*OLD_APP_ACTIVITIES, *NEWER_ACTIVITIES]


@pytest.mark.parametrize("lines", [[], [""], [" "], [","], ["climbing, curling"]])
def test_no_value_known_is_an_app_of_before(lines: list[str]) -> None:
    assert reads_from(lines) == OLD_APP
    assert OLD_APP == Reads(("running", "cycling", "paddling"), trackless=False)


def test_case_and_spaces_do_not_count() -> None:
    assert reads_from([" Walking ,SKIING,  xc_Skiing "]) == Reads(
        ("running", "cycling", "paddling", "walking", "skiing", "xc_skiing")
    )


def test_an_unknown_value_is_left_out_and_the_known_ones_kept() -> None:
    assert reads_from(["climbing,walking,curling"]) == Reads(
        ("running", "cycling", "paddling", "walking")
    )


def test_several_lines_of_the_header_add_up() -> None:
    assert reads_from(["walking", "swimming,trackless"]) == Reads(
        ("running", "cycling", "paddling", "swimming", "walking"), trackless=True
    )


def test_the_app_of_today_reads_everything() -> None:
    reads = reads_from([_fixture()["this_app"]])
    # A workout at the gym and its post without a line too (TASK-385 B0),
    # a swim in a pool since TASK-400 B, a post of photos only since
    # TASK-312 part C2, a gym plan posted since TASK-485 part B, and the
    # post of a night of sleep since TASK-467 part C, and the water sports
    # since TASK-533 part B, and a yoga session since TASK-531 part B2, and
    # the field sports since TASK-552 part B1, and a stretching routine
    # posted since TASK-466 part EB (the server went out first, in EA).
    # A member's recipe posted (TASK-564 part A) only from part C1 on: the
    # server goes out first, and the app says `recipes` when it shows one.
    # A match indoors (TASK-552 part B6a) since part B6b. A route under sail
    # (TASK-533 part G2b) only from part G3 on, as the recipes. A match
    # indoors of basketball, tennis or padel (TASK-552 part D1b) since
    # part K, which switches the court matches on and says `indoor_court`.
    # A pilates session (TASK-676 part A) only from part B on, with the
    # contract: the server goes out first here too.
    # A run, a walk or a ride indoors (TASK-672 part S2) only from part A2
    # on: the server goes out first, as for the recipes. A «Prevention»
    # routine posted (TASK-634 part C) since part D, which draws it and
    # says `prevention`.
    assert reads == replace(
        EVERYTHING,
        activities=tuple(in_the_contract(EVERYTHING.activities)),
        recipes=False,
        sail_routes=False,
        indoor_run=False,
    )
    assert not reads.indoor_run and reads_from(["indoor_run"]).indoor_run
    assert reads.prevention
    assert reads.indoor_court
    assert reads.indoor
    assert reads.routines
    assert not reads.recipes and reads_from(["recipes"]).recipes


def test_a_routine_posted_is_read_only_by_an_app_that_says_routines() -> None:
    # TASK-466 part E: an app that reads the posts of photos, the nights and
    # the plans does not get a routine posted as one of them.
    others = reads_from(["photos,sleep,plans"])
    assert "d.stretch_routine IS NULL" in others.drawings_sql()
    assert "d.stretch_routine IS NOT NULL" not in others.drawings_sql()
    assert "d.stretch_routine IS NOT NULL" in reads_from(["routines"]).drawings_sql()


def test_a_recipe_posted_is_read_only_by_an_app_that_says_recipes() -> None:
    # TASK-564 part A: a recipe has photos, and an app that reads the posts
    # of photos, the nights, the plans and the routines does not get it as
    # a post of photos only, nor as any other.
    others = reads_from(["photos,sleep,plans,routines"])
    assert "d.stretch_routine IS NULL AND d.recipe IS NULL" in others.drawings_sql()
    assert "d.recipe IS NOT NULL" not in others.drawings_sql()
    assert "d.recipe IS NOT NULL" not in OLD_APP.drawings_sql()
    assert "d.recipe IS NOT NULL" in reads_from(["recipes"]).drawings_sql()
    # Alone, it shows no post of photos only.
    assert "d.recipe IS NULL" not in reads_from(["recipes"]).drawings_sql()
    assert "d.recipe IS NOT NULL" in EVERYTHING.drawings_sql()


def test_a_prevention_routine_posted_is_read_only_by_an_app_that_says_so() -> None:
    # TASK-634 part C: an app that reads every other post without a run does
    # not get it as a post of photos only, nor as any other.
    others = reads_from(["photos,sleep,plans,routines,recipes"])
    assert "AND d.prevention IS NULL)" in others.drawings_sql()
    assert "d.prevention IS NOT NULL" not in others.drawings_sql()
    assert "d.prevention IS NOT NULL" not in OLD_APP.drawings_sql()
    said = reads_from(["prevention"])
    assert said.prevention and not reads_from(["recipes"]).prevention
    assert "d.prevention IS NOT NULL" in said.drawings_sql()
    # Alone, it shows no post of photos only.
    assert "d.prevention IS NULL" not in said.drawings_sql()
    assert "d.prevention IS NOT NULL" in EVERYTHING.drawings_sql()


def test_shows_asks_the_activity_and_the_track() -> None:
    walks = reads_from(["walking"])
    assert walks.shows("walking")
    assert walks.shows("running")
    assert not walks.shows("skiing")
    assert not walks.shows("walking", tracked=False)
    assert not walks.shows(None)
    # A walk without a track is indoors (TASK-672 part S2): `trackless`
    # alone does not show it, as a swim in a pool needs `pool`.
    assert not reads_from(["walking,trackless"]).shows("walking", tracked=False)
    indoors = reads_from(["walking,trackless,indoor_run"])
    assert indoors.shows("walking", tracked=False)
    assert indoors.shows("running", tracked=False)
    assert reads_from(["gym,trackless"]).shows("gym", tracked=False)
    assert not OLD_APP.shows("swimming")


def test_the_sql_of_an_app_of_before() -> None:
    assert OLD_APP.sql("r.activity", TRACKED) == (
        "(r.activity IN ('running', 'cycling', 'paddling') AND r.track IS NOT NULL)"
    )
    assert OLD_APP.sql("g.activity") == (
        "(g.activity IN ('running', 'cycling', 'paddling'))"
    )


def test_the_sql_of_an_app_that_reads_what_has_no_track() -> None:
    # A run, a walk or a ride without a track is indoors (TASK-672 part
    # S2): it needs `indoor_run` too, or the app would show an empty line.
    assert reads_from(["walking,trackless"]).sql("r.activity", TRACKED) == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'walking')"
        " AND (r.activity NOT IN ('running', 'walking', 'cycling')"
        " OR r.track IS NOT NULL))"
    )
    assert reads_from(["walking,trackless,indoor_run"]).sql("r.activity", TRACKED) == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'walking'))"
    )


def test_a_swim_in_a_pool_needs_pool_too() -> None:
    # A swim without a track is in a pool (TASK-400, ADR-0334): an app that
    # reads `trackless` but not `pool` would show it without its lengths.
    gym_app = reads_from(["swimming,gym,trackless"])
    assert gym_app.sql("r.activity", TRACKED) == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'swimming', 'gym')"
        " AND (r.activity NOT IN ('swimming', 'running', 'cycling')"
        " OR r.track IS NOT NULL))"
    )
    assert gym_app.shows("swimming")
    assert gym_app.shows("gym", tracked=False)
    assert not gym_app.shows("swimming", tracked=False)
    pool_app = reads_from(["swimming,trackless,pool,indoor_run"])
    assert pool_app.pool
    assert pool_app.shows("swimming", tracked=False)
    assert pool_app.sql("r.activity", TRACKED) == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'swimming'))"
    )
    # `pool` without `trackless` or `swimming` shows no swim in a pool.
    assert not reads_from(["swimming,pool"]).shows("swimming", tracked=False)
    assert not reads_from(["trackless,pool"]).shows("swimming", tracked=False)


def test_the_sql_holds_only_the_fixed_names() -> None:
    reads = reads_from(["walking'); DROP TABLE users; --", "skiing"])
    assert reads == Reads(("running", "cycling", "paddling", "skiing"))
    listed = re.fullmatch(r"\(r\.activity IN \((.*)\)\)", reads.sql("r.activity"))
    assert listed is not None
    assert [name.strip("'") for name in listed.group(1).split(", ")] == list(
        reads.activities
    )
    for name in (*OLD_APP_ACTIVITIES, *KINDS):
        assert re.fullmatch(r"[a-z_]+", name)


def _echo() -> TestClient:
    app = FastAPI()

    @app.get("/reads")
    def reads(shown: Shown) -> dict[str, Any]:
        return {"activities": list(shown.activities), "trackless": shown.trackless}

    return TestClient(app)


def test_the_header_s_name_is_read_without_case() -> None:
    echo = _echo()
    assert echo.get("/reads").json() == {
        "activities": ["running", "cycling", "paddling"],
        "trackless": False,
    }
    for name in (READS_HEADER, "x-muw-reads", "X-MUW-READS"):
        answer = echo.get("/reads", headers={name: "Swimming, trackless"})
        assert answer.json() == {
            "activities": ["running", "cycling", "paddling", "swimming"],
            "trackless": True,
        }
