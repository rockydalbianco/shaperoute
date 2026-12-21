"""The stretching routines of an account (TASK-466 part E, ADR-0378,
docs/API.md «Stretching routines»): a name and the exercises in the order
its owner chose, each held for 20, 30, 45 or 60 seconds (per side, when it
has two).

The exercises are the phone's keys (`neckSide`, `catCow`…): the API keeps
them without knowing the list, so an app newer than the server may use an
exercise the server has not learned; an app that does not know one leaves
it out and says to update. As the gym plans (gym_plans.py): GET
/me/stretch-routines lists them in their order; PUT /me/stretch-routines/
{key} keeps one with the key the phone chose, so a routine made without a
network goes up later and sent twice is one row (201, then 200); a routine
sent older than the one kept does not replace it; DELETE drops it, and
dropping one that is not there is no error. Only the owner: under /me; they
go with the account. At most MAX_ROUTINES routines of MAX_ITEMS exercises.

A routine posted in the Feed is a copy (routine_posts.py): changing or
deleting the routine here leaves the post as it was.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, FastAPI, Response
from psycopg.types.json import Jsonb
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import Key
from shaperoute_api.db import Database
from shaperoute_api.schemas import ErrorBody

MAX_ROUTINES = 20
MAX_ITEMS = 20
MAX_NAME_LENGTH = 40
ROUTINES_FULL = "An account keeps at most 20 stretching routines."
# An exercise's key on the phone, as the routines of a session
# (stretch_sessions.ROUTINE_PATTERN): letters, digits and `_`.
EXERCISE_PATTERN = r"^[A-Za-z0-9_]{1,40}$"
# How long an exercise is held, per side when it has two.
Seconds = Literal[20, 30, 45, 60]


class StretchRoutineItemBody(BaseModel):
    """An exercise of a routine: packages/shared-types src/stretchRoutines.ts,
    `StretchRoutineItem`."""

    model_config = ConfigDict(extra="forbid")

    exercise: str = Field(pattern=EXERCISE_PATTERN)
    """Its key on the phone."""
    seconds: Seconds
    """How long it is held, per side when it has two."""


class StretchRoutinePostedBody(BaseModel):
    """A routine as a post shows it, and as «Save to my routines» copies it:
    its name and its exercises. `StretchRoutinePosted`."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    items: list[StretchRoutineItemBody] = Field(min_length=1, max_length=MAX_ITEMS)


class StretchRoutineRequestBody(StretchRoutinePostedBody):
    """PUT /me/stretch-routines/{key}: a routine of
    packages/shared-types/fixtures/stretch-routines.json without its key."""

    model_config = ConfigDict(extra="forbid")

    position: int = Field(default=0, ge=0, le=100)
    updated_at: AwareDatetime
    """When the phone last changed it: an older one does not replace it."""


class StretchRoutineBody(StretchRoutineRequestBody):
    """A routine as kept: `StretchRoutine`."""

    model_config = ConfigDict(extra="forbid")

    key: str


class StretchRoutinesBody(BaseModel):
    """GET /me/stretch-routines: packages/shared-types/fixtures/
    stretch-routines.json."""

    routines: list[StretchRoutineBody] = Field(
        description="In their order, then by key."
    )


ROUTINE_COLUMNS = "key, name, items, position, updated_at"


def _routine(row: dict[str, Any]) -> StretchRoutineBody:
    return StretchRoutineBody(
        key=row["key"],
        name=row["name"],
        items=[StretchRoutineItemBody.model_validate(item) for item in row["items"]],
        position=row["position"],
        updated_at=row["updated_at"],
    )


@dataclass
class StretchRoutines:
    """The routines, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def all(self, owner: int) -> StretchRoutinesBody:
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT {ROUTINE_COLUMNS} FROM stretch_routines WHERE user_id = %s"
                " ORDER BY position, key",
                (owner,),
            ).fetchall()
        return StretchRoutinesBody(routines=[_routine(row) for row in rows])

    def keep(
        self, owner: int, key: str, body: StretchRoutineRequestBody
    ) -> tuple[StretchRoutineBody, bool]:
        """The routine as kept, and whether it is new. 422 for one more than
        MAX_ROUTINES."""
        items = [item.model_dump() for item in body.items]
        with self.database.connect() as conn:
            # One account's routines change one at a time: the count below
            # is the count when the row goes in.
            conn.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (owner,))
            kept = conn.execute(
                f"SELECT {ROUTINE_COLUMNS} FROM stretch_routines"
                " WHERE user_id = %s AND key = %s",
                (owner, key),
            ).fetchone()
            if kept is None:
                count = conn.execute(
                    "SELECT count(*) AS n FROM stretch_routines WHERE user_id = %s",
                    (owner,),
                ).fetchone()
                assert count is not None
                if count["n"] >= MAX_ROUTINES:
                    raise AccountError(422, "invalid_request", ROUTINES_FULL)
            elif kept["updated_at"] > body.updated_at:
                return _routine(kept), False
            row = conn.execute(
                "INSERT INTO stretch_routines"
                " (user_id, key, name, items, position, updated_at, created_at)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (user_id, key) DO UPDATE SET name = EXCLUDED.name,"
                " items = EXCLUDED.items, position = EXCLUDED.position,"
                " updated_at = EXCLUDED.updated_at"
                f" RETURNING {ROUTINE_COLUMNS}",
                (
                    owner,
                    key,
                    body.name,
                    Jsonb(items),
                    body.position,
                    body.updated_at,
                    self.now(),
                ),
            ).fetchone()
            assert row is not None
        return _routine(row), kept is None

    def drop(self, owner: int, key: str) -> None:
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM stretch_routines WHERE user_id = %s AND key = %s",
                (owner, key),
            )


# --- The endpoints ---


def stretch_routines_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> StretchRoutines:
    """In the database of the accounts, on the same clock."""
    return StretchRoutines(accounts.database, accounts.now)


Routines = Annotated[StretchRoutines, Depends(stretch_routines_of)]
Me = Annotated[UserBody, Depends(current_user)]


def stretch_routine_routes() -> APIRouter:
    router = APIRouter(tags=["stretching"], responses=ACCOUNT_ERRORS)

    @router.get("/me/stretch-routines")
    def list_stretch_routines(routines: Routines, user: Me) -> StretchRoutinesBody:
        return routines.all(user.id)

    # Sent twice it is kept once: 201 the first time, then 200.
    @router.put(
        "/me/stretch-routines/{key}",
        responses={201: {"model": StretchRoutineBody}, 422: {"model": ErrorBody}},
    )
    def keep_stretch_routine(
        key: Key,
        body: StretchRoutineRequestBody,
        response: Response,
        routines: Routines,
        user: Me,
    ) -> StretchRoutineBody:
        routine, created = routines.keep(user.id, key, body)
        if created:
            response.status_code = 201
        return routine

    @router.delete("/me/stretch-routines/{key}", status_code=204)
    def drop_stretch_routine(key: Key, routines: Routines, user: Me) -> Response:
        routines.drop(user.id, key)
        return Response(status_code=204)

    return router


def install_stretch_routines(app: FastAPI) -> None:
    """Without a database the endpoints answer 503, as the others of the
    accounts."""
    app.include_router(stretch_routine_routes())
