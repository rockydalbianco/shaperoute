"""The weather of a group outing (TASK-616, ADR-0477): MET Norway's hour
that holds the meeting time, at the meeting point rounded to about 1 km, in
the 48 hours before the start; 401 without a session, the same 404 for one
not seen and one not there, null and never a 500 when MET Norway fails, no
coordinate in the logs; an old answer up to 6 hours after MET Norway made it
(N5). MET Norway here is a fake, never the network."""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_outings import group_of, route_outing
from test_group_runs import (
    DAY,
    FAST_HASHER,
    HOUR,
    MINUTE,
    NOW,
    TRENTO,
    WallClock,
    block,
    database,  # noqa: F401  (the fixtures of the group runs' tests)
    expo,  # noqa: F401
    follows,
    made,
    pusher,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)
from test_resort_weather import FakeMet
from test_run_weather import compact

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.group_runs import NO_GROUP_RUN
from shaperoute_api.outing_weather import (
    MAX_STALE,
    WINDOW,
    OutingWeatherAnswerBody,
    body_of,
    hour_at,
    in_window,
    install_outing_weather,
    too_old,
)
from shaperoute_api.push import Pusher
from shaperoute_api.resort_weather import (
    ATTRIBUTION,
    Answer,
    Hour,
    ResortWeather,
    WeatherUnavailable,
)
from shaperoute_api.run_weather import install_run_weather

Headers = dict[str, str]
# The example route's first point, rounded to about 1 km.
ROUNDED = (round(TRENTO[0], 2), round(TRENTO[1], 2))
# MET Norway's hours from the one now in: 30 of them, one degree warmer each.
HOURS = 30
SECOND = timedelta(seconds=1)


def answer_at(first: datetime, hours: int = HOURS) -> Answer:
    return Answer(True, compact(first, hours), first + HOUR, None)


def answer_made(first: datetime, made: datetime) -> Answer:
    """As answer_at, saying MET Norway made it at `made`."""
    body = compact(first, HOURS)
    body["properties"]["meta"]["updated_at"] = made.strftime("%Y-%m-%dT%H:%M:%SZ")
    return Answer(True, body, first + HOUR, None)


def this_hour(when: datetime) -> datetime:
    return when.replace(minute=0, second=0, microsecond=0)


class Broken:
    """A transport that fails in a way nobody planned, its message holding
    the place it was asked for."""

    def __init__(self) -> None:
        self.asked = 0

    def get(self, lat: float, lon: float, *_: Any) -> Answer:
        self.asked += 1
        raise RuntimeError(f"broken at {lat},{lon}")


def _app(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
    met: Any | None,
) -> TestClient:
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=wall, hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    app.state.pusher = pusher
    if met is not None:
        install_run_weather(app, ResortWeather(met, now=wall))
    install_outing_weather(app)
    return TestClient(app)


def weather(client: TestClient, headers: Headers, group_run_id: str) -> Any:
    answer = client.get(f"/group-runs/{group_run_id}/weather", headers=headers)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert body["source"] == "MET Norway"
    return body["weather"]


# --- Without the database ---


def test_the_window_is_the_48_hours_before_the_start() -> None:
    start = datetime(2026, 11, 7, 8, 0, tzinfo=UTC)
    assert WINDOW == timedelta(hours=48)
    assert in_window(start, start - WINDOW)
    assert in_window(start, start - MINUTE)
    assert not in_window(start, start - WINDOW - MINUTE)
    assert not in_window(start, start)


def test_the_hour_that_holds_the_meeting_or_none() -> None:
    eight = datetime(2026, 11, 7, 8, 0, tzinfo=UTC)
    hours = [Hour(eight + i * HOUR, 5.0 + i, 2.0, "rain", 0.4) for i in range(3)]
    assert hour_at(hours, eight + 30 * MINUTE) == hours[0]
    assert hour_at(hours, eight + HOUR) == hours[1]
    # Past MET Norway's single hours, no hour: never a step of six.
    assert hour_at(hours, eight + 3 * HOUR) is None
    assert hour_at([], eight) is None


