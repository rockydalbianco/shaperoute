"""The season of a skier (TASK-429 part C1, ADR-0357).

GET /me/ski-season?from=YYYY-MM-DD&to=YYYY-MM-DD: the account's own days of
skiing that began between the two days (both counted, by UTC), and the sums
of their lifts and descents as the phone sent them (`ski_parts` of the
run's figures, TASK-424 part C2b, ski_day_parts.py). Only the asker's own
days, only numbers. A day saved before the parts counts as a day, nothing
more (the user's choice of 2026-11-10).

Since TASK-549 part A (ADR-0433) the season also says where: `resorts`, each
resort of a day of the season (`runs.ski_resort_id`, TASK-406 part D1) with
its centre, its days and the metres skied down there, for the map «where you
skied». A day without a resort counts in the sums, on no resort. The days
one by one are GET /me/ski-days (ski_season_days.py), on the same router.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_day_parts import StoredPartBody, stored_parts

# A season is a winter: asking for more is a mistake.
MAX_SEASON_DAYS = 400
LONG_SEASON = f"A season is at most {MAX_SEASON_DAYS} days."
BACKWARDS = "«to» comes before «from»."


# Of a day's run_stats, the ski queries read only its parts (stored_parts),
# as a `stats` of that one key: the rest (splits, profile) is not sent nor
# parsed (TASK-555 part B). No stats, or none of parts, is {"ski_parts":
# null}, which stored_parts reads as no parts, as it read the whole.
PARTS_COLUMN = "jsonb_build_object('ski_parts', rs.stats -> 'ski_parts') AS stats"


class SkiSeasonResortBody(BaseModel):
    """A resort of the season: one of `SkiSeasonBody.resorts`."""

    id: str
    name: str
    lat: float
    lon: float
    days: int = Field(ge=1)
    """The days of the season there."""
    vertical_m: float = Field(ge=0)
    """The metres skied down there, from the days with parts."""


@dataclass(frozen=True)
class ResortAt:
    """The resort of a day, as the database gives it."""

    id: str
    name: str
    lat: float
    lon: float


def resort_at(row: Mapping[str, Any]) -> ResortAt | None:
    """The day's resort from a row with `resort_id`, `resort_name`,
    `resort_lat`, `resort_lon`; None for a day without one."""
    if row.get("resort_id") is None:
        return None
    return ResortAt(
        id=str(row["resort_id"]),
        name=str(row["resort_name"]),
        lat=float(row["resort_lat"]),
        lon=float(row["resort_lon"]),
    )


def vertical_of(parts: Sequence[StoredPartBody]) -> float:
    """The metres skied down in the parts: their descents' heights."""
    return sum(part.height_m for part in parts if part.kind == "descent")


def season_resorts(
    days: Iterable[tuple[ResortAt | None, Sequence[StoredPartBody]]],
) -> list[SkiSeasonResortBody]:
    """The resorts of `days`, each a resort (or none) and its parts: the most
    days first, then the most metres down, then by name and id."""
    found: dict[str, tuple[ResortAt, int, float]] = {}
    for resort, parts in days:
        if resort is None:
            continue
        _, count, vertical = found.get(resort.id, (resort, 0, 0.0))
        found[resort.id] = (resort, count + 1, vertical + vertical_of(parts))
    rows = sorted(
        found.values(), key=lambda row: (-row[1], -row[2], row[0].name, row[0].id)
    )
    return [
        SkiSeasonResortBody(
            id=resort.id,
            name=resort.name,
            lat=resort.lat,
            lon=resort.lon,
            days=count,
            vertical_m=round(vertical, 1),
        )
        for resort, count, vertical in rows
    ]


