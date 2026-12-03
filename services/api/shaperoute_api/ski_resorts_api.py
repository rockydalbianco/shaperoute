"""GET /ski-resorts: the ski resorts of the world, by name or near a
position, and GET /ski-resorts/{id}: one of them (TASK-406 part A,
ADR-0338, migration 0054). GET /ski-resorts/{id}/weather: its weather from
MET Norway, at the base and at the top (part B, resort_weather.py).

The resorts are the same for everyone and carry no user data, so no account
is needed; the API key is asked as on every path (access.py). A position
asked for stays out of the access log, as every query string
(access_log.hide_query_strings).

Since TASK-549 part B (ADR-0433) the weather has its next 7 days too, and
three routes of a resort read the asker's own days, with the token: `mine`
(ski_resort_mine.py), `lines` (ski_resort_lines.py) and `board`
(ski_resort_board.py), on the lifts and pistes of the ski tiles in
`cache_dir` (ski_extract.py).

Since TASK-549 part C (ADR-0433, migration 0099): GET /ski-resorts/{id}/icon,
the icon of the resort's own website, fetched by hand (resort_icons.py), and
`icon_url` on a resort that has one. Both only while SHAPEROUTE_RESORT_ICONS
is on: off, or not set, no resort has `icon_url` and every icon is a 404.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from datetime import date, datetime
from pathlib import Path as FilePath
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Path, Query, Response
from pydantic import BaseModel, Field

from shaperoute_api.accounts import ACCOUNT_ERRORS, Accounts, accounts_of
from shaperoute_api.resort_weather import (
    ATTRIBUTION,
    Day,
    Forecast,
    MetTransport,
    ResortWeather,
    WeatherUnavailable,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_resorts import (
    MAX_FOUND,
    Resort,
    icon_of,
    resort_of,
    resorts_named,
    resorts_near,
)

NO_RESORT = "No ski resort with this id."
NAME_OR_PLACE = "Ask by name (q) or by place (lat and lon)."
NO_WEATHER = "The weather is not available now; try again later."
NO_ICON = "This ski resort has no icon."

# On ("1", "true", "on"): the resorts' icons are shown (TASK-549 C). Off by
# default: an icon is a mark of the resort's, shown with the user's choice.
ICONS_VARIABLE = "SHAPEROUTE_RESORT_ICONS"
# A week: a new icon has a new `icon_url` (its `v`).
ICON_MAX_AGE_S = 7 * 24 * 3600


def icons_on(environ: Mapping[str, str] = os.environ) -> bool:
    return environ.get(ICONS_VARIABLE, "").strip().lower() in ("1", "true", "on")


class SkiResortBody(BaseModel):
    """A ski resort: packages/shared-types/fixtures/ski-resorts.json (part C)."""

    id: str
    name: str
    country: str | None = Field(description="ISO 3166-1 alpha-2, when known.")
    region: str | None
    lat: float
    lon: float
    bbox: tuple[float, float, float, float] = Field(
        description="south, west, north, east, in degrees."
    )
    lifts: int = Field(ge=0)
    piste_km: float = Field(ge=0, description="The downhill pistes, in km.")
    piste_km_by_difficulty: dict[str, float]
    min_elevation_m: int | None
    max_elevation_m: int | None
    website: str | None
    icon_url: str | None = Field(
        default=None,
        exclude_if=lambda url: url is None,
        description="The path of its icon, with the API key as every path; "
        "absent without one, or while the icons are off (TASK-549 C).",
    )
    away_m: float | None = Field(
        default=None,
        description="How far the resort's centre is, when asked by place.",
    )


class SkiResortsBody(BaseModel):
    resorts: list[SkiResortBody]


class WeatherHourBody(BaseModel):
    time: datetime = Field(description="The hour starts here, UTC.")
    temperature_c: float | None
    wind_ms: float | None
    symbol: str | None = Field(description="MET Norway's symbol_code.")
    precipitation_mm: float | None


class WeatherDayBody(BaseModel):
    day: date = Field(description="On the resort's clock.")
    low_c: float | None
    high_c: float | None
    symbol: str | None = Field(
        description="MET Norway's symbol_code, the day's most frequent."
    )
    precipitation_mm: float = Field(ge=0)
    fresh_snow_cm: float = Field(ge=0, description="An estimate, as fresh_snow_cm.")


class AltitudeWeatherBody(BaseModel):
    altitude_m: int | None = Field(
        description="The altitude asked; null: MET Norway's own terrain."
    )
    updated_at: datetime | None = Field(description="When MET Norway made it.")
    hours: list[WeatherHourBody] = Field(
        description="The next 24 hours, from the one now in."
    )
    fresh_snow_cm: float = Field(ge=0, description="Expected in those hours.")
    snow_estimate: bool = Field(
        default=True,
        description="Always true: fresh_snow_cm is an estimate, not a report.",
    )
    days: list[WeatherDayBody] = Field(
        default_factory=list,
        description="The next 7 days from today, on the resort's clock "
        "(TASK-549 part B).",
    )


class SkiResortWeatherBody(BaseModel):
    """packages/shared-types/fixtures/ski-resort-weather.json (part C)."""

    resort_id: str
    attribution: str = Field(description="To show with it: «MET Norway».")
    stale: bool = Field(
        description="An older forecast, as MET Norway did not answer now."
    )
    base: AltitudeWeatherBody
    top: AltitudeWeatherBody | None = Field(
        description="Null when the resort has one altitude or none."
    )


def _altitude_body(forecast: Forecast) -> AltitudeWeatherBody:
    return AltitudeWeatherBody(
        altitude_m=forecast.altitude_m,
        updated_at=forecast.updated_at,
        hours=[
            WeatherHourBody(
                time=h.time,
                temperature_c=h.temperature_c,
                wind_ms=h.wind_ms,
                symbol=h.symbol,
                precipitation_mm=h.precipitation_mm,
            )
            for h in forecast.hours
        ],
        fresh_snow_cm=forecast.fresh_snow_cm,
        days=[_day_body(day) for day in forecast.days],
    )


def _day_body(day: Day) -> WeatherDayBody:
    return WeatherDayBody(
        day=day.day,
        low_c=day.low_c,
        high_c=day.high_c,
        symbol=day.symbol,
        precipitation_mm=max(day.precipitation_mm, 0.0),
        fresh_snow_cm=max(day.fresh_snow_cm, 0.0),
    )


def altitudes_of(resort: Resort) -> list[int | None]:
    """The base and the top; one when they are the same or one is not
    known; None (MET Norway's terrain) when neither is."""
    known = [
        a for a in (resort.min_elevation_m, resort.max_elevation_m) if a is not None
    ]
    if not known:
        return [None]
    return sorted(set(known))


def icon_url_of(resort: Resort) -> str | None:
    if resort.icon_version is None:
        return None
    return f"/ski-resorts/{resort.id}/icon?v={resort.icon_version}"


def _body(
    resort: Resort, away_m: float | None = None, icons: bool = False
) -> SkiResortBody:
    """`icons`: with `icon_url`, when the switch is on."""
    return SkiResortBody(
        id=resort.id,
        name=resort.name,
        country=resort.country,
        region=resort.region,
        lat=resort.center[0],
        lon=resort.center[1],
        bbox=resort.bbox,
        lifts=resort.lifts,
        piste_km=round(resort.piste_km, 1),
        piste_km_by_difficulty={
            key: round(km, 1) for key, km in resort.piste_km_by_difficulty.items()
        },
        min_elevation_m=resort.min_elevation_m,
        max_elevation_m=resort.max_elevation_m,
        website=resort.website,
        icon_url=icon_url_of(resort) if icons else None,
        away_m=None if away_m is None else round(away_m),
    )


def ski_resorts_routes(weather: ResortWeather, icons: bool = False) -> APIRouter:
    router = APIRouter(tags=["ski resorts"], responses=ACCOUNT_ERRORS)

    @router.get("/ski-resorts", responses={422: {"model": ErrorBody}})
    def ski_resorts(
        accounts: Annotated[Accounts, Depends(accounts_of)],
        q: Annotated[str | None, Query(max_length=60)] = None,
        lat: Annotated[float | None, Query(ge=-90, le=90)] = None,
        lon: Annotated[float | None, Query(ge=-180, le=180)] = None,
        limit: Annotated[int, Query(ge=1, le=MAX_FOUND)] = 20,
    ) -> SkiResortsBody:
        by_name = q is not None and q.strip() != ""
        by_place = lat is not None and lon is not None
        if by_name == by_place:
            raise HTTPException(422, NAME_OR_PLACE)
        with accounts.database.connect() as conn:
            if q is not None and by_name:
                found = [_body(r, icons=icons) for r in resorts_named(conn, q, limit)]
            else:
                assert lat is not None and lon is not None
                found = [
                    _body(f.resort, f.away_m, icons)
                    for f in resorts_near(conn, lat, lon, limit)
                ]
        return SkiResortsBody(resorts=found)

    @router.get("/ski-resorts/{resort_id}", responses={404: {"model": ErrorBody}})
    def ski_resort(
        resort_id: Annotated[str, Path(max_length=80)],
        accounts: Annotated[Accounts, Depends(accounts_of)],
    ) -> SkiResortBody:
        with accounts.database.connect() as conn:
            resort = resort_of(conn, resort_id)
        if resort is None:
            raise HTTPException(404, NO_RESORT)
        return _body(resort, icons=icons)

    @router.get(
        "/ski-resorts/{resort_id}/icon",
        response_class=Response,
        responses={
            200: {"content": {"image/png": {}, "image/jpeg": {}, "image/x-icon": {}}},
            404: {"model": ErrorBody},
        },
    )
    def ski_resort_icon(
        resort_id: Annotated[str, Path(max_length=80)],
        accounts: Annotated[Accounts, Depends(accounts_of)],
    ) -> Response:
        if not icons:
            raise HTTPException(404, NO_ICON)
        with accounts.database.connect() as conn:
            icon = icon_of(conn, resort_id)
            if icon is None and resort_of(conn, resort_id) is None:
                raise HTTPException(404, NO_RESORT)
        if icon is None:
            raise HTTPException(404, NO_ICON)
        return Response(
            content=icon.data,
            media_type=icon.media_type,
            headers={
                "Cache-Control": f"private, max-age={ICON_MAX_AGE_S}",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "default-src 'none'",
            },
        )

    @router.get(
        "/ski-resorts/{resort_id}/weather",
        responses={404: {"model": ErrorBody}, 503: {"model": ErrorBody}},
    )
    def ski_resort_weather(
        resort_id: Annotated[str, Path(max_length=80)],
        accounts: Annotated[Accounts, Depends(accounts_of)],
    ) -> SkiResortWeatherBody:
        with accounts.database.connect() as conn:
            resort = resort_of(conn, resort_id)
        if resort is None:
            raise HTTPException(404, NO_RESORT)
        lat, lon = resort.center
        try:
            forecasts, stale = weather.forecasts(lat, lon, altitudes_of(resort))
        except WeatherUnavailable as exc:
            raise HTTPException(503, NO_WEATHER) from exc
        return SkiResortWeatherBody(
            resort_id=resort.id,
            attribution=ATTRIBUTION,
            stale=stale,
            base=_altitude_body(forecasts[0]),
            top=_altitude_body(forecasts[1]) if len(forecasts) > 1 else None,
        )

    return router


def install_ski_resorts(
    app: FastAPI,
    weather: ResortWeather | None = None,
    cache_dir: FilePath | None = None,
    icons: bool | None = None,
) -> None:
    """The ski resorts' routes; after install_accounts, which sets the
    database and the errors. `weather`: MET Norway's, unless a test gives
    a fake. `cache_dir`: where the ski tiles are (TASK-549 part B); without
    it a resort has no lines, and `mine` counts no pistes and lifts.
    `icons`: the resorts' icons shown (TASK-549 C); None reads
    SHAPEROUTE_RESORT_ICONS."""
    # Here, not at the top: they read NO_RESORT and the bodies of this module.
    from shaperoute_api.ski_resort_board import ski_resort_board_routes
    from shaperoute_api.ski_resort_lines import ski_resort_lines_routes
    from shaperoute_api.ski_resort_mine import ski_resort_mine_routes

    if weather is None:
        weather = ResortWeather(MetTransport.from_env())
    if icons is None:
        icons = icons_on()
    app.include_router(ski_resorts_routes(weather, icons))
    app.include_router(ski_resort_mine_routes(cache_dir))
    app.include_router(ski_resort_lines_routes(cache_dir))
    app.include_router(ski_resort_board_routes())