def test_what_the_card_shows_of_an_hour() -> None:
    at = datetime(2026, 11, 7, 8, 0, tzinfo=UTC)
    updated = at - 5 * HOUR
    shown = body_of(Hour(at, 4.26, 5.06, "lightrain", 0.44), updated, stale=True)
    assert shown is not None
    assert shown.model_dump() == {
        "at": at,
        "temperature_c": 4.3,
        "symbol": "lightrain",
        "wind_ms": 5.1,
        "precipitation_mm": 0.4,
        "updated_at": updated,
        "stale": True,
    }
    # No temperature, nothing to show; rain out of bounds is left out.
    assert body_of(Hour(at, None, 2.0, "fog", 0.0), None, False) is None
    odd = body_of(Hour(at, 4.0, -1.0, None, -3.0), None, False)
    assert odd is not None
    assert (odd.wind_ms, odd.symbol, odd.precipitation_mm) == (None, None, None)
    assert OutingWeatherAnswerBody(weather=None).source == ATTRIBUTION


def test_an_old_answer_is_shown_up_to_6_hours_after_it_was_made() -> None:
    at = datetime(2026, 11, 7, 8, 0, tzinfo=UTC)
    assert MAX_STALE == timedelta(hours=6)
    assert not too_old(at, at + HOUR)
    assert not too_old(at, at + MAX_STALE)
    assert too_old(at, at + MAX_STALE + MINUTE)
    # Without the time MET Norway made it, its age cannot be told.
    assert too_old(None, at)


def test_the_series_comes_from_the_same_cache_as_the_forecasts() -> None:
    met = FakeMet([answer_at(this_hour(NOW))])
    resort = ResortWeather(met, now=lambda: NOW)
    series, stale = resort.series(46.06712, 11.12149)
    assert (len(series.hours), stale) == (HOURS, False)
    # Kept until its Expires: the forecasts of the same place ask nothing.
    resort.forecasts(46.06712, 11.12149, [None])
    assert met.asked == [(46.0671, 11.1215, None, None)]


# --- In the database ---