class SkiSeasonBody(BaseModel):
    """packages/shared-types/fixtures/ski-season.json."""

    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    days: int = Field(ge=0)
    """Every day of skiing in the season."""
    days_with_parts: int = Field(ge=0)
    """Those whose lifts and descents the phone sent: the sums below are
    theirs."""
    skied_m: float = Field(ge=0)
    """The metres of the descents."""
    vertical_m: float = Field(ge=0)
    """The metres skied down."""
    descents: int = Field(ge=0)
    lifts: int = Field(ge=0)
    top_mps: float | None
    """The fastest descent's top speed; null without one."""
    moving_s: float = Field(ge=0)
    """The time on the move, lifts and descents."""
    resorts: list[SkiSeasonResortBody] = Field(default_factory=list)
    """Where the days were: season_resorts (TASK-549 part A)."""


def season_of(
    from_day: date,
    to_day: date,
    days: Iterable[Sequence[StoredPartBody]],
    resorts: Sequence[SkiSeasonResortBody] = (),
) -> SkiSeasonBody:
    """The sums of `days`, each the parts of one day (none for a day saved
    before them), with the season's `resorts`."""
    count = with_parts = descents = lifts = 0
    skied = vertical = moving = 0.0
    top: float | None = None
    for parts in days:
        count += 1
        if not parts:
            continue
        with_parts += 1
        for part in parts:
            moving += part.moving_s
            if part.kind == "lift":
                lifts += 1
                continue
            descents += 1
            skied += part.metres
            vertical += part.height_m
            if part.top_mps is not None and (top is None or part.top_mps > top):
                top = part.top_mps
    return SkiSeasonBody(
        from_day=from_day,
        to_day=to_day,
        days=count,
        days_with_parts=with_parts,
        skied_m=round(skied, 1),
        vertical_m=round(vertical, 1),
        descents=descents,
        lifts=lifts,
        top_mps=top,
        moving_s=round(moving, 1),
        resorts=list(resorts),
    )


def season_bounds(from_day: date, to_day: date) -> tuple[datetime, datetime]:
    """The first instant of `from_day` and the first after `to_day`, in UTC;
    422 for days backwards or a season too long."""
    if to_day < from_day:
        raise HTTPException(422, BACKWARDS)
    if (to_day - from_day).days + 1 > MAX_SEASON_DAYS:
        raise HTTPException(422, LONG_SEASON)
    since = datetime.combine(from_day, time.min, tzinfo=UTC)
    until = datetime.combine(to_day + timedelta(days=1), time.min, tzinfo=UTC)
    return since, until


def ski_season_routes() -> APIRouter:
    router = APIRouter(tags=["ski resorts"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/me/ski-season",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def ski_season(
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SkiSeasonBody:
        since, until = season_bounds(from_day, to_day)
        with accounts.database.connect() as conn:
            rows: list[Mapping[str, Any]] = conn.execute(
                f"SELECT {PARTS_COLUMN}, s.id AS resort_id, s.name AS resort_name,"
                " ST_Y(s.center::geometry) AS resort_lat,"
                " ST_X(s.center::geometry) AS resort_lon"
                " FROM runs r"
                " LEFT JOIN run_stats rs ON rs.run_id = r.id"
                " LEFT JOIN ski_resorts s ON s.id = r.ski_resort_id"
                " WHERE r.user_id = %s AND r.activity = 'skiing'"
                " AND r.started_at >= %s AND r.started_at < %s",
                (user.id, since, until),
            ).fetchall()
        days = [(resort_at(row), stored_parts(row["stats"])) for row in rows]
        return season_of(
            from_day,
            to_day,
            (parts for _, parts in days),
            season_resorts(days),
        )

    # The days one by one (TASK-549 part A), on this router so that the
    # server's start (__main__.py) stays as it is.
    from shaperoute_api.ski_season_days import add_ski_days_route

    add_ski_days_route(router)
    return router


def install_ski_season(app: FastAPI) -> None:
    """The season's sums of the days of skiing, and the days one by one;
    after install_accounts, which sets the database and the errors."""
    app.include_router(ski_season_routes())
