"""The season's leaderboard of a resort, among whom the asker follows
(TASK-549 part B, ADR-0433).

GET /ski-resorts/{id}/board?from=YYYY-MM-DD&to=YYYY-MM-DD, with the token:
the asker and the members it follows (the request accepted), each with the
days of skiing at the resort between the two days and the metres skied down
in them (`ski_parts`, ski_day_parts.py), the most metres first.

What counts of another member is only what the asker already sees: a day
counts when its post is published, not hidden, and the asker may open it
(drawings.drawing_seen_sql: for everyone, or for the followers and the
asker follows), and never across a block or of a hidden account
(follows.apart_sql). The asker's own row counts the same way, its published
days only, so that it reads as the others see it. A member with no such day
is not there. Counted at each reading; no table of its own.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import date
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.drawings import drawing_seen_sql
from shaperoute_api.follows import apart_sql, follows_sql
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_day_parts import stored_parts
from shaperoute_api.ski_resorts import resort_of
from shaperoute_api.ski_resorts_api import NO_RESORT
from shaperoute_api.ski_season import PARTS_COLUMN, season_bounds, vertical_of

# The rows given, at most: the first.
MAX_ROWS = 50


class BoardPersonBody(BaseModel):
    """Who a row is of, as the profile says it: never the email."""

    public_id: UUID
    username: str


class SkiBoardRowBody(BaseModel):
    """One of packages/shared-types/fixtures/ski-resort-board.json."""

    rank: int = Field(ge=1)
    """1 is the first; the same metres and days, the same rank."""
    user: BoardPersonBody
    me: bool
    days: int = Field(ge=1)
    vertical_m: float = Field(ge=0)


class SkiResortBoardBody(BaseModel):
    """packages/shared-types/fixtures/ski-resort-board.json."""

    resort_id: str
    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    rows: list[SkiBoardRowBody]


def board_rows(rows: Sequence[Mapping[str, Any]], me: int) -> list[SkiBoardRowBody]:
    """The rows of the days `rows` (user_id, public_id, username, stats), one
    a person: the most metres down first, then the most days, then by name."""
    people: dict[int, dict[str, Any]] = {}
    for row in rows:
        person = people.setdefault(
            row["user_id"],
            {
                "user_id": row["user_id"],
                "public_id": row["public_id"],
                "username": row["username"],
                "days": 0,
                "vertical": 0.0,
            },
        )
        person["days"] += 1
        person["vertical"] += vertical_of(stored_parts(row["stats"]))
    ordered = sorted(
        people.values(),
        key=lambda p: (-round(p["vertical"], 1), -p["days"], p["username"]),
    )[:MAX_ROWS]
    out: list[SkiBoardRowBody] = []
    for n, person in enumerate(ordered):
        score = (round(person["vertical"], 1), person["days"])
        previous = (
            (round(ordered[n - 1]["vertical"], 1), ordered[n - 1]["days"])
            if n
            else None
        )
        rank = out[-1].rank if previous == score else n + 1
        out.append(
            SkiBoardRowBody(
                rank=rank,
                user=BoardPersonBody(
                    public_id=person["public_id"], username=person["username"]
                ),
                me=person["user_id"] == me,
                days=person["days"],
                vertical_m=round(person["vertical"], 1),
            )
        )
    return out


def ski_resort_board_routes() -> APIRouter:
    router = APIRouter(tags=["ski resorts"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/ski-resorts/{resort_id}/board",
        responses={404: {"model": ErrorBody}, 422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def ski_resort_board(
        resort_id: Annotated[str, Path(max_length=80)],
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SkiResortBoardBody:
        since, until = season_bounds(from_day, to_day)
        with accounts.database.connect() as conn:
            resort = resort_of(conn, resort_id)
            if resort is None:
                raise HTTPException(404, NO_RESORT)
            rows: list[Mapping[str, Any]] = conn.execute(
                f"SELECT r.user_id, u.public_id, u.username, {PARTS_COLUMN}"
                " FROM runs r"
                " JOIN drawings d ON d.run_id = r.id"
                " JOIN users u ON u.id = r.user_id"
                " LEFT JOIN run_stats rs ON rs.run_id = r.id"
                " WHERE r.activity = 'skiing' AND r.ski_resort_id = %s"
                " AND r.started_at >= %s AND r.started_at < %s"
                " AND d.published_at IS NOT NULL AND d.hidden_at IS NULL"
                f" AND (r.user_id = %s OR {follows_sql('%s', 'r.user_id')})"
                f" AND {drawing_seen_sql('%s')}"
                f" AND NOT {apart_sql('%s', 'r.user_id')}",
                (resort.id, since, until, user.id, user.id, user.id, user.id),
            ).fetchall()
        return SkiResortBoardBody(
            resort_id=resort.id,
            from_day=from_day,
            to_day=to_day,
            rows=board_rows(rows, user.id),
        )

    return router
