"""The plans of the gym (TASK-411 C, ADR-0341 point 3), in a real
PostgreSQL: kept with the phone's key, listed in their order, the latest
change wins, dropped; at most twenty; only the owner's; the workout that
followed one says so, and the calendar writes its name and the days
skipped. A plan made with the guide keeps its weeks (`program`, 0066): the
days planned follow its cycle and the weeks written by hand."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    other,
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_gym import kept

from shaperoute_api.gym_plans import (
    MAX_PLANS,
    GymPlanAdaptBody,
    GymPlanItemBody,
    GymPlanOutingBody,
    GymPlanPostedBody,
    GymPlanRequestBody,
    GymPlanRunBody,
    GymPlanRunnerBody,
    GymPlansBody,
    GymPlanSessionBody,
    GymPlanTargetBody,
    GymProgramBody,
    GymProgramPostedBody,
    days_mask,
    mask_days,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
Headers = dict[str, str]
EXAMPLE = json.loads((FIXTURES / "gym-plans.json").read_text(encoding="utf-8"))
PUSH = EXAMPLE["plans"][0]
LEGS = EXAMPLE["plans"][1]
MUSCLE = EXAMPLE["plans"][2]
LIFT_AND_RUN = EXAMPLE["plans"][3]
BIKE = EXAMPLE["plans"][4]
MOUNTAIN = EXAMPLE["plans"][5]
SHAPES = EXAMPLE["plans"][6]
GROUPS = EXAMPLE["plans"][7]


def request(plan: dict[str, Any], **changes: Any) -> dict[str, Any]:
    body = {field: value for field, value in plan.items() if field != "key"}
    return {**body, **changes}


def put(app: TestClient, headers: Headers, key: str, body: dict[str, Any]) -> Any:
    return app.put(f"/me/gym-plans/{key}", json=body, headers=headers)


def listed(app: TestClient, headers: Headers) -> list[dict[str, Any]]:
    answer = app.get("/me/gym-plans", headers=headers)
    assert answer.status_code == 200, answer.text
    return [comparable(plan) for plan in answer.json()["plans"]]


def comparable(plan: dict[str, Any]) -> dict[str, Any]:
    """The plan with its moment as an instant, whatever offset it is
    written with."""
    when = datetime.fromisoformat(plan["updated_at"].replace("Z", "+00:00"))
    return {**plan, "updated_at": when}


# --- The contract, without a database ---


def test_the_example_is_the_contract() -> None:
    body = GymPlansBody.model_validate(EXAMPLE)
    assert [plan.key for plan in body.plans] == [
        PUSH["key"],
        LEGS["key"],
        MUSCLE["key"],
        LIFT_AND_RUN["key"],
        BIKE["key"],
        MOUNTAIN["key"],
        SHAPES["key"],
        GROUPS["key"],
    ]


def test_the_days_are_seven_bits() -> None:
    assert days_mask([1, 4]) == 0b1001
    assert mask_days(0b1001) == [1, 4]
    assert mask_days(days_mask([7, 1, 3])) == [1, 3, 7]


@pytest.mark.parametrize(
    "item",
    [
        # Of the catalog and named, or neither.
        {"exercise": "plank", "name": "Plank", "kind": "timed", "sets": 1},
        {"kind": "timed", "sets": 1},
        # A field another kind has.
        {"exercise": "plank", "kind": "timed", "sets": 1, "reps": 10},
        # Not the kind of its exercise; not in the catalog.
        {"exercise": "plank", "kind": "load", "sets": 1},
        {"exercise": "sled_push", "kind": "load", "sets": 1},
        # Sets from 1 to 20.
        {"exercise": "plank", "kind": "timed", "sets": 0},
        {"exercise": "plank", "kind": "timed", "sets": 21},
    ],
)
def test_an_item_has_the_fields_of_its_kind(item: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        GymPlanItemBody.model_validate(item)


def test_a_plan_s_days_are_of_the_week_once() -> None:
    for days in ([0], [8], [1, 1]):
        with pytest.raises(ValueError):
            GymPlanRequestBody.model_validate(request(PUSH, days=days))
    with pytest.raises(ValueError):
        GymPlanRequestBody.model_validate(request(PUSH, name=""))


def program(**changes: Any) -> dict[str, Any]:
    return {**MUSCLE["program"], **changes}


@pytest.mark.parametrize(
    "changes",
    [
        # One workout a day, at least one, days of the week.
        {"sessions": [MUSCLE["program"]["sessions"][0]] * 2},
        {"sessions": []},
        {"sessions": [{"day": 8, "name": "A", "items": []}]},
        # A week written by hand is one of the cycle, from the second, once.
        {"weeks": 3},
        {"custom": [{"week": 1, "sessions": []}]},
        {"custom": [{"week": 2, "sessions": []}] * 2},
        # From 1 to 12 weeks (24 with a target); a mode and a goal it knows;
        # a step of 0–20 kg.
        {"weeks": 0},
        {"weeks": 13},
        {"mode": "random"},
        {"goal": "speed"},
        {"step_kg": 25},
    ],
)
def test_a_program_s_weeks_are_of_its_cycle(changes: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        GymProgramBody.model_validate(program(**changes))


def test_a_program_has_at_most_300_exercises() -> None:
    item = {"exercise": "plank", "kind": "timed", "sets": 1}
    full = [{"day": day, "name": "A", "items": [item] * 30} for day in range(1, 8)]
    weeks = [{"week": week, "sessions": full} for week in (2, 3)]
    with pytest.raises(ValueError):
        GymProgramBody.model_validate(program(sessions=full, custom=weeks))


def test_the_workout_of_a_day_follows_the_cycle() -> None:
    body = GymProgramBody.model_validate(MUSCLE["program"])

    def names(day: date) -> list[str]:
        return [
            item.exercise or "" for one in body.sessions_on(day) for item in one.items
        ]

    # It starts on Monday 2 November 2026: nothing before.
    assert names(date(2026, 11, 1)) == []
    assert names(date(2026, 11, 2)) == ["bench_press", "lateral_raise"]
    assert names(date(2026, 11, 4)) == ["lat_pulldown", "pull_up"]
    assert names(date(2026, 11, 3)) == []
    # The fourth week is written by hand: Monday only.
    assert names(date(2026, 11, 23)) == ["push_up"]
    assert names(date(2026, 11, 25)) == []
    # Then the cycle starts again.
    assert names(date(2026, 11, 30)) == ["bench_press", "lateral_raise"]
    assert body.days() == [1, 3, 5]


def test_a_program_started_midweek_counts_from_its_monday() -> None:
    body = GymProgramBody.model_validate(program(starts_on="2026-11-18"))
    # Wednesday the 18th is in week 1; Monday the 16th is before it.
    assert body.sessions_on(date(2026, 11, 16)) == []
    assert body.sessions_on(date(2026, 11, 18))[0].name == "Back, biceps"
    # Monday the 7th of December is week 4, the one written by hand.
    assert body.sessions_on(date(2026, 12, 7))[0].items[0].exercise == "push_up"


@pytest.mark.parametrize(
    "run",
    [
        # An easy or long run: a distance or a time, not both, no reps.
        {"kind": "easy"},
        {"kind": "easy", "distance_m": 5000, "duration_s": 1800},
        {"kind": "long", "distance_m": 12000, "reps": 2},
        # Intervals: reps, each in metres or seconds.
        {"kind": "intervals", "reps": 6},
        {"kind": "intervals", "reps": 6, "rep_m": 400, "rep_s": 90},
        {"kind": "intervals", "reps": 6, "rep_m": 400, "distance_m": 5000},
        # A kind it knows, values in their range.
        {"kind": "tempo", "distance_m": 5000},
        {"kind": "easy", "distance_m": 50},
    ],
)
def test_a_run_day_has_the_fields_of_its_kind(run: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        GymPlanRunBody.model_validate(run)


def test_a_run_day_has_no_exercises() -> None:
    item = {"exercise": "plank", "kind": "timed", "sets": 1}
    run = {"kind": "easy", "distance_m": 5000}
    with pytest.raises(ValueError):
        GymPlanSessionBody.model_validate(
            {"day": 2, "name": "Run", "items": [item], "run": run}
        )
    body = GymProgramBody.model_validate(LIFT_AND_RUN["program"])
    tuesday = body.sessions_on(date(2026, 11, 3))
    assert tuesday[0].run is not None and tuesday[0].run.distance_m == 5000
    assert body.days() == [1, 2, 4, 6]


# --- In the database ---


def test_kept_with_its_key_listed_in_order_and_dropped(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    assert listed(client, me) == []
    legs = put(client, me, LEGS["key"], request(LEGS))
    assert legs.status_code == 201, legs.text
    # The values not aimed at are left out, not null.
    assert comparable(legs.json()) == comparable(LEGS)
    assert put(client, me, PUSH["key"], request(PUSH)).status_code == 201
    # Sent twice it is kept once.
    assert put(client, me, PUSH["key"], request(PUSH)).status_code == 200
    assert listed(client, me) == [comparable(PUSH), comparable(LEGS)]

    # A newer change replaces it; an older one does not.
    newer = request(PUSH, name="Push A", updated_at="2026-11-08T10:00:00Z")
    assert put(client, me, PUSH["key"], newer).json()["name"] == "Push A"
    older = request(PUSH, name="Push old", updated_at="2026-11-08T08:00:00Z")
    assert put(client, me, PUSH["key"], older).json()["name"] == "Push A"

    assert client.delete(f"/me/gym-plans/{PUSH['key']}", headers=me).status_code == 204
    # Dropping one that is not there is no error: a phone may ask again.
    assert client.delete(f"/me/gym-plans/{PUSH['key']}", headers=me).status_code == 204
    assert [plan["key"] for plan in listed(client, me)] == [LEGS["key"]]


def test_at_most_twenty_plans(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client)
    for n in range(MAX_PLANS):
        assert put(client, me, f"plan{n:012d}", request(LEGS)).status_code == 201
    full = put(client, me, "plan999999999999", request(LEGS))
    assert full.status_code == 422
    # One already kept still changes.
    assert put(client, me, "plan000000000000", request(LEGS)).status_code == 200


def test_only_the_owner_s(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client)
    someone = other(client)
    put(client, me, PUSH["key"], request(PUSH))
    assert listed(client, someone) == []
    # The same key is another plan for another account.
    assert put(client, someone, PUSH["key"], request(LEGS)).status_code == 201
    assert listed(client, me)[0]["name"] == "Push"
    assert client.get("/me/gym-plans").status_code == 401


def test_a_workout_keeps_its_plan_and_the_calendar_its_days(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    # Monday 2 November 2026: the plans are made.
    wall.t = datetime(2026, 11, 2, 8, tzinfo=UTC)
    put(client, me, PUSH["key"], request(PUSH))  # Monday and Thursday
    put(client, me, LEGS["key"], request(LEGS))  # Wednesday

    def workout(started: datetime, plan: str | None) -> str:
        key = f"wk{int(started.timestamp()):014d}"
        changes: dict[str, Any] = {
            "started_at": started.isoformat(),
            "ended_at": (started + timedelta(hours=1)).isoformat(),
            "pauses": [],
            "sets": [],
        }
        if plan is not None:
            changes["plan"] = plan
        kept(client, me, key, **changes)
        return key

    wall.t = datetime(2026, 11, 12, 12, tzinfo=UTC)
    # Monday the 2nd, Push done; Wednesday the 4th, a free workout: Legs
    # skipped; Thursday the 5th nothing: Push skipped; Monday the 9th, Push.
    pushed = workout(datetime(2026, 11, 2, 17, tzinfo=UTC), PUSH["key"])
    free = workout(datetime(2026, 11, 4, 17, tzinfo=UTC), None)
    workout(datetime(2026, 11, 9, 17, tzinfo=UTC), PUSH["key"])

    saved = client.get(f"/me/gym-sessions/{pushed}", headers=me).json()
    assert saved["plan"] == PUSH["key"]
    assert "plan" not in client.get(f"/me/gym-sessions/{free}", headers=me).json()

    answer = client.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-11"},
        headers=me,
    ).json()
    plans = {
        workout["id"]: workout["plan"]
        for day in answer["days"]
        for workout in day["workouts"]
    }
    assert plans[pushed] == "Push"
    assert plans[free] is None
    # Today is Thursday the 12th: its Push is not skipped yet.
    assert answer["skipped"] == [
        {"day": 4, "plan": "Legs"},
        {"day": 5, "plan": "Push"},
        {"day": 11, "plan": "Legs"},
    ]

    # A plan dropped: its workouts stay, without its name, and its days go.
    client.delete(f"/me/gym-plans/{PUSH['key']}", headers=me)
    answer = client.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-11"},
        headers=me,
    ).json()
    assert {w["plan"] for d in answer["days"] for w in d["workouts"]} == {None}
    assert answer["skipped"] == [
        {"day": 4, "plan": "Legs"},
        {"day": 11, "plan": "Legs"},
    ]


def test_a_program_is_kept_and_an_older_app_leaves_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    # The days are the program's, whatever the phone sends.
    made = put(client, me, MUSCLE["key"], request(MUSCLE, days=[]))
    assert made.status_code == 201, made.text
    assert comparable(made.json()) == comparable(MUSCLE)

    # An app older than the guide sends no program: it stays.
    older_app = {
        field: value
        for field, value in request(MUSCLE, name="Muscle").items()
        if field != "program"
    }
    older_app["updated_at"] = "2026-11-10T10:00:00Z"
    kept_plan = put(client, me, MUSCLE["key"], older_app).json()
    assert kept_plan["name"] == "Muscle"
    assert kept_plan["program"] == MUSCLE["program"]

    # Null makes it a plan of one workout again.
    plain = request(MUSCLE, program=None, days=[2], updated_at="2026-11-10T11:00:00Z")
    answer = put(client, me, MUSCLE["key"], plain).json()
    assert "program" not in answer
    assert answer["days"] == [2]


def test_the_calendar_skips_the_days_of_the_cycle(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    wall.t = datetime(2026, 11, 2, 8, tzinfo=UTC)
    put(client, me, MUSCLE["key"], request(MUSCLE))
    wall.t = datetime(2026, 11, 26, 12, tzinfo=UTC)
    kept(
        client,
        me,
        "wk00000000000001",
        started_at="2026-11-02T17:00:00+00:00",
        ended_at="2026-11-02T18:00:00+00:00",
        pauses=[],
        sets=[],
        plan=MUSCLE["key"],
    )
    answer = client.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-11"},
        headers=me,
    ).json()
    # Monday, Wednesday and Friday of three weeks, but the fourth (from
    # Monday the 23rd) has Monday only; Thursday the 26th is today.
    assert [one["day"] for one in answer["skipped"]] == [
        4,
        6,
        9,
        11,
        13,
        16,
        18,
        20,
        23,
    ]
    assert {one["plan"] for one in answer["skipped"]} == {"Muscle · 3 days"}


def test_a_run_day_is_done_by_a_run(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    # Monday 21 September 2026, the day of the example run.
    wall.t = datetime(2026, 9, 21, 8, tzinfo=UTC)
    program = {**LIFT_AND_RUN["program"], "starts_on": "2026-09-21"}
    made = put(client, me, LIFT_AND_RUN["key"], request(LIFT_AND_RUN, program=program))
    assert made.status_code == 201, made.text
    assert comparable(made.json()) == comparable({**LIFT_AND_RUN, "program": program})
    # A run on Tuesday the 22nd (the example, a day on): its run day is done.
    wall.t = datetime(2026, 9, 27, 12, tzinfo=UTC)
    saved(client, me, days_later=1)
    answer = client.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-09"},
        headers=me,
    ).json()
    # Monday the 21st (the gym), Thursday the 24th (intervals) and Saturday
    # the 26th (long run) without; Tuesday the 22nd run.
    assert [one["day"] for one in answer["skipped"]] == [21, 24, 26]


@pytest.mark.parametrize(
    "runner",
    [
        # A pace of 3:00 to 15:00 a kilometre.
        {"pace_10k_s": 170, "long_m": 12000},
        {"pace_10k_s": 901, "long_m": 12000},
        # The long run: a distance or a time, not both, not neither.
        {"pace_10k_s": 330},
        {"pace_10k_s": 330, "long_m": 12000, "long_s": 4500},
        {"pace_10k_s": 330, "long_m": 500},
    ],
)
def test_a_runner_has_a_pace_and_a_long_run(runner: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        GymPlanRunnerBody.model_validate(runner)


def test_a_program_keeps_its_runner(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    runner = {"pace_10k_s": 330, "long_m": 12000}
    program = {**LIFT_AND_RUN["program"], "runner": runner}
    made = put(client, me, LIFT_AND_RUN["key"], request(LIFT_AND_RUN, program=program))
    assert made.status_code == 201, made.text
    assert made.json()["program"]["runner"] == runner
    # Without it, as before: absent, not null.
    plain = put(client, me, MUSCLE["key"], request(MUSCLE)).json()
    assert "runner" not in plain["program"]


# --- The plan that adapts (TASK-488, ADR-0396) ---


@pytest.mark.parametrize(
    "adapt",
    [
        # A day of the week, steps within 24, «hard» up to 2 in a row.
        {"days": [{"day": 8, "steps": 1, "last": "easy"}]},
        {"days": [{"day": 1, "steps": 25, "last": "easy"}]},
        {"days": [{"day": 1, "steps": 0, "hard": 3, "last": "hard"}]},
        {"days": [{"day": 1, "steps": 0, "last": "great"}]},
        # A day once; nothing else.
        {"days": [{"day": 1, "steps": 1, "last": "easy"}] * 2},
        {"off": True, "days": [], "on": True},
    ],
)
def test_an_adapted_day_is_a_day_with_its_steps(adapt: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        GymPlanAdaptBody.model_validate(adapt)


def test_a_program_keeps_how_it_adapted(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    days = sorted({one["day"] for one in LIFT_AND_RUN["program"]["sessions"]})
    adapt = {
        "off": False,
        "days": [
            {"day": days[0], "steps": 1, "hard": 0, "last": "easy"},
            {"day": days[1], "steps": -1, "hard": 1, "last": "hard"},
        ],
    }
    program = {**LIFT_AND_RUN["program"], "adapt": adapt}
    made = put(client, me, LIFT_AND_RUN["key"], request(LIFT_AND_RUN, program=program))
    assert made.status_code == 201, made.text
    assert made.json()["program"]["adapt"] == adapt
    # Turned off, the answers stay for when it is turned on again.
    off = {**adapt, "off": True}
    again = put(
        client,
        me,
        LIFT_AND_RUN["key"],
        request(LIFT_AND_RUN, program={**program, "adapt": off}),
    )
    assert again.json()["program"]["adapt"] == off
    # Without it, as before: absent, not null.
    plain = put(client, me, MUSCLE["key"], request(MUSCLE)).json()
    assert "adapt" not in plain["program"]


def test_a_day_taken_out_loses_its_answers(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    sessions = LIFT_AND_RUN["program"]["sessions"]
    kept = sessions[0]["day"]
    # A day it has no workout on: an app that copied `adapt` after
    # taking a day out is not refused, the day's answers go.
    gone = next(
        day for day in range(1, 8) if day not in {one["day"] for one in sessions}
    )
    adapt = {
        "days": [
            {"day": kept, "steps": 2, "last": "easy"},
            {"day": gone, "steps": 1, "last": "easy"},
        ]
    }
    program = {**LIFT_AND_RUN["program"], "adapt": adapt}
    made = put(client, me, LIFT_AND_RUN["key"], request(LIFT_AND_RUN, program=program))
    assert made.status_code == 201, made.text
    assert made.json()["program"]["adapt"] == {
        "off": False,
        "days": [{"day": kept, "steps": 2, "hard": 0, "last": "easy"}],
    }


# --- Days out and targets (TASK-461 B and C, ADR-0371) ---


@pytest.mark.parametrize(
    "outing",
    [
        # A sport it knows; a run stays a `run`.
        {"sport": "run", "kind": "easy", "distance_m": 5000},
        # A distance or a time, not both, not neither; no reps but intervals.
        {"sport": "bike", "kind": "long"},
        {"sport": "bike", "kind": "long", "distance_m": 30000, "duration_s": 3600},
        {"sport": "bike", "kind": "easy", "distance_m": 20000, "reps": 2},
        # Intervals: reps, each in metres or seconds, nothing else.
        {"sport": "bike", "kind": "intervals", "reps": 5},
        {
            "sport": "bike",
            "kind": "intervals",
            "reps": 5,
            "rep_s": 180,
            "distance_m": 9,
        },
        # Brisk and climb are on foot; a climb is a hike's, with its metres.
        {"sport": "bike", "kind": "brisk", "duration_s": 2700},
        {"sport": "walk", "kind": "climb", "climb_m": 300},
        {"sport": "hike", "kind": "climb"},
        {"sport": "bike", "kind": "long", "distance_m": 30000, "climb_m": 400},
        # A swim says its water; nothing else does.
        {"sport": "swim", "kind": "easy", "distance_m": 1000},
        {"sport": "paddle", "kind": "easy", "distance_m": 5000, "pool": False},
        # Within each sport's longest day.
        {"sport": "swim", "kind": "long", "distance_m": 12000, "pool": False},
        {"sport": "bike", "kind": "long", "distance_m": 400000},
    ],
)
def test_a_day_out_has_the_fields_of_its_sport_and_kind(
    outing: dict[str, Any],
) -> None:
    with pytest.raises(ValueError):
        GymPlanOutingBody.model_validate(outing)


@pytest.mark.parametrize(
    "target",
    [
        {"sport": "bike"},
        {"sport": "bike", "distance_m": 60000, "climb_m": 800},
        {"sport": "bike", "climb_m": 800},
        {"sport": "run", "distance_m": 400},
    ],
)
def test_a_target_is_a_distance_or_a_hike_s_climb(target: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        GymPlanTargetBody.model_validate(target)


def test_a_day_out_has_no_exercises_and_no_run() -> None:
    item = {"exercise": "plank", "kind": "timed", "sets": 1}
    outing = {"sport": "walk", "kind": "easy", "duration_s": 1800}
    for extra in ({"items": [item]}, {"run": {"kind": "easy", "distance_m": 5000}}):
        with pytest.raises(ValueError):
            GymPlanSessionBody.model_validate(
                {
                    "day": 2,
                    "name": "Walk · 30 min",
                    "items": [],
                    "outing": outing,
                    **extra,
                }
            )
    body = GymProgramBody.model_validate(MOUNTAIN["program"])
    saturday = body.sessions_on(date(2026, 11, 7))[0]
    assert saturday.outing is not None and saturday.outing.climb_m == 450
    assert body.target is not None and body.target.climb_m == 1000
    # Up to 24 weeks toward its day.
    GymProgramBody.model_validate({**BIKE["program"], "weeks": 24})
    with pytest.raises(ValueError):
        GymProgramBody.model_validate({**BIKE["program"], "weeks": 25})
    # Without its target it is a cycle again: at most 12.
    cycle = {key: value for key, value in BIKE["program"].items() if key != "target"}
    with pytest.raises(ValueError):
        GymProgramBody.model_validate({**cycle, "weeks": 13})


def test_a_plan_with_days_out_is_kept_as_sent(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    for plan in (BIKE, MOUNTAIN):
        made = put(client, me, plan["key"], request(plan))
        assert made.status_code == 201, made.text
        assert comparable(made.json()) == comparable(plan)
    assert listed(client, me) == [comparable(BIKE), comparable(MOUNTAIN)]


def test_a_day_out_is_done_by_its_sport(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    # Monday 21 September 2026, the day of the example run.
    wall.t = datetime(2026, 9, 21, 8, tzinfo=UTC)
    program = {**BIKE["program"], "starts_on": "2026-09-21"}
    made = put(client, me, BIKE["key"], request(BIKE, program=program))
    assert made.status_code == 201, made.text
    # A ride on Wednesday the 23rd: the bike intervals are done. A run on
    # Friday the 25th is no swim.
    wall.t = datetime(2026, 9, 28, 12, tzinfo=UTC)
    saved(client, me, days_later=2, activity="cycling")
    saved(client, me, key="7c2e91a4b05d3f69", days_later=4)
    answer = client.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-09"},
        headers=me,
    ).json()
    # Monday the 21st (the gym), Friday the 25th (the pool) and Sunday the
    # 27th (the long ride) without.
    assert [one["day"] for one in answer["skipped"]] == [21, 25, 27]


# --- A shape every run (TASK-600, ADR-0466) ---


def shaped(**target: Any) -> dict[str, Any]:
    """The example plan with shapes, toward another target."""
    return {**SHAPES["program"], "target": {"sport": "run", **target}}


@pytest.mark.parametrize("metres", [5_000, 10_000, 21_097])
def test_a_plan_toward_5_10_or_21_km_keeps_its_shapes(metres: int) -> None:
    body = GymProgramBody.model_validate(shaped(distance_m=metres))
    assert body.shapes == "v1"


@pytest.mark.parametrize(
    "target",
    [
        # The marathon, another distance, another sport, no target at all.
        {"sport": "run", "distance_m": 42_195},
        {"sport": "run", "distance_m": 15_000},
        {"sport": "bike", "distance_m": 10_000},
        None,
    ],
)
def test_a_plan_toward_another_target_goes_on_without_shapes(
    target: dict[str, Any] | None,
) -> None:
    program = {**SHAPES["program"], "target": target}
    body = GymProgramBody.model_validate(program)
    assert body.shapes is None
    assert body.sessions == GymProgramBody.model_validate(SHAPES["program"]).sessions


def test_a_table_of_shapes_is_one_the_api_knows() -> None:
    with pytest.raises(ValueError):
        GymProgramBody.model_validate({**SHAPES["program"], "shapes": "v2"})


def test_a_plan_without_shapes_says_nothing_of_them() -> None:
    body = GymProgramBody.model_validate(BIKE["program"])
    assert body.shapes is None
    assert "shapes" not in body.model_dump(mode="json", exclude_none=True)


def test_a_posted_plan_keeps_its_shapes() -> None:
    posted = {
        key: value
        for key, value in SHAPES["program"].items()
        if key not in ("starts_on", "runner")
    }
    body = GymProgramPostedBody.model_validate(posted)
    assert body.shapes == "v1"


def test_a_plan_with_shapes_is_kept_as_sent(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    made = put(client, me, SHAPES["key"], request(SHAPES))
    assert made.status_code == 201, made.text
    assert comparable(made.json()) == comparable(SHAPES)
    assert listed(client, me) == [comparable(SHAPES)]
    # An app older than the shapes sends the program without them: the
    # plan goes on with its distances, without shapes.
    older = {key: value for key, value in SHAPES["program"].items() if key != "shapes"}
    later = request(SHAPES, program=older, updated_at="2026-12-09T10:00:00Z")
    again = put(client, me, SHAPES["key"], later)
    assert again.status_code == 200, again.text
    (kept_plan,) = listed(client, me)
    assert "shapes" not in kept_plan["program"]
    assert kept_plan["program"]["sessions"] == SHAPES["program"]["sessions"]


# --- Supersets and circuits (TASK-613, ADR-0483) ---

SUPERSET = {"n": 1, "kind": "superset", "rest_s": 90}
CIRCUIT = {"n": 2, "kind": "circuit", "change_s": 15, "rest_s": 120}


def item(exercise: str, sets: int = 3, **group: Any) -> dict[str, Any]:
    """An item of the catalog's kind with nothing aimed at, in `group` if
    given."""
    kinds = {
        "bench_press": "load",
        "barbell_row": "load",
        "overhead_press": "load",
        "lateral_raise": "load",
        "burpee": "bodyweight",
        "push_up": "bodyweight",
        "pull_up": "bodyweight",
        "plank": "timed",
        "mountain_climber": "timed",
        "wall_sit": "timed",
        "side_plank": "timed",
        "crunch": "bodyweight",
        "dips": "bodyweight",
    }
    one: dict[str, Any] = {"exercise": exercise, "kind": kinds[exercise], "sets": sets}
    return {**one, "group": group} if group else one


EIGHT = [
    "burpee",
    "push_up",
    "pull_up",
    "plank",
    "mountain_climber",
    "wall_sit",
    "side_plank",
    "crunch",
]


def test_the_example_has_a_superset_and_a_circuit() -> None:
    body = GymPlanRequestBody.model_validate(request(GROUPS))
    kinds = [one.group.kind if one.group else None for one in body.items]
    assert kinds == [
        "superset",
        "superset",
        None,
        "circuit",
        "circuit",
        "circuit",
        "circuit",
    ]


@pytest.mark.parametrize(
    "items",
    [
        # A superset of 2 or 3, a circuit of 3 to 10.
        [item("bench_press", **SUPERSET), item("barbell_row", **SUPERSET)],
        [
            item("bench_press", **SUPERSET),
            item("barbell_row", **SUPERSET),
            item("dips", **SUPERSET),
        ],
        [item(key, 2, **CIRCUIT) for key in ["burpee", "push_up", "plank"]],
        [item(key, 2, **CIRCUIT) for key in [*EIGHT, "dips", "lateral_raise"]],
        # Two groups side by side, an exercise on its own between others.
        [
            item("overhead_press"),
            item("bench_press", **SUPERSET),
            item("barbell_row", **SUPERSET),
            item("burpee", 2, **CIRCUIT),
            item("push_up", 2, **CIRCUIT),
            item("plank", 2, **CIRCUIT),
            item("dips"),
        ],
        # A circuit without a change or a rest: the last chosen.
        [item(key, 2, n=1, kind="circuit") for key in ["burpee", "push_up", "plank"]],
        # A change of 0: straight on.
        [
            item(key, 2, n=1, kind="circuit", change_s=0)
            for key in ["burpee", "push_up", "plank"]
        ],
    ],
)
def test_a_group_is_consecutive_of_its_size_and_rounds(
    items: list[dict[str, Any]],
) -> None:
    body = GymPlanRequestBody.model_validate(request(PUSH, items=items))
    assert [one.model_dump(exclude_none=True) for one in body.items] == items


@pytest.mark.parametrize(
    "items",
    [
        # A group of one; a superset of 4; a circuit of 2 or 11.
        [item("bench_press", **SUPERSET), item("dips")],
        [
            item(key, **SUPERSET)
            for key in ["bench_press", "barbell_row", "dips", "crunch"]
        ],
        [item(key, 2, **CIRCUIT) for key in ["burpee", "push_up"]],
        [
            item(key, 2, **CIRCUIT)
            for key in [*EIGHT, "dips", "lateral_raise", "bench_press"]
        ],
        # Not consecutive.
        [
            item("bench_press", **SUPERSET),
            item("dips"),
            item("barbell_row", **SUPERSET),
        ],
        # Not the same rounds.
        [item("bench_press", 3, **SUPERSET), item("barbell_row", 4, **SUPERSET)],
        # Not the same group: kind, rest, change.
        [
            item("burpee", 2, **CIRCUIT),
            item("push_up", 2, **CIRCUIT),
            item("plank", 2, **{**CIRCUIT, "rest_s": 60}),
        ],
        [item("bench_press", **SUPERSET), item("barbell_row", n=1, kind="circuit")],
        # A superset has no change; a change of at most 2 minutes; a rest of
        # 10 s to 10 min; a group number of 1 to 15.
        [
            item("bench_press", **SUPERSET, change_s=10),
            item("barbell_row", **SUPERSET, change_s=10),
        ],
        [item(key, 2, n=1, kind="circuit", change_s=121) for key in EIGHT[:3]],
        [item(key, 2, n=1, kind="circuit", rest_s=5) for key in EIGHT[:3]],
        [item(key, 2, n=1, kind="circuit", rest_s=601) for key in EIGHT[:3]],
        [item(key, 2, n=16, kind="circuit") for key in EIGHT[:3]],
        [item(key, 2, n=0, kind="circuit") for key in EIGHT[:3]],
        # Another kind; another field.
        [item(key, 2, n=1, kind="giant") for key in EIGHT[:3]],
        [item(key, 2, n=1, kind="circuit", rounds=2) for key in EIGHT[:3]],
    ],
)
def test_a_group_out_of_its_rules_is_refused(items: list[dict[str, Any]]) -> None:
    with pytest.raises(ValueError):
        GymPlanRequestBody.model_validate(request(PUSH, items=items))
    # The same rules for a day of a program, and for a plan posted.
    with pytest.raises(ValueError):
        GymPlanSessionBody.model_validate({"day": 1, "name": "A", "items": items})
    with pytest.raises(ValueError):
        GymPlanPostedBody.model_validate({"name": "A", "days": [1], "items": items})


def test_a_plan_of_today_without_groups_comes_out_the_same(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    for plan in (PUSH, LEGS, MUSCLE, LIFT_AND_RUN, BIKE, MOUNTAIN, SHAPES):
        made = put(client, me, plan["key"], request(plan))
        assert made.status_code == 201, made.text
        assert comparable(made.json()) == comparable(plan)
    plans = listed(client, me)
    assert plans == [
        comparable(plan)
        for plan in (PUSH, LEGS, MUSCLE, LIFT_AND_RUN, BIKE, MOUNTAIN, SHAPES)
    ]
    # No `group` where none was sent, not even null.
    assert "group" not in json.dumps([{**plan, "updated_at": ""} for plan in plans])


def test_a_plan_with_groups_is_kept_and_reads_as_before_without_them(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    made = put(client, me, GROUPS["key"], request(GROUPS))
    assert made.status_code == 201, made.text
    assert comparable(made.json()) == comparable(GROUPS)
    [kept_plan] = listed(client, me)
    assert kept_plan == comparable(GROUPS)
    # What an app older than the groups reads of it: the same exercises,
    # sets and values in the same order, with `group` beside them only.
    older = [
        {field: value for field, value in one.items() if field != "group"}
        for one in kept_plan["items"]
    ]
    assert older == [
        {field: value for field, value in one.items() if field != "group"}
        for one in GROUPS["items"]
    ]
    for one, before in zip(kept_plan["items"], older, strict=True):
        assert set(one) - set(before) <= {"group"}

    # A day of a program keeps its groups too, the weeks written by hand
    # as well.
    program = json.loads(json.dumps(MUSCLE["program"]))
    monday = program["sessions"][0]
    monday["items"] = [
        {**one, "sets": 3, "group": {"n": 1, "kind": "superset"}}
        for one in monday["items"]
    ]
    program["custom"][0]["sessions"][0]["items"] = [
        item(key, 2, **CIRCUIT) for key in ["burpee", "push_up", "plank"]
    ]
    grouped = put(client, me, MUSCLE["key"], request(MUSCLE, program=program))
    assert grouped.status_code == 201, grouped.text
    assert grouped.json()["program"] == program

    # Out of the rules, the API refuses it and keeps nothing.
    apart = request(
        GROUPS,
        items=[GROUPS["items"][0], GROUPS["items"][2], GROUPS["items"][1]],
        updated_at="2026-12-21T10:00:00Z",
    )
    assert put(client, me, GROUPS["key"], apart).status_code == 422
    [still] = [one for one in listed(client, me) if one["key"] == GROUPS["key"]]
    assert still == comparable(GROUPS)
