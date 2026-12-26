"""TASK-700, item 17 of the code review: a match played with the phone
still. The app closes the run at the end of the match with one fix
CLOSING_STEP_M (2.2 m) south of the last one (apps/mobile/src/match/
closeAtStop.ts). These are the requests the phone sends for it, through the
server's own cleaning (recorded) and the rule of the halves and the periods
(matches.py and court_matches.py save: none after the run's last second
plus TRACK_SLACK_S). A closing fix on the same point is dropped by
clean_track (a step under MIN_STEP_M) and the match is refused: the test
that would have caught #2598 at 041f6f28. No database."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import pytest
from route_engine.track_score import MIN_STEP_M

from shaperoute_api.activities import ActivityRequestBody, recorded
from shaperoute_api.court_matches import CourtMatchRequestBody
from shaperoute_api.matches import TRACK_SLACK_S, MatchRequestBody

T0 = 1_766_660_000_000
MIN = 60_000
LAT, LON = 46.0122, 11.2986
M_PER_DEG = 111_195
# As in closeAtStop.ts.
CLOSING_STEP_M = 2.2


def fix(at_ms: int, north_m: float = 0) -> dict[str, Any]:
    return {
        "point": [LAT + north_m / M_PER_DEG, LON],
        "time_ms": at_ms,
        "accuracy_m": 5,
    }


def still_run(
    end_ms: int,
    closing_m: float,
    activity: str,
    jump: bool = False,
) -> dict[str, Any]:
    """The walk to the bench (60 m), the phone in the bag, and the closing
    fix the app adds at «Stop», `closing_m` south of the last. With `jump`,
    a GPS jump out and back in the last seconds: 20 m away, then back 0.8 m
    south of the bench."""
    track = [fix(T0 + MIN), fix(T0 + 3 * MIN, 60)]
    if jump:
        track += [fix(T0 + 3 * MIN + 1000, 80), fix(T0 + 3 * MIN + 2000, 59.2)]
    last_north = 59.2 if jump else 60
    track.append(fix(end_ms, last_north - closing_m))
    return {"track": track, "pauses": [], "activity": activity}


def last_s(run: dict[str, Any]) -> float:
    """The run's last second as the database keeps it (ST_M of the end)."""
    kept = recorded(ActivityRequestBody.model_validate(run), datetime.now(UTC))
    return kept.track[-1].time_s


def inside(periods: list[Any], run: dict[str, Any]) -> bool:
    end = last_s(run)
    return all(one.to_s <= end + TRACK_SLACK_S for one in periods)


# Football: halves 15:05-15:50 and 16:00-16:45, two goals, as the phone
# sends them (seconds since the first fix, 15:01).
FOOTBALL = {
    "format": None,
    "team": None,
    "opponent": None,
    "position": None,
    "score_us": 2,
    "score_them": 0,
    "halves": [{"from_s": 240, "to_s": 2940}, {"from_s": 3540, "to_s": 6240}],
    "events": [
        {"kind": "goal", "half": 1, "second": 900},
        {"kind": "goal", "half": 2, "second": 1200},
    ],
}

# Tennis: two sets, 15:05-15:45 and 15:46-16:30.
TENNIS = {
    "score_us": 2,
    "score_them": 0,
    "periods": [{"from_s": 240, "to_s": 2640}, {"from_s": 2700, "to_s": 5340}],
    "events": [],
    "sets": [{"us": 6, "them": 4}, {"us": 6, "them": 3}],
}


def test_the_closing_step_is_over_twice_the_servers_least_step() -> None:
    assert CLOSING_STEP_M > 2 * MIN_STEP_M


@pytest.mark.parametrize(
    ("activity", "body", "kind", "end_min"),
    [
        ("football", FOOTBALL, MatchRequestBody, 105),
        ("futsal", FOOTBALL, MatchRequestBody, 105),
        ("tennis", TENNIS, CourtMatchRequestBody, 90),
        ("padel", TENNIS, CourtMatchRequestBody, 90),
    ],
)
def test_the_closed_run_takes_its_match(
    activity: str, body: dict[str, Any], kind: Any, end_min: int
) -> None:
    run = still_run(T0 + end_min * MIN, CLOSING_STEP_M, activity)
    match = kind.model_validate(body)
    periods = match.halves if kind is MatchRequestBody else match.periods
    assert last_s(run) == (end_min - 1) * 60
    assert inside(periods, run)


def test_a_closing_fix_on_the_same_point_is_dropped_and_the_match_refused() -> None:
    run = still_run(T0 + 105 * MIN, 0, "football")
    assert last_s(run) == 120
    assert not inside(MatchRequestBody.model_validate(FOOTBALL).halves, run)


# 313aebff put it 1.5 m north (-1.5 here): 0.7 m from the bench, which the
# server keeps last once the jump is cleaned away.
@pytest.mark.parametrize(("closing_m", "kept"), [(CLOSING_STEP_M, True), (-1.5, False)])
def test_a_gps_jump_in_the_last_seconds(closing_m: float, kept: bool) -> None:
    run = still_run(T0 + 105 * MIN, closing_m, "football", jump=True)
    halves = MatchRequestBody.model_validate(FOOTBALL).halves
    assert inside(halves, run) is kept


def test_a_match_across_midnight() -> None:
    start = int(datetime(2025, 12, 24, 22, 29, tzinfo=UTC).timestamp() * 1000)
    shift = start - T0
    run = still_run(T0 + 105 * MIN, CLOSING_STEP_M, "football")
    for one in run["track"]:
        one["time_ms"] += shift
    assert inside(MatchRequestBody.model_validate(FOOTBALL).halves, run)
