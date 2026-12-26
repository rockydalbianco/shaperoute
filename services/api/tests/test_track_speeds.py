"""A fast sport is saved whole (TASK-707, ADR-0511): its track is cleaned up to
the most the sport goes, not a runner's 12 m/s. On made-up tracks, one position
a second with a GPS's error, whose speed varies as a real one does: the four
cases the code review of 2026-12-25 measured, with the seeds it used."""

from __future__ import annotations

import math
import random
from collections.abc import Sequence
from datetime import UTC, datetime

import pytest
from route_engine.geo import haversine_m
from route_engine.track_score import MAX_SPEED_MPS

from shaperoute_api.activities import (
    ActivityFixBody,
    ActivityRequestBody,
    RecordedRun,
    RunActivity,
    recorded,
)
from shaperoute_api.game_rules import ON_FOOT
from shaperoute_api.personal_bests import SPORTS as BESTS
from shaperoute_api.personal_bests import run_bests
from shaperoute_api.sports import API_SPORTS
from shaperoute_api.track_speeds import FAST_SPORTS_MPS, max_speed_mps

NOW = datetime(2026, 12, 26, tzinfo=UTC)
START_MS = 1_790_000_000_000
LAT, LON = 46.0, 11.3
Point = tuple[float, float]
Fix = tuple[Point, int]


def at(x_m: float, y_m: float) -> Point:
    """`x_m` east and `y_m` north of (LAT, LON)."""
    return LAT + y_m / 111320, LON + x_m / (111320 * math.cos(math.radians(LAT)))


def ridden(speeds: Sequence[float], error_m: float = 2.0) -> list[Fix]:
    """A position a second at `speeds`, one every 5 m at least as the phone
    keeps them, along a way that wanders."""
    rnd = random.Random(1)
    x = y = 0.0
    heading = 0.5
    fixes: list[Fix] = [(at(0, 0), 0)]
    for second, speed in enumerate(speeds, start=1):
        heading += rnd.gauss(0, 0.02)
        x += speed * math.sin(heading)
        y += speed * math.cos(heading)
        point = at(x + rnd.gauss(0, error_m), y + rnd.gauss(0, error_m))
        if haversine_m(fixes[-1][0], point) >= 5:
            fixes.append((point, second))
    return fixes


def wave(
    mean: float, swing: float, seconds: int, period: int, seed: int
) -> list[float]:
    """Speeds that go up and down, in m/s."""
    rnd = random.Random(seed)
    return [
        max(
            0.0,
            mean
            + swing * math.sin(2 * math.pi * second / period)
            + rnd.gauss(0, swing * 0.15),
        )
        for second in range(seconds)
    ]


LIFT = [5.0] * 360
MEDIUM = [v for n in range(5) for v in LIFT + wave(12, 6, 240, 60, n)]
FAST = [v for n in range(5) for v in LIFT + wave(17, 5, 180, 60, n)]
FLIGHT = [v for n in range(6) for v in wave(8, 2, 300, 25, n) + wave(14, 2, 300, 80, n)]
DOWNHILL_HOME = wave(7.8, 1, 2400, 90, 1) + wave(14, 2, 600, 70, 2)
# The sport, the speeds, and what was kept of them before: km and seconds.
MEASURED = {
    "ski, medium piste": ("skiing", MEDIUM, 24.17, 3000),
    "ski, fast piste": ("skiing", FAST, 21.64, 2521),
    "paragliding": ("paragliding", FLIGHT, 35.52, 3300),
    "a ride that ends downhill": ("cycling", DOWNHILL_HOME, 19.68, 2401),
}


def metres(points: Sequence[Point]) -> float:
    return sum(haversine_m(a, b) for a, b in zip(points, points[1:], strict=False))


def saved(
    fixes: Sequence[Fix],
    activity: RunActivity,
    route: list[Point] | None = None,
) -> RecordedRun:
    """The run as the API keeps it."""
    body = ActivityRequestBody(
        track=[
            ActivityFixBody(
                point=point, time_ms=START_MS + 1000 * second, accuracy_m=5.0
            )
            for point, second in fixes
        ],
        points=route,
        similarity=None if route is None else 0.9,
        activity=activity,
    )
    return recorded(body, NOW)


@pytest.mark.parametrize("name", MEASURED)
def test_a_fast_sport_keeps_its_metres_and_its_time(name: str) -> None:
    activity, speeds, km_before, seconds_before = MEASURED[name]
    fixes = ridden(speeds)
    true_m = metres([point for point, _ in fixes])
    run = saved(fixes, activity)  # type: ignore[arg-type]
    assert 0.99 * true_m <= run.distance_m <= 1.001 * true_m
    assert run.duration_s == fixes[-1][1]
    # What the same track gave to every sport before, and still gives a run.
    as_a_run = saved(fixes, "running")
    assert as_a_run.distance_m / 1000 == pytest.approx(km_before, abs=0.01)
    assert as_a_run.duration_s == seconds_before


