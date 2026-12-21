"""The days of a season endpoint, checked once (TASK-573 part C1)."""

from __future__ import annotations

from datetime import UTC, date, datetime

import pytest
from fastapi import HTTPException

from shaperoute_api.day_range import (
    BACKWARDS,
    LONG_SEASON,
    MAX_RANGE_DAYS,
    PAST_LAST_DAY,
    day_bounds,
)


def refused(from_day: date, to_day: date, max_days: int = MAX_RANGE_DAYS) -> str:
    with pytest.raises(HTTPException) as caught:
        day_bounds(from_day, to_day, max_days)
    assert caught.value.status_code == 422
    return str(caught.value.detail)


def test_the_bounds_are_the_first_instants_in_utc() -> None:
    assert day_bounds(date(2026, 11, 1), date(2027, 4, 30)) == (
        datetime(2026, 11, 1, tzinfo=UTC),
        datetime(2027, 5, 1, tzinfo=UTC),
    )
    assert day_bounds(date(2026, 12, 5), date(2026, 12, 5)) == (
        datetime(2026, 12, 5, tzinfo=UTC),
        datetime(2026, 12, 6, tzinfo=UTC),
    )


def test_days_backwards_are_refused() -> None:
    assert refused(date(2027, 4, 30), date(2026, 11, 1)) == BACKWARDS


def test_a_season_is_at_most_its_days() -> None:
    assert MAX_RANGE_DAYS == 400
    first = date(2026, 1, 1)
    day_bounds(first, date(2027, 2, 4))  # 400 days, both counted
    assert refused(first, date(2027, 2, 5)) == LONG_SEASON
    assert refused(first, date(2026, 1, 11), max_days=10) == LONG_SEASON


def test_the_last_day_python_counts_is_refused_and_the_one_before_is_not() -> None:
    """9999-12-31 has no day after it: before part C1 it was a 500."""
    assert refused(date.max, date.max) == PAST_LAST_DAY
    assert day_bounds(date(9999, 12, 30), date(9999, 12, 30)) == (
        datetime(9999, 12, 30, tzinfo=UTC),
        datetime(9999, 12, 31, tzinfo=UTC),
    )
    assert day_bounds(date.min, date.min)[0] == datetime(1, 1, 1, tzinfo=UTC)
