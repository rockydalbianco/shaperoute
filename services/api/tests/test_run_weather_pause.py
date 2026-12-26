"""The weather of a post during MET Norway's pause (TASK-616, review of
#2556): a post is asked once, so it never obeys the pause the outings do.
Two runs from the same start: the first one's call fails, the second one
20 seconds later still gets its weather. MET Norway here is a fake."""

from __future__ import annotations

from datetime import timedelta

from test_drawings import (
    WallClock,
    database,  # noqa: F401  (the fixtures of the drawings' tests)
    other,
    saved,
    signed_up,
)
from test_resort_weather import FakeMet
from test_run_weather import (
    _app,
    _stats,
    answer_from,
    this_hour,
    wall,  # noqa: F401  (the clock an hour after the example run's end)
)

from shaperoute_api.db import Database
from shaperoute_api.resort_weather import WeatherUnavailable


def test_a_post_after_a_failure_still_gets_its_weather(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    met = FakeMet([WeatherUnavailable("timed out"), answer_from(this_hour(wall.t))])
    client = _app(database, wall, met)
    me, them = signed_up(client), other(client)
    for runner in (me, them):
        saved(client, runner, activity="running")
    # The first run's call fails: it keeps no weather.
    _stats(client, me)
    assert _stats(client, me)["weather"] is None
    assert len(met.asked) == 1
    # Twenty seconds on, the second run from the same start is asked anyway.
    wall.t += timedelta(seconds=20)
    _stats(client, them)
    assert met.asked[1] == met.asked[0] == (46.07, 11.12, None, None)
    assert _stats(client, them)["weather"] == {
        "temperature_c": 10.0,
        "symbol": "partlycloudy_day",
        "wind_ms": 3.4,
    }
