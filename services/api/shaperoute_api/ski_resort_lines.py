"""The pistes and lifts of a resort, for its map (TASK-549 part B, ADR-0433).

GET /ski-resorts/{id}/lines, with the token: the lifts and downhill pistes
of the ski tiles inside the resort's box (ski_resort_mine.resort_lines),
OpenStreetMap's, each with its kind, its type or difficulty, its name and
its points, and `done` when one of the asker's own days at the resort used
a line of that name (`runs.ski_names`, as `mine` counts). A lift is drawn
from the bottom up; a piste mapped as an area is its outline (`area`).

To stay a small answer: at most MAX_LINES lines (the named ones first), each
with at most MAX_POINTS points, its ends kept, the coordinates to
DECIMALS. Where the server has no tiles, no lines and `covered` false.
"""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path as FilePath
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel
from route_engine.geo import LatLon

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_extract import Kind, SkiLine
from shaperoute_api.ski_resort_mine import my_days_at, resort_lines, used_names
from shaperoute_api.ski_resorts import resort_of
from shaperoute_api.ski_resorts_api import NO_RESORT

MAX_LINES = 1500
MAX_POINTS = 200
# About a metre.
DECIMALS = 5


class SkiLineBody(BaseModel):
    """One of packages/shared-types/fixtures/ski-resort-lines.json."""

    id: int
    """Its OpenStreetMap way."""
    kind: Kind
    type: str
    """The lift's type, the piste's difficulty; "" when OSM has none."""
    name: str | None
    area: bool
    points: list[tuple[float, float]]
    """(lat, lon), a lift from the bottom up."""
    done: bool
    """A day of the asker's at the resort used a line of this name."""


class SkiResortLinesBody(BaseModel):
    """packages/shared-types/fixtures/ski-resort-lines.json."""

    resort_id: str
    covered: bool
    lines: list[SkiLineBody]


def thinned(points: Sequence[LatLon]) -> list[tuple[float, float]]:
    """At most MAX_POINTS of `points`, evenly, the first and the last kept;
    to DECIMALS."""
    if len(points) > MAX_POINTS:
        step = (len(points) - 1) / (MAX_POINTS - 1)
        points = [points[round(i * step)] for i in range(MAX_POINTS)]
    return [(round(lat, DECIMALS), round(lon, DECIMALS)) for lat, lon in points]


def lines_body(
    resort_id: str, lines: Sequence[SkiLine], done: dict[Kind, set[str]]
) -> SkiResortLinesBody:
    kept = sorted(lines, key=lambda line: (line.name is None, line.id))[:MAX_LINES]
    return SkiResortLinesBody(
        resort_id=resort_id,
        covered=bool(lines),
        lines=[
            SkiLineBody(
                id=line.id,
                kind=line.kind,
                type=line.type,
                name=line.name,
                area=line.area,
                points=thinned(line.points),
                done=line.name is not None and line.name in done[line.kind],
            )
            for line in sorted(kept, key=lambda line: line.id)
        ],
    )


def ski_resort_lines_routes(cache_dir: FilePath | None) -> APIRouter:
    router = APIRouter(tags=["ski resorts"], responses=ACCOUNT_ERRORS)

    @router.get("/ski-resorts/{resort_id}/lines", responses={404: {"model": ErrorBody}})
    def ski_resort_lines(
        resort_id: Annotated[str, Path(max_length=80)],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SkiResortLinesBody:
        with accounts.database.connect() as conn:
            resort = resort_of(conn, resort_id)
            if resort is None:
                raise HTTPException(404, NO_RESORT)
            days = my_days_at(conn, user.id, resort.id, None, None, parts=False)
        lines = resort_lines(cache_dir, resort)
        done = used_names(days)
        return lines_body(resort.id, lines, done)

    return router
