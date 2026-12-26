"""The weather of a group outing (TASK-616, ADR-0477): in the WINDOW
before its start, MET Norway's forecast for the hour of the meeting, at the
meeting point.

GET /group-runs/{id}/weather, for every page of a group run or a group's
outing (the user's choice D4). Who asks must see it, as GET /group-runs/{id}
says (group_runs.seen_sql, with what the app reads, X-MuW-Reads): the
condition is in the WHERE of the one query that reads the meeting point and
the time, so one not seen and one that does not exist get the same 404.

What goes to MET Norway, as the «Privacy» says (choice D5): the meeting
point rounded to DECIMALS (about 1 km), without an altitude, never a name
nor who goes. The cache is the one of the weather of the runs
(run_weather.weather_of_app: the same transport, User-Agent and Expires),
by rounded place, never by who asks: two outings near each other and the
posts near them share one call. No log carries a coordinate.

`weather` is null outside the WINDOW, once started or cancelled, when MET
Norway has no single hour holding the meeting time (its steps of six hours
have no wind), when it answers nothing and nothing is kept, and in an app
without MET Norway (the tests, unless they give a fake): never a 500 for
the weather. An old answer kept because MET Norway does not answer comes
with `stale`, up to MAX_STALE after MET Norway made it (the user's choice
N5, 2026-12-18): older, or without its time, `weather` is null. Only numbers
and their source: never a word on whether to go.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI
from pydantic import BaseModel

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.group_runs import NO_GROUP_RUN, NOT_FOUND, seen_sql
from shaperoute_api.reads import Reads, Shown
from shaperoute_api.resort_weather import (
    ATTRIBUTION,
    Hour,
    ResortWeather,
    WeatherUnavailable,
)
from shaperoute_api.run_weather import DECIMALS, weather_of, weather_of_app

log = logging.getLogger(__name__)

# From this long before the start until the start (the proposal approved on
# 2026-12-12; the app says so before, the user's choice D2).
WINDOW = timedelta(hours=48)
# An old answer, kept while MET Norway does not answer, is shown up to this
# long after MET Norway made it (N5).
MAX_STALE = timedelta(hours=6)
# Beyond this an hour's rain is not read.
MAX_RAIN_MM = 500.0


class OutingWeatherBody(BaseModel):
    """MET Norway's hour that holds the meeting time (the app's example
    comes with part B, packages/shared-types/fixtures/outing-weather.json)."""

    at: datetime
    """The hour of the forecast, from `at` to an hour later."""
    temperature_c: float
    """The air, to the tenth."""
    symbol: str | None = None
    """MET Norway's symbol_code ("clearsky_day", "lightrain"…)."""
    wind_ms: float | None = None
    """The wind, metres a second, to the tenth."""
    precipitation_mm: float | None = None
    """The rain (or snow, as water) of that hour, to the tenth."""
    updated_at: datetime | None = None
    """When MET Norway made the forecast."""
    stale: bool = False
    """An old answer, kept because MET Norway is not answering now."""


class OutingWeatherAnswerBody(BaseModel):
    """GET /group-runs/{id}/weather."""

    weather: OutingWeatherBody | None
    source: str = ATTRIBUTION
    """Who to credit, on the card (the user's choice D3)."""


def in_window(starts_at: datetime, now: datetime) -> bool:
    """Whether the forecast is shown now: from WINDOW before the start."""
    return starts_at - WINDOW <= now < starts_at


def hour_at(hours: tuple[Hour, ...] | list[Hour], when: datetime) -> Hour | None:
    """MET Norway's single hour that holds `when`; none past its hours."""
    for hour in hours:
        if hour.time <= when < hour.time + timedelta(hours=1):
            return hour
    return None


