"""The changes of single weeks of a plan of the gym (TASK-690 part C2,
migration 0143): a workout moved, two that change places, one skipped. The
cases of the shared fixture, which the app passes too; and in a real
PostgreSQL what is kept, what the calendar counts as skipped, and that a
post never has them while the copy of one's data does."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_gym import kept
from test_gym_plans import LIFT_AND_RUN, MUSCLE, PUSH, put, request

from shaperoute_api.data_copy import SECRET_COLUMNS, conditions, read_catalog
from shaperoute_api.db import Database
from shaperoute_api.gym_plans import (
    MAX_WEEK_CHANGES,
    MAX_WEEK_CHANGES_SENT,
    GymPlanPostedBody,
    GymPlanRequestBody,
    GymPlanWeekChangeBody,
    GymProgramBody,
    missed_on,
    planned_week,
    workouts_on,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
CASES = json.loads((FIXTURES / "gym-week-changes.json").read_text(encoding="utf-8"))[
    "cases"
]
Headers = dict[str, str]


def change(week: str, day: int, to: int | None) -> dict[str, Any]:
    return {"week": week, "day": day, "to": to}


# --- The shared cases, without a database ---


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["name"])
def test_what_there_is_on_each_day_of_the_week(case: dict[str, Any]) -> None:
    planned = {one["day"]: one["by"] for one in case["planned"]}
    changes = [
        GymPlanWeekChangeBody.model_validate(one) for one in case["week_changes"]
    ]
    done = {(one["day"], one["by"]) for one in case["done"]}
    expected = {one["date"]: one for one in case["days"]}
    monday = date.fromisoformat(case["week"])
    if "program" in case:
        program = GymProgramBody.model_validate(case["program"])
        assert planned_week(0, program, monday) == planned
    for number in range(7):
        on = monday + timedelta(days=number)
        said = expected.pop(on.isoformat(), {"workouts": [], "missed": []})
        found = [one._asdict() for one in workouts_on(planned, changes, on)]
        assert found == said["workouts"], on
        assert missed_on(planned, changes, done, on) == said["missed"], on
    assert expected == {}


def test_the_week_of_a_program_starts_with_it() -> None:
    program = GymProgramBody.model_validate(LIFT_AND_RUN["program"])
    every = {one.day for one in program.sessions}
    start = program.starts_on
    after = planned_week(0, program, start + timedelta(days=7))
    assert set(after) == every
    assert set(after.values()) == {"gym", "running"}
    assert planned_week(0, program, start - timedelta(days=7)) == {}
    assert planned_week(0b1001, None, start) == {1: "gym", 4: "gym"}


# --- The contract ---


@pytest.mark.parametrize(
    "wrong",
    [
        change("2026-12-22", 3, 4),  # a Tuesday
        change("2026-12-21T00:00:00Z", 3, 4),  # an instant
        {"week": 1_766_275_200, "day": 3, "to": 4},
        change("2026-12-21", 3, 3),
        change("2026-12-21", 0, 3),
        change("2026-12-21", 3, 8),
        {"week": "2026-12-21", "day": 3},  # a skip is said, not left out
        {**change("2026-12-21", 3, 4), "why": "tired"},
    ],
)
def test_a_change_is_of_a_monday_to_another_day(wrong: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        GymPlanRequestBody.model_validate(request(PUSH, week_changes=[wrong]))


def test_a_workout_changes_once_a_week() -> None:
    twice = [change("2026-12-21", 3, 4), change("2026-12-21", 3, None)]
    with pytest.raises(ValidationError):
        GymPlanRequestBody.model_validate(request(PUSH, week_changes=twice))


def test_a_leftover_change_does_not_get_the_plan_refused() -> None:
    # Wednesday moved to Thursday, then the plan lost its Wednesday; now
    # Monday moves to Thursday too.
    leftover = [change("2026-12-21", 1, 4), change("2026-12-21", 3, 4)]
    body = GymPlanRequestBody.model_validate(request(PUSH, week_changes=leftover))
    assert body.week_changes is not None
    assert [one.model_dump() for one in body.week_changes] == leftover


def test_past_200_the_oldest_weeks_go_whole() -> None:
    first = date(2020, 1, 6)
    sent = [
        change((first + timedelta(weeks=week)).isoformat(), day, to)
        for week in range(67)
        for day, to in ((1, 2), (2, 1), (3, None))
    ]
    assert len(sent) == MAX_WEEK_CHANGES + 1
    body = GymPlanRequestBody.model_validate(
        request(PUSH, week_changes=list(reversed(sent)))
    )
    # 201: the first week goes with its three, the others stay in order.
    assert body.week_changes is not None
    assert [one.model_dump() for one in body.week_changes] == sent[3:]
    exactly = GymPlanRequestBody.model_validate(request(PUSH, week_changes=sent[1:]))
    assert exactly.week_changes is not None
    assert len(exactly.week_changes) == MAX_WEEK_CHANGES
    too_many = [
        change((first + timedelta(weeks=week)).isoformat(), 1, None)
        for week in range(MAX_WEEK_CHANGES_SENT + 1)
    ]
    with pytest.raises(ValidationError):
        GymPlanRequestBody.model_validate(request(PUSH, week_changes=too_many))


def test_a_posted_plan_has_no_changes() -> None:
    posted = {field: PUSH[field] for field in ("name", "days", "items")}
    GymPlanPostedBody.model_validate(posted)
    for changes in ([change("2026-12-21", 1, 2)], [], None):
        with pytest.raises(ValidationError):
            GymPlanPostedBody.model_validate({**posted, "week_changes": changes})


# --- In the database ---


def entries(app: TestClient, headers: Headers, month: str) -> list[dict[str, Any]]:
    answer = app.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": month},
        headers=headers,
    )
    assert answer.status_code == 200, answer.text
    return list(answer.json()["skipped"])


def skipped(app: TestClient, headers: Headers, month: str) -> list[int]:
    return [one["day"] for one in entries(app, headers, month)]


def trained(app: TestClient, headers: Headers, started: datetime, plan: str) -> None:
    kept(
        app,
        headers,
        f"wc{int(started.timestamp()):014d}",
        started_at=started.isoformat(),
        ended_at=(started + timedelta(hours=1)).isoformat(),
        pauses=[],
        sets=[],
        plan=plan,
    )


def test_changes_are_kept_and_an_older_app_leaves_them(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    key = MUSCLE["key"]
    changes = [change("2026-11-09", 1, 2), change("2026-11-09", 3, None)]
    made = put(client, me, key, request(MUSCLE, week_changes=changes))
    assert made.status_code == 201, made.text
    # A workout skipped comes back with its null.
    assert made.json()["week_changes"] == changes
    (plan,) = client.get("/me/gym-plans", headers=me).json()["plans"]
    assert plan["week_changes"] == changes

    # What was read can be sent as it is.
    back = {field: value for field, value in plan.items() if field != "key"}
    assert put(client, me, key, back).json()["week_changes"] == changes

    # An app older than them sends none: they stay.
    older = request(MUSCLE, name="Muscle", updated_at="2026-11-10T10:00:00Z")
    answer = put(client, me, key, older).json()
    assert answer["name"] == "Muscle"
    assert answer["week_changes"] == changes

    # The program is left as it was by one that sends only the changes.
    only = request(MUSCLE, week_changes=changes[:1], updated_at="2026-11-10T11:00:00Z")
    del only["program"]
    answer = put(client, me, key, only).json()
    assert answer["week_changes"] == changes[:1]
    assert answer["program"] == MUSCLE["program"]

    # Null, or none, takes them all back.
    for hour, nothing in ((12, None), (14, [])):
        stamp = "2026-11-10T{}:00:00Z"
        again = request(MUSCLE, week_changes=changes, updated_at=stamp.format(hour))
        assert put(client, me, key, again).json()["week_changes"] == changes
        emptied = request(
            MUSCLE, week_changes=nothing, updated_at=stamp.format(hour + 1)
        )
        assert "week_changes" not in put(client, me, key, emptied).json()

    # An older one does not replace them.
    late = request(MUSCLE, week_changes=changes, updated_at="2026-11-09T00:00:00Z")
    assert "week_changes" not in put(client, me, key, late).json()


def test_the_calendar_counts_the_days_after_the_changes(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    wall.t = datetime(2026, 11, 2, 8, tzinfo=UTC)
    # Monday and Thursday. The first week the Monday moves to Wednesday and
    # is done; the second the two change places and only the first of them is
    # done; the third the Thursday is skipped.
    changes = [
        change("2026-11-02", 1, 3),
        change("2026-11-09", 1, 4),
        change("2026-11-09", 4, 1),
        change("2026-11-16", 4, None),
    ]
    put(client, me, PUSH["key"], request(PUSH, week_changes=changes))
    wall.t = datetime(2026, 11, 21, 12, tzinfo=UTC)
    for day in (4, 5, 9, 16):
        trained(client, me, datetime(2026, 11, day, 17, tzinfo=UTC), PUSH["key"])
    # Which workouts, by their days in the plan: Thursday the 12th has
    # Monday's.
    assert entries(client, me, "2026-11") == [
        {"day": 12, "plan": "Push", "plan_days": [1]},
        {"day": 19, "plan": "Push", "plan_days": [4]},
    ]

    # Taken back, the days are the plan's again.
    put(client, me, PUSH["key"], request(PUSH, week_changes=None))
    # Without changes nothing more is said, and the other nulls stay.
    assert entries(client, me, "2026-11") == [
        {"day": day, "plan": "Push"} for day in (2, 12, 19)
    ]
    calendar = client.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-11"},
        headers=me,
    ).json()
    assert calendar["last"]["drawing_id"] is None


def test_a_week_across_two_months(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    wall.t = datetime(2026, 10, 1, 8, tzinfo=UTC)
    # Friday 30 October moves to Sunday 1 November, Sunday 1 November (of
    # another plan) back to Friday 30 October.
    friday = request(PUSH, days=[5], week_changes=[change("2026-10-26", 5, 7)])
    sunday = request(PUSH, days=[7], week_changes=[change("2026-10-26", 7, 5)])
    put(client, me, "plfriday00000001", friday)
    wall.t = datetime(2026, 11, 3, 12, tzinfo=UTC)
    assert skipped(client, me, "2026-11") == [1]
    assert 30 not in skipped(client, me, "2026-10")

    # Done on the Friday all the same, in the month before: not skipped.
    trained(client, me, datetime(2026, 10, 30, 17, tzinfo=UTC), "plfriday00000001")
    assert skipped(client, me, "2026-11") == []

    # And the other way, done in the month after.
    client.delete("/me/gym-plans/plfriday00000001", headers=me)
    wall.t = datetime(2026, 10, 1, 8, tzinfo=UTC)
    put(client, me, "plsunday00000001", sunday)
    wall.t = datetime(2026, 11, 3, 12, tzinfo=UTC)
    assert skipped(client, me, "2026-10") == [4, 11, 18, 25, 30]
    assert skipped(client, me, "2026-11") == []
    trained(client, me, datetime(2026, 11, 1, 17, tzinfo=UTC), "plsunday00000001")
    assert skipped(client, me, "2026-10") == [4, 11, 18, 25]


def test_a_run_day_moved_is_done_by_a_run_of_its_new_day(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    # Monday 21 September 2026, the day of the example run: the gym that day,
    # runs on Tuesday, Thursday and Saturday. Tuesday's moves to Wednesday.
    wall.t = datetime(2026, 9, 21, 8, tzinfo=UTC)
    program = {**LIFT_AND_RUN["program"], "starts_on": "2026-09-21"}
    moved = [change("2026-09-21", 2, 3)]
    body = request(LIFT_AND_RUN, program=program, week_changes=moved)
    made = put(client, me, LIFT_AND_RUN["key"], body)
    assert made.status_code == 201, made.text
    wall.t = datetime(2026, 9, 27, 12, tzinfo=UTC)
    # Every one of that week says which: Tuesday's is missed on Wednesday.
    assert [
        (one["day"], one["plan_days"]) for one in entries(client, me, "2026-09")
    ] == [(21, [1]), (23, [2]), (24, [4]), (26, [6])]
    # A run on Wednesday the 23rd (the example, two days on).
    saved(client, me, days_later=2)
    assert skipped(client, me, "2026-09") == [21, 24, 26]


def test_the_copy_of_one_s_data_has_them(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client)
    changes = [change("2026-11-09", 1, None)]
    put(client, me, PUSH["key"], request(PUSH, week_changes=changes))
    with database.connect() as conn:
        catalog = read_catalog(conn)
        assert "gym_plans" in conditions(catalog)
        assert "week_changes" in {one.name for one in catalog.columns["gym_plans"]}
        assert "gym_plans" not in SECRET_COLUMNS
        row = conn.execute("SELECT week_changes FROM gym_plans").fetchone()
    assert row is not None
    assert row["week_changes"] == changes
