"""The days asked by a season endpoint, checked once (TASK-573 part C1,
ADR-0450).

GET /me/ski-season, /me/sport-outings, /me/matches and the other season
endpoints take `from` and `to` as two days, both counted, by UTC. Before
part C1 each repeated the same checks inline, and none stopped
`to=9999-12-31`: the day after it does not exist in Python, so the answer
was a 500 (an OverflowError). Here the checks are one: a 422 for days
backwards, for a season too long, or for a `to` with no day after it.
Every year Python counts is otherwise allowed, as the months of TASK-568.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta

from fastapi import HTTPException

# A season is a winter, or a year: asking for more is a mistake.
MAX_RANGE_DAYS = 400
LONG_SEASON = f"A season is at most {MAX_RANGE_DAYS} days."
BACKWARDS = "«to» comes before «from»."
PAST_LAST_DAY = "«to» is past the last day the API can count."


def day_bounds(
    from_day: date, to_day: date, max_days: int = MAX_RANGE_DAYS
) -> tuple[datetime, datetime]:
    """The first instant of `from_day` and the first after `to_day`, in UTC;
    422 for days backwards, a season longer than `max_days`, or a `to_day`
    with no day after it."""
    if to_day < from_day:
        raise HTTPException(422, BACKWARDS)
    if (to_day - from_day).days + 1 > max_days:
        raise HTTPException(422, LONG_SEASON)
    if to_day >= date.max:
        raise HTTPException(422, PAST_LAST_DAY)
    since = datetime.combine(from_day, time.min, tzinfo=UTC)
    until = datetime.combine(to_day + timedelta(days=1), time.min, tzinfo=UTC)
    return since, until