def body_of(
    hour: Hour, updated_at: datetime | None, stale: bool
) -> OutingWeatherBody | None:
    """What the card shows of an hour; none without a temperature to show.
    The same bounds as the weather of a post (run_weather.weather_of)."""
    kept = weather_of(hour)
    if kept is None:
        return None
    rain = hour.precipitation_mm
    if rain is not None and not 0 <= rain <= MAX_RAIN_MM:
        rain = None
    return OutingWeatherBody(
        at=hour.time,
        temperature_c=kept.temperature_c,
        symbol=kept.symbol,
        wind_ms=kept.wind_ms,
        precipitation_mm=None if rain is None else round(rain, 1),
        updated_at=updated_at,
        stale=stale,
    )


def too_old(updated_at: datetime | None, now: datetime) -> bool:
    """Whether an old answer kept is no longer shown (N5)."""
    return updated_at is None or now - updated_at > MAX_STALE


def forecast_at(
    weather: ResortWeather,
    lat: float,
    lon: float,
    starts_at: datetime,
    now: datetime,
) -> OutingWeatherBody | None:
    """The forecast of the meeting, from MET Norway or its cache; none when
    it cannot be had, or kept too long. The place, rounded here, is never
    logged."""
    try:
        series, stale = weather.series(round(lat, DECIMALS), round(lon, DECIMALS))
    except WeatherUnavailable as exc:
        log.info("MET Norway: %s; the outing has no weather", exc)
        return None
    except Exception as exc:  # noqa: BLE001 - the page never fails for it.
        log.warning("the weather of an outing failed: %s", type(exc).__name__)
        return None
    if stale and too_old(series.updated_at, now):
        return None
    hour = hour_at(series.hours, starts_at)
    return None if hour is None else body_of(hour, series.updated_at, stale)


class OutingWeather:
    """The outings' side: who sees which, on the accounts' clock."""

    def __init__(self, accounts: Accounts) -> None:
        self.database = accounts.database
        self.now = accounts.now

    def meeting(
        self, viewer_id: int, group_run_id: UUID, reads: Reads
    ) -> dict[str, Any]:
        """The meeting of a group run the viewer sees: its time, whether it
        is cancelled, its point. 404 when not seen or not there."""
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT g.starts_at, g.cancelled_at IS NOT NULL AS cancelled,"
                " ST_Y(g.start::geometry) AS lat, ST_X(g.start::geometry) AS lon"
                " FROM group_runs g"
                f" WHERE g.id = %(id)s AND {seen_sql('%(viewer)s')}"
                f" AND {reads.routes_sql('g.activity', 'g.line IS NOT NULL')}",
                {"id": group_run_id, "viewer": viewer_id},
            ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP_RUN)
        return dict(row)

    def weather(
        self,
        viewer_id: int,
        group_run_id: UUID,
        reads: Reads,
        met: ResortWeather | None,
    ) -> OutingWeatherAnswerBody:
        meeting = self.meeting(viewer_id, group_run_id, reads)
        starts_at: datetime = meeting["starts_at"]
        now = self.now()
        if met is None or meeting["cancelled"] or not in_window(starts_at, now):
            return OutingWeatherAnswerBody(weather=None)
        found = forecast_at(met, meeting["lat"], meeting["lon"], starts_at, now)
        return OutingWeatherAnswerBody(weather=found)


def outing_weather_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> OutingWeather:
    return OutingWeather(accounts)


Them = Annotated[OutingWeather, Depends(outing_weather_of)]
Me = Annotated[UserBody, Depends(current_user)]
Met = Annotated[ResortWeather | None, Depends(weather_of_app)]


def outing_weather_routes() -> APIRouter:
    router = APIRouter(tags=["group runs"], responses=ACCOUNT_ERRORS)

    @router.get("/group-runs/{group_run_id}/weather", responses=NOT_FOUND)
    def outing_weather(
        group_run_id: UUID, outings: Them, user: Me, reads: Shown, met: Met
    ) -> OutingWeatherAnswerBody:
        return outings.weather(user.id, group_run_id, reads, met)

    return router


def install_outing_weather(app: FastAPI) -> None:
    """The route; the weather itself is MET Norway's of the runs
    (install_run_weather), without which `weather` is always null."""
    app.include_router(outing_weather_routes())
