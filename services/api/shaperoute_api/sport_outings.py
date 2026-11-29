"""The outings of a sport without «Draw» (TASK-526 part A, ADR-0421).

GET /me/sport-outings?activity=&from=YYYY-MM-DD&to=YYYY-MM-DD: the account's
own outings of cross-country skiing, ski touring or mountaineering that began
between the two days (both counted, by UTC), the latest first, with what the
app's «Outings» page sums: the metres and seconds the API counted, the climb
it counted (`runs.climb_m`, TASK-324) and the highest point of the elevation
profile the phone sent (`run_stats.stats["elevation"]`). Only the asker's own
outings, only numbers: nothing new is kept for it.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any, Literal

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

# As the ski season (ski_season.py): a season is a winter, or a year.
MAX_OUTING_DAYS = 400
LONG_SEASON = f"A season is at most {MAX_OUTING_DAYS} days."
BACKWARDS = "«to» comes before «from»."

OutingActivity = Literal["xc_skiing", "ski_touring", "alpinism"]

# The highest point of a run's profile, when the phone sent one.
_TOP_SQL = (
    "CASE WHEN jsonb_typeof(s.stats -> 'elevation') = 'array' THEN"
    " (SELECT max((p ->> 'altitude_m')::float)"
    " FROM jsonb_array_elements(s.stats -> 'elevation') p) END"
)


class SportOutingBody(BaseModel):
    """An outing: packages/shared-types/fixtures/sport-outings.json."""

    id: str
    """The run's key, as the calendar's `id`."""
    started_at: datetime
    distance_m: float = Field(ge=0)
    duration_s: int = Field(ge=0)
    climb_m: int | None = Field(ge=0)
    """Null for a run saved without heights."""
    top_m: float | None
    """The highest point of its profile; null without one."""
    title: str | None
    place: str | None


class SportOutingsBody(BaseModel):
    """packages/shared-types/fixtures/sport-outings.json."""

    activity: OutingActivity
    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    outings: list[SportOutingBody]
    """The latest first."""


def _outing(row: Mapping[str, Any]) -> SportOutingBody:
    top = row["top_m"]
    return SportOutingBody(
        id=row["key"],
        started_at=row["started_at"],
        distance_m=round(float(row["distance_m"]), 1),
        duration_s=row["duration_s"],
        climb_m=row["climb_m"],
        top_m=None if top is None else round(float(top), 1),
        title=row["title"],
        place=row["place"],
    )


def sport_outings_routes() -> APIRouter:
    router = APIRouter(tags=["activities"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/me/sport-outings",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def sport_outings(
        activity: OutingActivity,
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SportOutingsBody:
        if to_day < from_day:
            raise HTTPException(422, BACKWARDS)
        if (to_day - from_day).days + 1 > MAX_OUTING_DAYS:
            raise HTTPException(422, LONG_SEASON)
        since = datetime.combine(from_day, time.min, tzinfo=UTC)
        until = datetime.combine(to_day + timedelta(days=1), time.min, tzinfo=UTC)
        with accounts.database.connect() as conn:
            rows: list[Mapping[str, Any]] = conn.execute(
                "SELECT r.key, r.started_at, r.distance_m, r.duration_s,"
                f" r.climb_m, r.title, r.place, {_TOP_SQL} AS top_m"
                " FROM runs r LEFT JOIN run_stats s ON s.run_id = r.id"
                " WHERE r.user_id = %s AND r.activity = %s"
                " AND r.started_at >= %s AND r.started_at < %s"
                " ORDER BY r.started_at DESC, r.id DESC",
                (user.id, activity, since, until),
            ).fetchall()
        return SportOutingsBody(
            activity=activity,
            from_day=from_day,
            to_day=to_day,
            outings=[_outing(row) for row in rows],
        )

    return router


def install_sport_outings(app: FastAPI) -> None:
    """The outings of a sport without «Draw»; after install_accounts, which
    sets the database and the errors."""
    app.include_router(sport_outings_routes())
