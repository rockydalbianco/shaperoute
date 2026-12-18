"""An e-bike ride does a bike day of a plan (TASK-605 part A2b, ADR-0471,
the user's «Sì, conta», 2026-12-17): gym_plans.COUNTED_AS, the only place
that says so. A plan without e-bike rides keeps the days done it had, and a
gravel or an MTB ride still does no bike day."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_gym_plans import BIKE, put, request

from shaperoute_api.gym_plans import COUNTED_AS, OUTING_ACTIVITY

Headers = dict[str, str]


def test_an_e_bike_ride_counts_as_a_ride_and_nothing_else_does() -> None:
    assert COUNTED_AS == {"e_biking": "cycling"}
    assert OUTING_ACTIVITY["bike"] == "cycling"
    # The e-bike is no sport of a plan of its own.
    assert "e_biking" not in OUTING_ACTIVITY.values()


def skipped_after(app: TestClient, clock: WallClock, ride: str | None) -> list[int]:
    """The days of September 2026 skipped in the example bike plan, started
    on Monday the 21st, with `ride` on Wednesday the 23rd (its bike
    intervals) and a run on Friday the 25th."""
    name = ride or "none"
    me: Headers = signed_up(app, email=f"{name}@example.com", username=name)
    clock.t = datetime(2026, 9, 21, 8, tzinfo=UTC)
    program = {**BIKE["program"], "starts_on": "2026-09-21"}
    made = put(app, me, BIKE["key"], request(BIKE, program=program))
    assert made.status_code == 201, made.text
    clock.t = datetime(2026, 9, 28, 12, tzinfo=UTC)
    if ride is not None:
        saved(app, me, days_later=2, activity=ride)
    saved(app, me, key="7c2e91a4b05d3f69", days_later=4)
    answer: Any = app.get(
        "/me/gym-calendar",
        params={"tz": "Europe/Rome", "month": "2026-09"},
        headers=me,
    ).json()
    return [one["day"] for one in answer["skipped"]]


def test_an_e_bike_ride_does_a_bike_day(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # As a ride: Monday the 21st (the gym), Friday the 25th (the pool) and
    # Sunday the 27th (the long ride) without.
    assert skipped_after(client, wall, "e_biking") == [21, 25, 27]


def test_without_an_e_bike_ride_the_days_done_are_as_before(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    assert skipped_after(client, wall, "cycling") == [21, 25, 27]
    # No ride, or a gravel ride: the bike intervals not done, as before.
    assert skipped_after(client, wall, None) == [21, 23, 25, 27]
    assert skipped_after(client, wall, "gravel_biking") == [21, 23, 25, 27]