def test_it_wants_a_session(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    client = _app(database, pusher, wall, FakeMet())
    answer = client.get(f"/group-runs/{uuid4()}/weather")
    assert answer.status_code == 401


def test_the_same_404_for_one_not_seen_and_one_not_there(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    met = FakeMet()
    client = _app(database, pusher, wall, met)
    ada, bob, cyd = (signed_up(client, n) for n in ("ada", "bob", "cyd"))
    followers = made(client, ada, visibility="followers")
    everyone = made(client, ada, starts_in=DAY + HOUR)
    # An outing of a group one joins only when invited: bob is not a member.
    private = route_outing(client, ada, group_of(client, ada, "invite"))
    block(client, ada, cyd)
    missing = client.get(f"/group-runs/{uuid4()}/weather", headers=bob)
    assert missing.status_code == 404
    assert missing.json()["error"]["message"] == NO_GROUP_RUN
    for who, run in (
        (bob, followers),
        (bob, private),
        (cyd, everyone),
        (cyd, followers),
    ):
        answer = client.get(f"/group-runs/{run['id']}/weather", headers=who)
        assert answer.status_code == 404
        assert answer.json() == missing.json()
    assert met.asked == []
    # Once bob follows ada, he sees it, and MET Norway is asked.
    follows(client, bob, ada)
    weather(client, bob, followers["id"])
    assert len(met.asked) == 1


def test_the_forecast_of_the_meeting_hour_at_the_rounded_point(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    met = FakeMet([answer_at(this_hour(NOW))])
    client = _app(database, pusher, wall, met)
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    # Tomorrow at 12:30: MET Norway's 25th hour from now, 12:00 to 13:00.
    run = made(client, ada, starts_in=DAY + 30 * MINUTE)
    assert weather(client, bob, run["id"]) == {
        "at": (this_hour(NOW) + DAY).isoformat().replace("+00:00", "Z"),
        "temperature_c": 34.0,
        "symbol": "partlycloudy_day",
        "wind_ms": 3.4,
        "precipitation_mm": 0.0,
        "updated_at": None,
        "stale": False,
    }
    # The meeting point rounded to about 1 km, without an altitude.
    assert met.asked == [(*ROUNDED, None, None)]


def test_one_call_per_place_whoever_asks(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    met = FakeMet([answer_at(this_hour(NOW))])
    client = _app(database, pusher, wall, met)
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    first = made(client, ada, starts_in=DAY)
    second = made(client, bob, starts_in=DAY + 2 * HOUR)
    for who in (ada, bob):
        for run in (first, second):
            assert weather(client, who, run["id"]) is not None
    assert len(met.asked) == 1


def test_none_before_the_window_after_the_start_or_cancelled(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    met = FakeMet()
    client = _app(database, pusher, wall, met)
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    later = made(client, ada, starts_in=WINDOW + MINUTE)
    soon = made(client, ada, starts_in=2 * HOUR)
    cancelled = made(client, ada, starts_in=3 * HOUR)
    gone = client.delete(f"/group-runs/{cancelled['id']}", headers=ada)
    assert gone.status_code == 204, gone.text
    assert weather(client, bob, later["id"]) is None
    assert weather(client, bob, cancelled["id"]) is None
    assert met.asked == []
    wall.t = NOW + 2 * HOUR
    assert weather(client, bob, soon["id"]) is None
    assert met.asked == []
    # Two minutes on, the later one is in the window.
    wall.t = NOW + 2 * MINUTE
    weather(client, bob, later["id"])
    assert len(met.asked) == 1


def test_none_past_met_norways_single_hours(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    met = FakeMet([answer_at(this_hour(NOW))])
    client = _app(database, pusher, wall, met)
    ada = signed_up(client, "ada")
    # In the window, past the 30 hours MET Norway gave one by one.
    run = made(client, ada, starts_in=WINDOW - HOUR)
    assert weather(client, ada, run["id"]) is None
    assert len(met.asked) == 1


def test_an_old_answer_when_met_norway_stops_answering(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    made_at = NOW - HOUR
    met = FakeMet(
        [
            answer_made(this_hour(NOW), made_at),
            WeatherUnavailable("timed out"),
            WeatherUnavailable("timed out"),
        ]
    )
    client = _app(database, pusher, wall, met)
    ada = signed_up(client, "ada")
    run = made(client, ada, starts_in=DAY)
    assert weather(client, ada, run["id"])["stale"] is False
    # Past its Expires, MET Norway is asked again and does not answer.
    wall.t = NOW + HOUR + MINUTE
    again = weather(client, ada, run["id"])
    assert again["stale"] is True
    assert again["temperature_c"] == 34.0
    assert len(met.asked) == 2
    # Half a minute on, the place is in its pause: the old answer, no call.
    wall.t = NOW + HOUR + MINUTE + 30 * SECOND
    assert weather(client, ada, run["id"])["stale"] is True
    assert len(met.asked) == 2
    # More than 6 hours after MET Norway made it: no weather (N5).
    wall.t = made_at + MAX_STALE + MINUTE
    assert weather(client, ada, run["id"]) is None
    assert len(met.asked) == 3


def _silent() -> FakeMet:
    return FakeMet([WeatherUnavailable("timed out")])


# Each test builds its own transport (N3): a rerun starts from scratch.
@pytest.mark.parametrize("make", [_silent, Broken])
def test_null_and_never_a_500_without_a_place_in_the_logs(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
    make: Callable[[], Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    client = _app(database, pusher, wall, make())
    ada = signed_up(client, "ada")
    run = made(client, ada, starts_in=DAY)
    with caplog.at_level(logging.DEBUG):
        assert weather(client, ada, run["id"]) is None
    assert caplog.records
    for place in (*TRENTO, *ROUNDED):
        assert str(place) not in caplog.text


def test_an_app_without_met_norway_never_has_weather(
    database: Database,  # noqa: F811
    pusher: Pusher,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    client = _app(database, pusher, wall, None)
    ada = signed_up(client, "ada")
    run = made(client, ada, starts_in=DAY)
    assert weather(client, ada, run["id"]) is None
