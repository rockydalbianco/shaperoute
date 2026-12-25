"""The pause after MET Norway fails (TASK-616, N1 of the review of #2360):
a place that failed is not asked again for FAIL_PAUSE, or for its 429 or
503's Retry-After (seconds or an HTTP date) within MAX_PAUSE; in the pause
the last answer kept is given as stale, without a call. A fresh answer kept
is never hidden by a pause, the pause is by rounded place, no coordinate is
logged; and without failures the ski resorts and the posts' weather ask MET
Norway exactly as before. MET Norway here is a fake, never the network."""

from __future__ import annotations

import logging
import urllib.request
from datetime import datetime, timedelta

import pytest
from test_resort_weather import NOON, Clock, FakeMet, _http_error, fresh

from shaperoute_api import resort_weather
from shaperoute_api.resort_weather import (
    FAIL_PAUSE,
    MAX_PAUSE,
    Answer,
    MetTransport,
    ResortWeather,
    WeatherUnavailable,
    pause_of,
)

SECOND = timedelta(seconds=1)
MINUTE = timedelta(minutes=1)
PLACE = (46.55, 11.75)
SINCE = "Fri, 06 Nov 2026 11:31:07 GMT"


def _http_date(when: datetime) -> str:
    return when.strftime("%a, %d %b %Y %H:%M:%S GMT")


# --- How long ---


def test_the_pause_is_a_minute_without_a_retry_after() -> None:
    assert FAIL_PAUSE == timedelta(seconds=60)
    assert MAX_PAUSE == timedelta(minutes=10)
    for unread in (None, "", "  ", "soon", "-5", "1.5", "Fri, 99 Nov 2026"):
        assert pause_of(unread, NOON) == FAIL_PAUSE


def test_the_retry_after_in_seconds_within_the_bounds() -> None:
    assert pause_of("120", NOON) == timedelta(seconds=120)
    assert pause_of(" 300 ", NOON) == timedelta(seconds=300)
    # Never shorter than the pause of any failure, never longer than MAX_PAUSE.
    assert pause_of("0", NOON) == FAIL_PAUSE
    assert pause_of("5", NOON) == FAIL_PAUSE
    assert pause_of("3600", NOON) == MAX_PAUSE
    assert pause_of("9" * 400, NOON) == MAX_PAUSE


def test_the_retry_after_as_an_http_date() -> None:
    assert pause_of(_http_date(NOON + 3 * MINUTE), NOON) == 3 * MINUTE
    assert pause_of(_http_date(NOON - MINUTE), NOON) == FAIL_PAUSE
    assert pause_of(_http_date(NOON + timedelta(hours=2)), NOON) == MAX_PAUSE


