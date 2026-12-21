"""A resort as the asker skied it (TASK-549 part B, ADR-0433).

GET /ski-resorts/{id}/mine, with the token, and optionally from=YYYY-MM-DD
and to=YYYY-MM-DD (both, or neither for every day): the asker's own days of
skiing at the resort (`runs.ski_resort_id`, TASK-406 part D1), published or
not, and the sums of their lifts and descents as the phone sent them
(`ski_parts`, ski_day_parts.py). Then «how much of it you skied»: the
pistes and the lifts of the resort that have a name, how many of them the
days used (their names, kept with each day: `runs.ski_names`, migration
0048, ski_names.py) and which are left.

The resort's pistes and lifts are the lines of the ski tiles
(ski_extract.py) whose middle point is inside the resort's box, grown by
MARGIN_DEG: OpenStreetMap's, not the resort's own list. A piste made of
several ways is one name, as for a day. Where the server has no tiles the
resort is not `covered`: no pistes and no lifts, and the app says nothing of
them. Only the asker's own days; only names and numbers.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from datetime import date, datetime
from pathlib import Path as FilePath
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from psycopg import Connection
from pydantic import BaseModel, Field
from route_engine.geo import LatLon

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_day_parts import stored_parts
from shaperoute_api.ski_extract import BBox, Kind, SkiLine, read_lines
from shaperoute_api.ski_resorts import Resort, resort_of
from shaperoute_api.ski_resorts_api import NO_RESORT
from shaperoute_api.ski_season import PARTS_COLUMN, season_bounds, vertical_of

# About 200 m around the resort's box: a lift on its edge is in.
MARGIN_DEG = 0.002
# The names left, at most, of each kind: the app shows a few.
MAX_MISSING = 50
BOTH_OR_NEITHER = "Ask «from» and «to» together, or neither."


class NamesBody(BaseModel):
    """The pistes, or the lifts, of the resort that have a name."""

    done: int = Field(ge=0)
    """Used by the asker's days, at least once."""
    total: int = Field(ge=0)
    missing: list[str]
    """The names not used yet, by name; at most MAX_MISSING."""


class SkiResortMineBody(BaseModel):
    """packages/shared-types/fixtures/ski-resort-mine.json."""

    resort_id: str
    from_day: date | None = Field(serialization_alias="from")
    to_day: date | None = Field(serialization_alias="to")
    days: int = Field(ge=0)
    days_with_parts: int = Field(ge=0)
    vertical_m: float = Field(ge=0)
    """The metres skied down there, from the days with parts."""
    descents: int = Field(ge=0)
    lifts: int = Field(ge=0)
    """The rides on a lift."""
    covered: bool
    """The server has the resort's pistes and lifts: without them, `pistes`
    and `lift_names` are 0 of 0."""
    pistes: NamesBody
    lift_names: NamesBody


def grown(bbox: BBox) -> BBox:
    south, west, north, east = bbox
    return south - MARGIN_DEG, west - MARGIN_DEG, north + MARGIN_DEG, east + MARGIN_DEG


def _inside(point: LatLon, bbox: BBox) -> bool:
    south, west, north, east = bbox
    return south <= point[0] <= north and west <= point[1] <= east