def test_a_jump_of_the_gps_still_goes_from_a_day_on_skis() -> None:
    fixes = ridden(FAST, error_m=0.5)
    whole = saved(fixes, "skiing")
    # One position out of place every two minutes, on lifts and pistes alike,
    # by less than the limit of the sport: only the way back gives it away.
    rnd = random.Random(7)
    jumped = list(fixes)
    for n in range(60, len(fixes) - 60, 120):
        size, angle = rnd.uniform(30, 55), rnd.uniform(0, 2 * math.pi)
        (lat, lon), second = fixes[n]
        east, north = at(size * math.sin(angle), size * math.cos(angle))
        jumped[n] = ((lat + east - LAT, lon + north - LON), second)
    run = saved(jumped, "skiing")
    assert run.distance_m == pytest.approx(whole.distance_m, rel=5e-3)
    assert run.duration_s == whole.duration_s


# The most each sport goes, in km/h, and those that keep a runner's 43: said
# here again, so that a number cannot change alone, and a new sport with a track
# cannot come in without the choice (track_speeds.py).
KMH = {
    "cycling": 90,
    "mountain_biking": 90,
    "gravel_biking": 90,
    "e_biking": 90,
    "xc_skiing": 90,
    "skiing": 200,
    "ski_touring": 200,
    "sailing": 129.6,
    "windsurfing": 129.6,
    "kitesurfing": 129.6,
    "surfing": 129.6,
    "paragliding": 180,
}
AS_A_RUNNER = {
    "running",
    "walking",
    "hiking",
    "snowshoeing",
    "inline_skating",
    "wheelchair",
    "alpinism",
    "paddling",
    "swimming",
    "football",
    "futsal",
    "basketball",
    "golf",
    "tennis",
    "padel",
}


def test_every_sport_with_a_track_has_its_limit() -> None:
    known = {sport.activity for sport in API_SPORTS if not sport.trackless}
    assert known == KMH.keys() | AS_A_RUNNER
    assert set(FAST_SPORTS_MPS) == set(KMH)
    for activity, kmh in KMH.items():
        assert max_speed_mps(activity) == pytest.approx(kmh / 3.6), activity
    for activity in [*AS_A_RUNNER, "a sport of tomorrow"]:
        assert max_speed_mps(activity) == MAX_SPEED_MPS == 12.0, activity


def test_on_foot_and_on_skates_the_limit_stays_a_runners() -> None:
    # The rules of the game count on it (game_rules.py).
    assert "inline_skating" in ON_FOOT and "wheelchair" in ON_FOOT
    for activity in ON_FOOT:
        assert max_speed_mps(activity) == 12.0


def test_by_bike_the_limit_is_the_jump_of_its_personal_bests() -> None:
    # With a higher one a step over 90 km/h would stay in the track and cost
    # the ride the best of the whole stretch around it.
    for activity, rules in BESTS.items():
        if activity in FAST_SPORTS_MPS:
            assert max_speed_mps(activity) == rules.max_step_kmh / 3.6
    ride = saved(ridden(DOWNHILL_HOME), "cycling")
    cut = saved(ridden(DOWNHILL_HOME), "running")
    now = {(b.sport, b.distance): b.seconds for b in run_bests(ride.track, [])}
    before = {(b.sport, b.distance): b.seconds for b in run_bests(cut.track, [])}
    # 20 km of 28 are flat at 28 km/h; the last eight are not, and count now.
    assert ("cycling", "20k") in now and ("cycling", "20k") not in before
    assert now["cycling", "10k"] < before["cycling", "10k"]


def test_a_shape_ridden_fast_is_scored_whole() -> None:
    # A square of 2 km a side at 54 km/h, along its own route.
    sides = [(0, 1), (1, 0), (0, -1), (-1, 0)]
    x = y = 0.0
    fixes: list[Fix] = [(at(0, 0), 0)]
    for east, north in sides:
        for _ in range(133):
            x, y = x + 15 * east, y + 15 * north
            fixes.append((at(x, y), len(fixes)))
    route = [point for point, _ in fixes]
    ride = saved(fixes, "cycling", route)
    assert (ride.score, ride.fidelity) == (90, 1.0)
    assert ride.distance_m == round(metres(route))
    cut = saved(fixes, "running", route)
    assert cut.score is not None and cut.score < 60
