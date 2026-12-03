"""A stretching routine as a post (TASK-466 part E, ADR-0378, docs/API.md,
«Routine posts»).

A member shares one of their stretching routines in the Feed, from «My
routines» or the «+»: its name and its exercises with their seconds, and a
line of their own. It is a drawing without a run, as a gym plan posted
(plan_posts.py, migration 0084), that carries a copy of the routine
(`drawings.stretch_routine`, migration 0100): reactions, comments, reports,
blocks and hiding follow every drawing (drawings.drawing_seen_sql), so they
hold for it with no table of its own.

The copy is the routine as it was when it was posted: sent again, the post
keeps it and only its line and who sees it change; changing or deleting the
routine in stretch_routines leaves the post as it was. Whoever sees it does
it («Do this routine», saved as a stretching session, stretch_sessions.py)
or copies it into their own routines («Save to my routines», PUT
/me/stretch-routines/{key} on the phone): no route of its own.

Who sees it is «Everyone» or «Followers», never «Only me». It is published
as it is made. It never counts for the game, the contests, the badges or
the totals of a profile, which all start from runs. Only an app that says
`routines` in X-MuW-Reads receives it (reads.py): the lists carry the
routine in `routine`, and its `source` is `routine`.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
    now_utc,
)
from shaperoute_api.activities import Key
from shaperoute_api.db import Database
from shaperoute_api.drawings import (
    MAX_DESCRIPTION_LENGTH,
    Connection,
    checked_description,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.stretch_routines import StretchRoutinePostedBody

NO_ROUTINE_POST = "No post of a stretching routine with this key."
KEY_TAKEN = "Another post of yours has this key."

# Who can see a routine posted: never «Only me».
RoutinePostVisibility = Literal["everyone", "followers"]


class RoutinePostRequestBody(BaseModel):
    """PUT /me/routine-posts/{key}: the post as it should be now:
    packages/shared-types/fixtures/routine-post-request.json."""

    model_config = ConfigDict(extra="forbid")

    routine: StretchRoutinePostedBody = Field(
        description=(
            "The routine as the post shows it. Kept the first time only: sent"
            " again, the post keeps the routine it was made with."
        )
    )
    description: str | None = Field(
        default=None,
        description=(
            f"Its owner's line, at most {MAX_DESCRIPTION_LENGTH} characters;"
            " null or empty: none."
        ),
    )
    visibility: RoutinePostVisibility = Field(
        description="Who can see it: every member, or the followers."
    )


class MyRoutinePostBody(BaseModel):
    """A routine posted as its owner has it:
    packages/shared-types/fixtures/my-routine-post.json."""

    key: str
    """The phone's, as in the address."""
    id: UUID
    """What the others open it with: GET /drawings/{id}."""
    description: str | None
    visibility: RoutinePostVisibility
    published_at: datetime
    routine: dict[str, Any]
    """As it was posted: `StretchRoutinePosted`."""


# A drawing that is a routine posted.
ROUTINE_POST_SQL = "stretch_routine IS NOT NULL"
_MY_COLUMNS = (
    "key, id, description, visibility, published_at," " stretch_routine AS routine"
)


def _body(row: DictRow) -> MyRoutinePostBody:
    return MyRoutinePostBody(
        key=row["key"],
        id=row["id"],
        description=row["description"],
        visibility=row["visibility"],
        published_at=row["published_at"],
        routine=row["routine"],
    )


def _post(conn: Connection, user_id: int, key: str) -> MyRoutinePostBody | None:
    row = conn.execute(
        f"SELECT {_MY_COLUMNS} FROM drawings"
        f" WHERE user_id = %s AND key = %s AND {ROUTINE_POST_SQL}",
        (user_id, key),
    ).fetchone()
    return None if row is None else _body(row)


@dataclass
class RoutinePosts:
    """The routines posted, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime] = now_utc

    def mine(self, user_id: int, key: str) -> MyRoutinePostBody | None:
        """The account's routine posted with this key; None: no such post."""
        with self.database.connect() as conn:
            return _post(conn, user_id, key)

    def keep(
        self, user_id: int, key: str, body: RoutinePostRequestBody
    ) -> MyRoutinePostBody:
        """The post as `body` wants it, made and published the first time
        with its routine; then only its line and who sees it change. 409 when
        another post of the account has the key."""
        description = checked_description(body.description)
        routine = body.routine.model_dump(mode="json")
        now = self.now()
        with self.database.connect() as conn:
            row = conn.execute(
                "INSERT INTO drawings (user_id, key, title, visibility,"
                " description, track, trackless, published_at, updated_at,"
                " stretch_routine)"
                " VALUES (%s, %s, NULL, %s, %s, NULL, true, %s, %s, %s)"
                " ON CONFLICT (user_id, key) DO UPDATE"
                " SET visibility = EXCLUDED.visibility,"
                " description = EXCLUDED.description,"
                " updated_at = EXCLUDED.updated_at"
                # The routine stays as it was posted; and a post of photos, of
                # a night or of a plan that took this key is not turned into
                # one.
                f" WHERE drawings.{ROUTINE_POST_SQL} RETURNING {_MY_COLUMNS}",
                (user_id, key, body.visibility, description, now, now, Jsonb(routine)),
            ).fetchone()
        if row is None:
            raise AccountError(409, "http_error", KEY_TAKEN)
        return _body(row)

    def remove(self, user_id: int, key: str) -> None:
        """Off the Feed, with its reactions, comments and reports; the second
        time changes nothing. Copies already made stay with whoever made
        them: they are routines of their own."""
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM drawings WHERE user_id = %s AND key = %s"
                f" AND {ROUTINE_POST_SQL}",
                (user_id, key),
            )


# --- The endpoints ---


def routine_posts_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> RoutinePosts:
    """In the database of the accounts, on the same clock."""
    return RoutinePosts(accounts.database, accounts.now)


Posts = Annotated[RoutinePosts, Depends(routine_posts_of)]
Me = Annotated[UserBody, Depends(current_user)]


def routine_post_routes() -> APIRouter:
    router = APIRouter(tags=["routine posts"], responses=ACCOUNT_ERRORS)
    unknown: dict[int | str, dict[str, object]] = {404: {"model": ErrorBody}}

    @router.get("/me/routine-posts/{key}", responses=unknown)
    def my_routine_post(key: Key, posts: Posts, user: Me) -> MyRoutinePostBody:
        found = posts.mine(user.id, key)
        if found is None:
            raise HTTPException(404, NO_ROUTINE_POST)
        return found

    # The whole post every time: the app may send it again after a phone
    # without network, and the second time is the same post.
    @router.put("/me/routine-posts/{key}", responses={409: {"model": ErrorBody}})
    def keep_routine_post(
        key: Key, body: RoutinePostRequestBody, posts: Posts, user: Me
    ) -> MyRoutinePostBody:
        return posts.keep(user.id, key, body)

    @router.delete("/me/routine-posts/{key}", status_code=204)
    def remove_routine_post(key: Key, posts: Posts, user: Me) -> Response:
        posts.remove(user.id, key)
        return Response(status_code=204)

    return router


def install_routine_posts(app: FastAPI) -> None:
    """The stretching routines posted; after install_accounts, which sets the database
    and the errors, and install_drawings, whose readers show them."""
    app.include_router(routine_post_routes())