def resort_lines(cache_dir: FilePath | None, resort: Resort) -> list[SkiLine]:
    """The lifts and pistes of the tiles whose middle point is inside the
    resort's grown box; none without `cache_dir`."""
    if cache_dir is None:
        return []
    box = grown(resort.bbox)
    return [
        line
        for line in read_lines(cache_dir, box)
        if line.points and _inside(line.points[len(line.points) // 2], box)
    ]


def names_of(lines: Iterable[SkiLine], kind: Kind) -> set[str]:
    return {line.name for line in lines if line.kind == kind and line.name}


def used_names(rows: Iterable[Mapping[str, Any]]) -> dict[Kind, set[str]]:
    """The names of the lifts and pistes in `runs.ski_names` of `rows`."""
    used: dict[Kind, set[str]] = {"lift": set(), "piste": set()}
    keys: tuple[tuple[Kind, str], ...] = (("lift", "lifts"), ("piste", "pistes"))
    for row in rows:
        names = row.get("ski_names")
        if not isinstance(names, dict):
            continue
        for kind, key in keys:
            for item in names.get(key) or []:
                if isinstance(item, dict) and isinstance(item.get("name"), str):
                    used[kind].add(item["name"])
    return used


def names_body(all_names: set[str], used: set[str]) -> NamesBody:
    missing = sorted(all_names - used, key=lambda name: (name.casefold(), name))
    return NamesBody(
        done=len(all_names & used),
        total=len(all_names),
        missing=missing[:MAX_MISSING],
    )


def window(
    from_day: date | None, to_day: date | None
) -> tuple[datetime | None, datetime | None]:
    """The instants of the days asked; both None for every day."""
    if (from_day is None) != (to_day is None):
        raise HTTPException(422, BOTH_OR_NEITHER)
    if from_day is None or to_day is None:
        return None, None
    return season_bounds(from_day, to_day)


def my_days_at(
    conn: Connection[Any],
    user_id: int,
    resort_id: str,
    since: datetime | None,
    until: datetime | None,
    parts: bool = True,
) -> list[Mapping[str, Any]]:
    """The asker's days of skiing at the resort, with their names and, when
    `parts`, their parts, in the days asked or all."""
    columns = f"{PARTS_COLUMN}, r.ski_names" if parts else "r.ski_names"
    return conn.execute(
        f"SELECT {columns} FROM runs r"
        " LEFT JOIN run_stats rs ON rs.run_id = r.id"
        " WHERE r.user_id = %s AND r.activity = 'skiing'"
        " AND r.ski_resort_id = %s"
        " AND (%s::timestamptz IS NULL OR r.started_at >= %s)"
        " AND (%s::timestamptz IS NULL OR r.started_at < %s)",
        (user_id, resort_id, since, since, until, until),
    ).fetchall()


def mine_of(
    resort: Resort,
    from_day: date | None,
    to_day: date | None,
    rows: Sequence[Mapping[str, Any]],
    lines: Sequence[SkiLine],
) -> SkiResortMineBody:
    """The body from the asker's days at the resort and its lines."""
    days = [stored_parts(row["stats"]) for row in rows]
    used = used_names(rows)
    return SkiResortMineBody(
        resort_id=resort.id,
        from_day=from_day,
        to_day=to_day,
        days=len(days),
        days_with_parts=sum(1 for parts in days if parts),
        vertical_m=round(sum(vertical_of(parts) for parts in days), 1),
        descents=sum(1 for parts in days for p in parts if p.kind == "descent"),
        lifts=sum(1 for parts in days for p in parts if p.kind == "lift"),
        covered=bool(lines),
        pistes=names_body(names_of(lines, "piste"), used["piste"]),
        lift_names=names_body(names_of(lines, "lift"), used["lift"]),
    )


def ski_resort_mine_routes(cache_dir: FilePath | None) -> APIRouter:
    router = APIRouter(tags=["ski resorts"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/ski-resorts/{resort_id}/mine",
        responses={404: {"model": ErrorBody}, 422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def ski_resort_mine(
        resort_id: Annotated[str, Path(max_length=80)],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
        from_day: Annotated[date | None, Query(alias="from")] = None,
        to_day: Annotated[date | None, Query(alias="to")] = None,
    ) -> SkiResortMineBody:
        since, until = window(from_day, to_day)
        with accounts.database.connect() as conn:
            resort = resort_of(conn, resort_id)
            if resort is None:
                raise HTTPException(404, NO_RESORT)
            rows = my_days_at(conn, user.id, resort.id, since, until)
        return mine_of(resort, from_day, to_day, rows, resort_lines(cache_dir, resort))

    return router