def test_the_transport_gives_the_retry_after_of_429_and_503(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    raised: list[Exception] = [
        _http_error(429, {"Retry-After": "120"}),
        _http_error(503, {"Retry-After": _http_date(NOON)}),
        _http_error(500, {"Retry-After": "120"}),
        _http_error(429, {}),
    ]

    def urlopen(request: urllib.request.Request, timeout: float) -> None:
        raise raised.pop(0)

    monkeypatch.setattr(resort_weather.urllib.request, "urlopen", urlopen)
    met = MetTransport()
    seen: list[str | None] = []
    for _ in range(4):
        with pytest.raises(WeatherUnavailable) as caught:
            met.get(*PLACE, None, None)
        seen.append(caught.value.retry_after)
    assert seen == ["120", _http_date(NOON), None, None]
    # Created as before, a failure has no Retry-After.
    assert WeatherUnavailable("timed out").retry_after is None
    assert str(WeatherUnavailable("timed out")) == "timed out"
    assert not raised


# --- The pause ---


def test_nothing_kept_no_call_in_the_pause_then_asked_again() -> None:
    clock = Clock()
    met = FakeMet([WeatherUnavailable("timed out"), WeatherUnavailable("timed out")])
    weather = ResortWeather(met, now=clock)
    with pytest.raises(WeatherUnavailable):
        weather.forecasts(*PLACE, [None])
    # In the pause: unavailable at once, MET Norway is not asked.
    clock.at = NOON + 59 * SECOND
    with pytest.raises(WeatherUnavailable, match="not asked again"):
        weather.forecasts(*PLACE, [None])
    with pytest.raises(WeatherUnavailable):
        weather.series(*PLACE)
    assert len(met.asked) == 1
    # Past it, asked again; failing again, another pause.
    clock.at = NOON + FAIL_PAUSE
    with pytest.raises(WeatherUnavailable):
        weather.forecasts(*PLACE, [None])
    assert len(met.asked) == 2
    clock.at = NOON + FAIL_PAUSE + 30 * SECOND
    with pytest.raises(WeatherUnavailable):
        weather.forecasts(*PLACE, [None])
    assert len(met.asked) == 2
    # Back: an answer, and the pause is gone.
    clock.at = NOON + 2 * FAIL_PAUSE
    _, stale = weather.forecasts(*PLACE, [None])
    assert not stale
    assert len(met.asked) == 3


def test_a_429_is_followed_for_its_retry_after() -> None:
    clock = Clock()
    busy = WeatherUnavailable("MET Norway answered 429", retry_after="300")
    met = FakeMet([busy])
    weather = ResortWeather(met, now=clock)
    with pytest.raises(WeatherUnavailable):
        weather.series(*PLACE)
    clock.at = NOON + 299 * SECOND
    with pytest.raises(WeatherUnavailable):
        weather.series(*PLACE)
    assert len(met.asked) == 1
    clock.at = NOON + 300 * SECOND
    weather.series(*PLACE)
    assert len(met.asked) == 2


def test_in_the_pause_the_old_answer_kept_without_a_call() -> None:
    clock = Clock()
    met = FakeMet([fresh(), WeatherUnavailable("timed out")])
    weather = ResortWeather(met, now=clock)
    weather.forecasts(*PLACE, [2500])
    # Past its Expires (12:50), MET Norway fails: the old answer, stale.
    clock.at = NOON + timedelta(minutes=31)
    _, stale = weather.forecasts(*PLACE, [2500])
    assert stale
    clock.at += 30 * SECOND
    kept, stale = weather.forecasts(*PLACE, [2500])
    assert stale and kept[0].hours
    assert len(met.asked) == 2


def test_a_pause_never_hides_a_fresh_answer_kept() -> None:
    clock = Clock()
    met = FakeMet([fresh()])
    weather = ResortWeather(met, now=clock)
    weather.forecasts(*PLACE, [None])
    # A pause for the same place, as a failure from another thread would
    # leave it: the answer kept is still before its Expires.
    weather._paused[(*PLACE, None)] = NOON + MAX_PAUSE
    clock.at = NOON + 5 * MINUTE
    _, stale = weather.forecasts(*PLACE, [None])
    assert not stale
    assert len(met.asked) == 1


def test_the_pause_is_by_rounded_place() -> None:
    clock = Clock()
    met = FakeMet([WeatherUnavailable("timed out")])
    weather = ResortWeather(met, now=clock)
    with pytest.raises(WeatherUnavailable):
        weather.series(46.067121, 11.121491)
    # The same place once rounded: in the pause, no call.
    with pytest.raises(WeatherUnavailable):
        weather.series(46.067124, 11.121488)
    assert met.asked == [(46.0671, 11.1215, None, None)]
    # Another place, or another altitude, is asked.
    weather.series(46.08, 11.12)
    weather.forecasts(46.067121, 11.121491, [2500])
    assert met.asked[1:] == [(46.08, 11.12, None, None), (46.0671, 11.1215, 2500, None)]


def test_no_coordinate_in_the_logs(caplog: pytest.LogCaptureFixture) -> None:
    clock = Clock()
    met = FakeMet(
        [fresh(), WeatherUnavailable("timed out"), WeatherUnavailable("timed out")]
    )
    weather = ResortWeather(met, now=clock)
    with caplog.at_level(logging.DEBUG):
        weather.forecasts(*PLACE, [None])
        clock.at = NOON + timedelta(minutes=31)
        weather.forecasts(*PLACE, [None])
        clock.at += 10 * SECOND
        weather.forecasts(*PLACE, [None])
        with pytest.raises(WeatherUnavailable):
            weather.series(46.067121, 11.121491)
        with pytest.raises(WeatherUnavailable):
            weather.series(46.067121, 11.121491)
    assert caplog.records
    for place in ("46.55", "11.75", "46.0671", "11.1215"):
        assert place not in caplog.text


def test_the_paused_places_are_bounded() -> None:
    many = resort_weather.MAX_CACHED + 5
    met = FakeMet([WeatherUnavailable("timed out") for _ in range(many)])
    weather = ResortWeather(met, now=Clock())
    for i in range(many):
        with pytest.raises(WeatherUnavailable):
            weather.series(10.0 + i / 1000, 10.0)
    assert len(weather._paused) == resort_weather.MAX_CACHED


# --- Without failures, as before ---


def test_without_failures_the_same_calls_as_before() -> None:
    """The ski resorts and the posts' weather (both through `forecasts`) and
    the outings (`series`), with MET Norway answering: one call per place
    and altitude until its Expires, then one with If-Modified-Since."""
    clock = Clock()
    met = FakeMet([fresh(), fresh(), Answer(False, None, None, None), fresh()])
    weather = ResortWeather(met, now=clock)
    weather.forecasts(*PLACE, [None, 2500])
    clock.at = NOON + 10 * MINUTE
    weather.forecasts(*PLACE, [None, 2500])
    weather.series(*PLACE)
    assert met.asked == [(*PLACE, None, None), (*PLACE, 2500, None)]
    # Past their Expires (12:50): each asked again, as modified since.
    clock.at = NOON + timedelta(minutes=31)
    kept, stale = weather.forecasts(*PLACE, [None, 2500])
    assert not stale and len(kept) == 2
    assert met.asked[2:] == [(*PLACE, None, SINCE), (*PLACE, 2500, SINCE)]
    assert weather._paused == {}


def test_a_clock_without_failures_never_pauses() -> None:
    clock = Clock()
    met = FakeMet()
    weather = ResortWeather(met, now=clock)
    for minutes in range(0, 180, 31):
        clock.at = NOON + timedelta(minutes=minutes)
        weather.forecasts(*PLACE, [None])
    assert weather._paused == {}
    assert len(met.asked) == len(range(0, 180, 31))
