"""A day of skiing's rating and après-ski, shared, and the evenings'
leaderboard (TASK-549 part G, ADR-0433, migration 0103).

The phone keeps the rating (1–5 stars) and the après-ski (yes or no) of
each day for itself (part E). The server has them only for a day the skier
chose to share them on (the user's choice of 2026-12-04: off by default,
never the drinks):

PUT /me/activities/{key}/ski-notes: shares them, written whole, the last
one wins; only on a day of skiing.
DELETE /me/activities/{key}/ski-notes: shares them no more; the server
forgets them.

GET /me/ski-evenings-board?from=YYYY-MM-DD&to=YYYY-MM-DD: the asker and the
members it follows, each with the evenings of après-ski and the average
rating of its shared days between the two days, the most evenings first.
What counts of another member is only what the asker already sees, as on a
resort's leaderboard (ski_resort_board.py): a day whose post is published,
not hidden and that the asker may open, never across a block or of a hidden
account; the asker's own row counts the same way. A member with no shared
day there is not there. Never the notes of a single day: only the sums.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import date
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import UNKNOWN_ACTIVITY, Key
from shaperoute_api.drawings import drawing_seen_sql
from shaperoute_api.follows import apart_sql, follows_sql
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_season import season_bounds

ONLY_SKIING_NOTES = "Only a day of skiing has a rating and an après-ski."
NOTHING_SHARED = "Nothing to share: DELETE stops sharing the day's notes."
# The rows given, at most: the first.
MAX_ROWS = 50


class SkiDayNotesBody(BaseModel):
    """PUT /me/activities/{key}/ski-notes, and its answer:
    packages/shared-types/fixtures/ski-day-notes.json. Null for what the
    skier did not give; not both."""

    model_config = ConfigDict(extra="forbid")

    rating: int | None = Field(default=None, ge=1, le=5)
    apres: bool | None = None

    @model_validator(mode="after")
    def something(self) -> SkiDayNotesBody:
        if self.rating is None and self.apres is None:
            raise ValueError(NOTHING_SHARED)
        return self


class EveningsPersonBody(BaseModel):
    """Who a row is of, as the profile says it: never the email."""

    public_id: UUID
    username: str


class SkiEveningsRowBody(BaseModel):
    """One of packages/shared-types/fixtures/ski-evenings-board.json."""

    rank: int = Field(ge=1)
    """1 is the first; the same evenings and average, the same rank."""
    user: EveningsPersonBody
    me: bool
    evenings: int = Field(ge=0)
    """The shared days with après-ski."""
    average_rating: float | None = Field(default=None, ge=1, le=5)
    """Of the shared days with a rating, to one decimal; null without one."""
    rated_days: int = Field(ge=0)


class SkiEveningsBoardBody(BaseModel):
    """packages/shared-types/fixtures/ski-evenings-board.json."""

    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    rows: list[SkiEveningsRowBody]


def evenings_rows(
    rows: Sequence[Mapping[str, Any]], me: int
) -> list[SkiEveningsRowBody]:
    """The rows of the shared days `rows` (user_id, public_id, username,
    ski_rating, ski_apres), one a person: the most evenings first, then the
    highest average rating, then by name."""
    people: dict[int, dict[str, Any]] = {}
    for row in rows:
        person = people.setdefault(
            row["user_id"],
            {
                "user_id": row["user_id"],
                "public_id": row["public_id"],
                "username": row["username"],
                "evenings": 0,
                "ratings": [],
            },
        )
        if row["ski_apres"] is True:
            person["evenings"] += 1
        if row["ski_rating"] is not None:
            person["ratings"].append(int(row["ski_rating"]))
    for person in people.values():
        ratings: list[int] = person["ratings"]
        person["average"] = (
            None if not ratings else round(sum(ratings) / len(ratings), 1)
        )
    ordered = sorted(
        people.values(),
        key=lambda p: (
            -p["evenings"],
            -(p["average"] if p["average"] is not None else 0.0),
            p["username"],
        ),
    )[:MAX_ROWS]
    out: list[SkiEveningsRowBody] = []
    for n, person in enumerate(ordered):
        score = (person["evenings"], person["average"])
        previous = (
            (ordered[n - 1]["evenings"], ordered[n - 1]["average"]) if n else None
        )
        out.append(
            SkiEveningsRowBody(
                rank=out[-1].rank if previous == score else n + 1,
                user=EveningsPersonBody(
                    public_id=person["public_id"], username=person["username"]
                ),
                me=person["user_id"] == me,
                evenings=person["evenings"],
                average_rating=person["average"],
                rated_days=len(person["ratings"]),
            )
        )
    return out


def ski_day_notes_routes() -> APIRouter:
    router = APIRouter(tags=["ski resorts"], responses=ACCOUNT_ERRORS)

    def skiing_day(accounts: Accounts, user: UserBody, key: str) -> None:
        with accounts.database.connect() as conn:
            run = conn.execute(
                "SELECT activity FROM runs WHERE user_id = %s AND key = %s",
                (user.id, key),
            ).fetchone()
        if run is None:
            raise HTTPException(404, UNKNOWN_ACTIVITY)
        if run["activity"] != "skiing":
            raise HTTPException(422, ONLY_SKIING_NOTES)

    @router.put(
        "/me/activities/{key}/ski-notes",
        responses={404: {"model": ErrorBody}, 422: {"model": ErrorBody}},
    )
    def share_ski_notes(
        key: Key,
        body: SkiDayNotesBody,
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SkiDayNotesBody:
        skiing_day(accounts, user, key)
        with accounts.database.connect() as conn:
            row = conn.execute(
                "UPDATE runs SET ski_rating = %s, ski_apres = %s"
                " WHERE user_id = %s AND key = %s AND activity = 'skiing'"
                " RETURNING ski_rating, ski_apres",
                (body.rating, body.apres, user.id, key),
            ).fetchone()
        if row is None:
            raise HTTPException(404, UNKNOWN_ACTIVITY)
        return SkiDayNotesBody(rating=row["ski_rating"], apres=row["ski_apres"])

    @router.delete(
        "/me/activities/{key}/ski-notes",
        status_code=204,
        responses={404: {"model": ErrorBody}, 422: {"model": ErrorBody}},
    )
    def unshare_ski_notes(
        key: Key,
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> Response:
        skiing_day(accounts, user, key)
        with accounts.database.connect() as conn:
            conn.execute(
                "UPDATE runs SET ski_rating = NULL, ski_apres = NULL"
                " WHERE user_id = %s AND key = %s",
                (user.id, key),
            )
        return Response(status_code=204)

    @router.get(
        "/me/ski-evenings-board",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def ski_evenings_board(
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SkiEveningsBoardBody:
        since, until = season_bounds(from_day, to_day)
        with accounts.database.connect() as conn:
            rows: list[Mapping[str, Any]] = conn.execute(
                "SELECT r.user_id, u.public_id, u.username, r.ski_rating,"
                " r.ski_apres"
                " FROM runs r"
                " JOIN drawings d ON d.run_id = r.id"
                " JOIN users u ON u.id = r.user_id"
                " WHERE r.activity = 'skiing'"
                " AND (r.ski_rating IS NOT NULL OR r.ski_apres IS NOT NULL)"
                " AND r.started_at >= %s AND r.started_at < %s"
                " AND d.published_at IS NOT NULL AND d.hidden_at IS NULL"
                f" AND (r.user_id = %s OR {follows_sql('%s', 'r.user_id')})"
                f" AND {drawing_seen_sql('%s')}"
                f" AND NOT {apart_sql('%s', 'r.user_id')}",
                (since, until, user.id, user.id, user.id, user.id),
            ).fetchall()
        return SkiEveningsBoardBody(
            from_day=from_day, to_day=to_day, rows=evenings_rows(rows, user.id)
        )

    return router


def install_ski_day_notes(app: FastAPI) -> None:
    """The shared notes of the days of skiing and the evenings'
    leaderboard; after install_accounts, which sets the database and the
    errors."""
    app.include_router(ski_day_notes_routes())
