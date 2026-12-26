"""The weather of a ski resort from MET Norway (TASK-406 part B, ADR-0338).

MET Norway's Locationforecast 2.0 (api.met.no), compact: open data under
CC BY 4.0, free for a commercial app, credited «MET Norway» (the app shows
it, `ATTRIBUTION`). Their terms, kept here:

- the **server** asks, never the phone, saying who it is: `USER_AGENT`, plus
  a contact from SHAPEROUTE_MET_CONTACT when the server has one;
- the position is the **resort's** centre, at most 4 decimals, never the
  user's; the altitude (whole metres) goes with it, so the temperature is
  the one up there and not the model's terrain;
- an answer is kept until its `Expires`, then asked again with
  `If-Modified-Since`: one call per resort and altitude every half hour or
  so, whoever looks.

The fresh snow is an **estimate**, not a snow report: the precipitation of
the hours at or below `SNOW_AT_OR_BELOW_C`, 1 mm of water for 1 cm of snow.
When MET Norway does not answer within `TIMEOUT_S`, the last answer kept is
given as stale; without one, WeatherUnavailable.

Since TASK-549 part B (ADR-0433) each altitude also has its next DAYS days,
on the resort's clock (its longitude, an hour every 15°): the lowest and the
highest temperature, the precipitation and the fresh snow, the same estimate
counted over the hours and, after the first two days, over the six-hour
steps MET Norway gives there. The same answer, no other call. In the tests the transport
is a fake: no network, the same answers every time.

Since TASK-616 (N1 of the review of #2360): after MET Norway fails for a
place, `series` (the outings' page, asked at each view) does not ask it
again for `FAIL_PAUSE`, or for as long as its 429 or 503 says in
`Retry-After` (seconds or an HTTP date), within `MAX_PAUSE`, counted from
the end of the failed call; the longer pause wins. In the pause it gives the
last answer kept as stale, without a call; without one, WeatherUnavailable
at once. `forecasts` (the ski resorts' page and the posts' weather, asked
once) never obeys a pause and asks as before. A fresh answer kept is never
hidden by a pause. The pause is by place as the cache keys it (already
rounded), never by who asks. Views that arrive together before the first
failure has ended still ask once each.
"""

from __future__ import annotations

import http.client
import json
import logging
import os
import threading
import urllib.error
import urllib.request
from collections import Counter
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from email.utils import parsedate_to_datetime
from typing import Any, Protocol
from urllib.parse import urlencode

log = logging.getLogger(__name__)

API_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact"
CONTACT_VARIABLE = "SHAPEROUTE_MET_CONTACT"
USER_AGENT = "MuW/1.0 (https://getmuw.app)"
ATTRIBUTION = "MET Norway"
# Short: a slow answer must not hold the API's worker.
TIMEOUT_S = 4.0
# MET Norway refuses positions with more decimals.
DECIMALS = 4
HOURS = 24
# The days of the forecast by day; MET Norway's compact answer has nine or so.
DAYS = 7
SNOW_AT_OR_BELOW_C = 0.5
CM_OF_SNOW_PER_MM = 1.0
# An answer without Expires, or with a strange one, is kept within these.
DEFAULT_KEEP = timedelta(minutes=30)
MIN_KEEP = timedelta(minutes=1)
MAX_KEEP = timedelta(hours=6)
# Places and altitudes kept, at most; the oldest asked go first.
MAX_CACHED = 4000
# After MET Norway fails for a place, it is not asked again for this long;
# a Retry-After (429, 503) is followed within FAIL_PAUSE and MAX_PAUSE.
FAIL_PAUSE = timedelta(seconds=60)
MAX_PAUSE = timedelta(minutes=10)
MAX_BODY_BYTES = 2_000_000


class WeatherUnavailable(RuntimeError):
    """MET Norway did not answer, or not in a way that can be read.
    `retry_after` is its Retry-After header, as it came, with a 429 or a 503."""

    def __init__(self, message: str = "", retry_after: str | None = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


@dataclass(frozen=True)
class Answer:
    """What MET Norway answered: 200 with a body, or 304 (not modified)."""

    modified: bool
    body: Any
    expires: datetime | None
    last_modified: str | None


class Transport(Protocol):
    def get(
        self,
        lat: float,
        lon: float,
        altitude_m: int | None,
        if_modified_since: str | None,
    ) -> Answer:
        """The compact forecast of one place; WeatherUnavailable if none."""
        ...


class MetTransport:
    """api.met.no over urllib, with the User-Agent and a short timeout."""

    def __init__(self, contact: str | None = None) -> None:
        contact = (contact or "").strip()
        self.user_agent = f"{USER_AGENT} {contact}" if contact else USER_AGENT

    @classmethod
    def from_env(cls) -> MetTransport:
        return cls(os.environ.get(CONTACT_VARIABLE))

    def get(
        self,
        lat: float,
        lon: float,
        altitude_m: int | None,
        if_modified_since: str | None,
    ) -> Answer:
        params: dict[str, str] = {
            "lat": f"{lat:.{DECIMALS}f}",
            "lon": f"{lon:.{DECIMALS}f}",
        }
        if altitude_m is not None:
            params["altitude"] = str(altitude_m)
        headers = {"User-Agent": self.user_agent, "Accept": "application/json"}
        if if_modified_since:
            headers["If-Modified-Since"] = if_modified_since
        request = urllib.request.Request(
            f"{API_URL}?{urlencode(params)}", headers=headers
        )
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:
                data = response.read(MAX_BODY_BYTES + 1)
                expires = response.headers.get("Expires")
                last_modified = response.headers.get("Last-Modified")
        except urllib.error.HTTPError as exc:
            if exc.code == 304:
                return Answer(
                    False,
                    None,
                    _http_date(exc.headers.get("Expires")),
                    exc.headers.get("Last-Modified") or if_modified_since,
                )
            retry_after = None
            if exc.code in (429, 503) and exc.headers is not None:
                retry_after = exc.headers.get("Retry-After")
            raise WeatherUnavailable(
                f"MET Norway answered {exc.code}", retry_after=retry_after
            ) from exc
        except (OSError, ValueError, http.client.HTTPException) as exc:
            raise WeatherUnavailable(f"MET Norway did not answer: {exc}") from exc
        if len(data) > MAX_BODY_BYTES:
            raise WeatherUnavailable("MET Norway's answer is too large")
        try:
            body = json.loads(data)
        except ValueError as exc:
            raise WeatherUnavailable("MET Norway's answer is not JSON") from exc
        return Answer(True, body, _http_date(expires), last_modified)


def _http_date(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        when = parsedate_to_datetime(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return when if when.tzinfo else when.replace(tzinfo=UTC)


def pause_of(retry_after: str | None, now: datetime) -> timedelta:
    """How long a place is not asked again after a failure: its Retry-After,
    in seconds or as an HTTP date, within FAIL_PAUSE and MAX_PAUSE;
    FAIL_PAUSE without one, or with one that cannot be read. Never an
    error."""
    pause = FAIL_PAUSE
    value = (retry_after or "").strip()
    try:
        if value.isdigit():
            seconds = int(value)
            pause = (
                MAX_PAUSE
                if seconds >= MAX_PAUSE.total_seconds()
                else timedelta(seconds=seconds)
            )
        elif value:
            when = _http_date(value)
            if when is not None:
                pause = when - now
    except (ValueError, OverflowError):
        # «1²» is a digit for isdigit() and not for int(); a number of
        # thousands of digits, or a date past datetime's years.
        pause = FAIL_PAUSE
    return min(max(pause, FAIL_PAUSE), MAX_PAUSE)


@dataclass(frozen=True)
class Hour:
    """One hour of the forecast, from `time` to an hour later."""

    time: datetime
    temperature_c: float | None
    wind_ms: float | None
    symbol: str | None
    precipitation_mm: float | None


@dataclass(frozen=True)
class Step:
    """A step of the forecast by day: an hour, or six hours where MET Norway
    gives no single hours. `low_c` and `high_c` are the step's lowest and
    highest temperature: the instant one for an hour."""

    time: datetime
    hours: int
    temperature_c: float | None
    low_c: float | None
    high_c: float | None
    symbol: str | None
    precipitation_mm: float | None


@dataclass(frozen=True)
class Series:
    """The hourly forecast of one place and altitude, as MET Norway gave it,
    and the six-hour steps after its hours (`sixes`)."""

    updated_at: datetime | None
    hours: tuple[Hour, ...]
    sixes: tuple[Step, ...] = ()


@dataclass(frozen=True)
class Day:
    """A day of the forecast, on the resort's clock."""

    day: date
    low_c: float | None
    high_c: float | None
    symbol: str | None
    """The most frequent of its steps, the daytime ones first."""
    precipitation_mm: float
    fresh_snow_cm: float


@dataclass(frozen=True)
class Forecast:
    """The next HOURS hours of one altitude, from the hour now in."""

    altitude_m: int | None
    updated_at: datetime | None
    hours: list[Hour]
    fresh_snow_cm: float
    days: list[Day] = field(default_factory=list)


def series_of(body: Any) -> Series:
    """The hours of a compact answer that have their own hour (the first two
    days or so; later MET Norway gives six hours at a time, left out)."""
    if not isinstance(body, Mapping):
        raise WeatherUnavailable("MET Norway's answer is not an object")
    props = body.get("properties")
    timeseries = props.get("timeseries") if isinstance(props, Mapping) else None
    if not isinstance(timeseries, list):
        raise WeatherUnavailable("MET Norway's answer has no timeseries")
    meta = props.get("meta") if isinstance(props, Mapping) else None
    updated = meta.get("updated_at") if isinstance(meta, Mapping) else None
    hours: list[Hour] = []
    sixes: list[Step] = []
    for step in timeseries:
        hour = _hour(step)
        if hour is not None:
            hours.append(hour)
            continue
        six = _six(step)
        if six is not None:
            sixes.append(six)
    return Series(
        _iso(updated),
        tuple(sorted(hours, key=lambda h: h.time)),
        tuple(sorted(sixes, key=lambda s: s.time)),
    )


def _six(step: object) -> Step | None:
    """A step with only `next_6_hours`; None for anything else."""
    if not isinstance(step, Mapping):
        return None
    when = _iso(step.get("time"))
    data = step.get("data")
    if when is None or not isinstance(data, Mapping):
        return None
    six = data.get("next_6_hours")
    if not isinstance(six, Mapping):
        return None
    details = _details(six)
    instant = _number(_details(data.get("instant")).get("air_temperature"))
    low = _number(details.get("air_temperature_min"))
    high = _number(details.get("air_temperature_max"))
    summary = six.get("summary")
    symbol = summary.get("symbol_code") if isinstance(summary, Mapping) else None
    return Step(
        time=when,
        hours=6,
        temperature_c=instant,
        low_c=low if low is not None else instant,
        high_c=high if high is not None else instant,
        symbol=symbol if isinstance(symbol, str) else None,
        precipitation_mm=_number(details.get("precipitation_amount")),
    )


def _hour(step: object) -> Hour | None:
    if not isinstance(step, Mapping):
        return None
    when = _iso(step.get("time"))
    data = step.get("data")
    if when is None or not isinstance(data, Mapping):
        return None
    next_hour = data.get("next_1_hours")
    if not isinstance(next_hour, Mapping):
        return None
    instant = _details(data.get("instant"))
    summary = next_hour.get("summary")
    symbol = summary.get("symbol_code") if isinstance(summary, Mapping) else None
    return Hour(
        time=when,
        temperature_c=_number(instant.get("air_temperature")),
        wind_ms=_number(instant.get("wind_speed")),
        symbol=symbol if isinstance(symbol, str) else None,
        precipitation_mm=_number(_details(next_hour).get("precipitation_amount")),
    )


def _details(value: object) -> Mapping[str, Any]:
    details = value.get("details") if isinstance(value, Mapping) else None
    return details if isinstance(details, Mapping) else {}


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _iso(value: object) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        when = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return when if when.tzinfo else when.replace(tzinfo=UTC)


def _snow_mm(steps: Sequence[Hour | Step]) -> float:
    """The precipitation of the steps at or below SNOW_AT_OR_BELOW_C."""
    return sum(
        s.precipitation_mm
        for s in steps
        if s.precipitation_mm is not None
        and s.temperature_c is not None
        and s.temperature_c <= SNOW_AT_OR_BELOW_C
    )


def utc_offset_of(lon: float) -> timedelta:
    """The resort's clock from its longitude: an hour every 15°. Close
    enough to say which day an hour is in, without a time zone database."""
    return timedelta(hours=round(lon / 15))


def days_of(series: Series, now: datetime, offset: timedelta) -> list[Day]:
    """The DAYS days from the one `now` is in, on the clock `offset` from
    UTC: every hour from the one now in, then the six-hour steps after the
    last hour. A day with no step is left out."""
    start = now - timedelta(hours=1)
    steps: list[Step] = [
        Step(
            time=h.time,
            hours=1,
            temperature_c=h.temperature_c,
            low_c=h.temperature_c,
            high_c=h.temperature_c,
            symbol=h.symbol,
            precipitation_mm=h.precipitation_mm,
        )
        for h in series.hours
        if h.time > start
    ]
    last = steps[-1].time if steps else start
    steps += [s for s in series.sixes if s.time > last]
    first = (now + offset).date()
    by_day: dict[date, list[Step]] = {}
    for step in steps:
        day = (step.time + offset).date()
        if (day - first).days < DAYS:
            by_day.setdefault(day, []).append(step)
    days: list[Day] = []
    for day in sorted(by_day):
        mine = by_day[day]
        lows = [s.low_c for s in mine if s.low_c is not None]
        highs = [s.high_c for s in mine if s.high_c is not None]
        rain = [s.precipitation_mm for s in mine if s.precipitation_mm is not None]
        daytime = [
            s.symbol for s in mine if s.symbol and 8 <= (s.time + offset).hour < 18
        ]
        symbols = daytime or [s.symbol for s in mine if s.symbol]
        days.append(
            Day(
                day=day,
                low_c=min(lows) if lows else None,
                high_c=max(highs) if highs else None,
                symbol=Counter(symbols).most_common(1)[0][0] if symbols else None,
                precipitation_mm=round(sum(rain), 1),
                fresh_snow_cm=round(_snow_mm(mine) * CM_OF_SNOW_PER_MM, 1),
            )
        )
    return days


def forecast_of(
    series: Series,
    altitude_m: int | None,
    now: datetime,
    offset: timedelta = timedelta(0),
) -> Forecast:
    """The HOURS hours from the one `now` is in and their fresh snow, and
    the DAYS days on the clock `offset` from UTC."""
    start = now - timedelta(hours=1)
    hours = [h for h in series.hours if h.time > start][:HOURS]
    return Forecast(
        altitude_m=altitude_m,
        updated_at=series.updated_at,
        hours=hours,
        fresh_snow_cm=round(_snow_mm(hours) * CM_OF_SNOW_PER_MM, 1),
        days=days_of(series, now, offset),
    )


@dataclass
class _Kept:
    series: Series
    expires: datetime
    last_modified: str | None


Key = tuple[float, float, int | None]


class ResortWeather:
    """The forecasts asked of MET Norway, kept until they expire."""

    def __init__(
        self,
        transport: Transport,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self.transport = transport
        self.now = now
        self._kept: dict[Key, _Kept] = {}
        # Until when each place that failed is not asked again (N1).
        self._paused: dict[Key, datetime] = {}
        self._lock = threading.Lock()

    def forecasts(
        self, lat: float, lon: float, altitudes: Sequence[int | None]
    ) -> tuple[list[Forecast], bool]:
        """The forecast of each altitude of one place, and whether one of
        them is an old answer kept because MET Norway did not answer."""
        lat, lon = round(lat, DECIMALS), round(lon, DECIMALS)
        now = self.now()
        out: list[Forecast] = []
        stale = False
        for altitude in altitudes:
            # Asked once (a post) or by a public page: never paused.
            series, old = self._series((lat, lon, altitude), now, paused=False)
            stale = stale or old
            out.append(forecast_of(series, altitude, now, utc_offset_of(lon)))
        return out, stale

    def series(
        self, lat: float, lon: float, altitude: int | None = None
    ) -> tuple[Series, bool]:
        """Every hour MET Norway gives for one place, from the same cache as
        `forecasts`, and whether it is an old answer kept because MET Norway
        did not answer (the weather of a group outing, TASK-616: up to 48
        hours ahead, past the HOURS of a forecast). WeatherUnavailable
        without any answer.

        It rounds only to the DECIMALS MET Norway takes: a caller that owes
        a rounder place to the privacy (the outings, about 1 km) rounds it
        before. After a failure here it obeys the pause (N1)."""
        lat, lon = round(lat, DECIMALS), round(lon, DECIMALS)
        return self._series((lat, lon, altitude), self.now(), paused=True)

    def _series(self, key: Key, now: datetime, paused: bool) -> tuple[Series, bool]:
        """The series of `key`; with `paused`, not asked while its pause
        lasts."""
        with self._lock:
            kept = self._kept.get(key)
            until = self._paused.get(key)
        if kept is not None and now < kept.expires:
            return kept.series, False
        if paused and until is not None and now < until:
            # MET Norway failed here a moment ago: not asked again yet.
            if kept is None:
                raise WeatherUnavailable("MET Norway is not asked again yet")
            return kept.series, True
        lat, lon, altitude = key
        try:
            answer = self.transport.get(
                lat, lon, altitude, kept.last_modified if kept else None
            )
            if answer.modified:
                series = series_of(answer.body)
            elif kept is not None:
                series = kept.series
            else:
                raise WeatherUnavailable("MET Norway answered 304 to a first ask")
        except WeatherUnavailable as exc:
            # Counted from the end of the call, which may have taken
            # TIMEOUT_S or more.
            failed = self.now()
            end = failed + pause_of(exc.retry_after, failed)
            with self._lock:
                latest = self._kept.get(key)
                if (
                    latest is not None
                    and latest is not kept
                    and failed < latest.expires
                ):
                    # Another request was answered meanwhile: its answer.
                    return latest.series, False
                # The longer pause wins: a timeout never shortens a
                # Retry-After written by another request.
                end = max(end, self._paused.pop(key, end))
                self._paused[key] = end
                while len(self._paused) > MAX_CACHED:
                    del self._paused[next(iter(self._paused))]
            log.info(
                "MET Norway: not asked again here for %d s",
                (end - failed).total_seconds(),
            )
            if latest is not None:
                kept = latest
            if kept is None:
                raise
            log.warning("MET Norway: %s; the last forecast kept is given", exc)
            return kept.series, True
        fresh = _Kept(series, _keep_until(answer.expires, now), answer.last_modified)
        with self._lock:
            self._paused.pop(key, None)
            self._kept.pop(key, None)
            self._kept[key] = fresh
            while len(self._kept) > MAX_CACHED:
                del self._kept[next(iter(self._kept))]
        return series, False


def _keep_until(expires: datetime | None, now: datetime) -> datetime:
    if expires is None:
        return now + DEFAULT_KEEP
    return min(max(expires, now + MIN_KEEP), now + MAX_KEEP)
