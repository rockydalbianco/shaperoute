"""A «Prevention» routine done, as a post (TASK-634 part C, ADR-0481,
docs/API.md, «Prevention posts»).

A member finishes one of the five routines of «Prevention» (shoulder, knee,
lower back, ankle, hip) and leaves «Post to Feed» on: the post says the
zone, the minutes and the exercises done. It is a drawing without a run, as
a stretching routine posted (routine_posts.py, migration 0100), that
carries them in `drawings.prevention` (migration 0131): reactions,
comments, reports, blocks and hiding follow every drawing
(drawings.drawing_seen_sql), so they hold for it with no table of its own.

The routines are the app's (ADR-0481): the API knows the five zones and
checks the shape of the exercises' keys, not each key. It holds nothing
about pain or health and draws nothing from the zones. With the switch off
the phone sends nothing: no row is written.

What was done is kept as it was sent the first time: sent again, only its
line and who sees it change. Who sees it is «Everyone» or «Followers»,
never «Only me». It is published as it is made. It never counts for the
game, the contests, the badges or the distances and times of a profile,
which all start from runs. Only an app that says `prevention` in
X-MuW-Reads receives it (reads.py): the lists carry it in `prevention`, and
its `source` is `prevention`.

One number does count it: the drawings on a profile
(drawings.published_count_sql), which counts every drawing published that
the viewer may see, whatever the app reads, as it does a recipe, a plan or
a routine posted. So to an app that does not read `prevention` the number
is one more than its list shows. Filtering that count by what the app
reads would change it for every kind of post, in profiles.py: left as it
is, said here and fixed by a test (test_prevention_posts.py).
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
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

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

NO_PREVENTION_POST = "No post of a Prevention routine with this key."
KEY_TAKEN = "Another post of yours has this key."

# The five zones of «Prevention» (the user's choice of 2026-12-21), named
# as the app names them (apps/mobile/src/prevention/zones.ts).
PreventionZone = Literal["shoulder", "knee", "lowerBack", "ankle", "hip"]
# Who can see a routine done: never «Only me».
PreventionPostVisibility = Literal["everyone", "followers"]

MAX_MINUTES = 60
# A routine has six exercises; room for a longer one later.
MAX_EXERCISES = 12
# An exercise's key, of the stretching or of «Prevention»: as a stretching
# routine's (stretch_routines.py).
ExerciseKey = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_]{1,40}$")]


class PreventionDoneBody(BaseModel):
    """What was done: `PreventionDone` of shared-types."""

    model_config = ConfigDict(extra="forbid")

    zone: PreventionZone
    minutes: int = Field(ge=1, le=MAX_MINUTES, description="How long it took.")
    exercises: list[ExerciseKey] = Field(
        min_length=1,
        max_length=MAX_EXERCISES,
        description="The keys of the exercises done, in order.",
    )


class PreventionPostRequestBody(BaseModel):
    """PUT /me/prevention-posts/{key}: the post as it should be now:
    packages/shared-types/fixtures/prevention-post-request.json."""

    model_config = ConfigDict(extra="forbid")

    prevention: PreventionDoneBody = Field(
        description=(
            "What was done. Kept the first time only: sent again, the post"
            " keeps what it was made with."
        )
    )
    description: str | None = Field(
        default=None,
        description=(
            f"Its owner's line, at most {MAX_DESCRIPTION_LENGTH} characters;"
            " null or empty: none."
        ),
    )
    visibility: PreventionPostVisibility = Field(
        description="Who can see it: every member, or the followers."
    )


class MyPreventionPostBody(BaseModel):
    """A routine done and posted as its owner has it:
    packages/shared-types/fixtures/my-prevention-post.json."""

    key: str
    """The phone's, as in the address."""
    id: UUID
    """What the others open it with: GET /drawings/{id}."""
    description: str | None
    visibility: PreventionPostVisibility
    published_at: datetime
    prevention: dict[str, Any]
    """As it was posted: `PreventionDone`."""


# A drawing that is a «Prevention» routine posted.
PREVENTION_POST_SQL = "prevention IS NOT NULL"
_MY_COLUMNS = "key, id, description, visibility, published_at, prevention"


def _body(row: DictRow) -> MyPreventionPostBody:
    return MyPreventionPostBody(
        key=row["key"],
        id=row["id"],
        description=row["description"],
        visibility=row["visibility"],
        published_at=row["published_at"],
        prevention=row["prevention"],
    )


def _post(conn: Connection, user_id: int, key: str) -> MyPreventionPostBody | None:
    row = conn.execute(
        f"SELECT {_MY_COLUMNS} FROM drawings"
        f" WHERE user_id = %s AND key = %s AND {PREVENTION_POST_SQL}",
        (user_id, key),
    ).fetchone()
    return None if row is None else _body(row)


@dataclass
class PreventionPosts:
    """The routines done and posted, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime] = now_utc

    def mine(self, user_id: int, key: str) -> MyPreventionPostBody | None:
        """The account's post with this key; None: no such post."""
        with self.database.connect() as conn:
            return _post(conn, user_id, key)

    def keep(
        self, user_id: int, key: str, body: PreventionPostRequestBody
    ) -> MyPreventionPostBody:
        """The post as `body` wants it, made and published the first time
        with what was done; then only its line and who sees it change. 409
        when another post of the account has the key."""
        description = checked_description(body.description)
        done = body.prevention.model_dump(mode="json")
        now = self.now()
        with self.database.connect() as conn:
            row = conn.execute(
                "INSERT INTO drawings (user_id, key, title, visibility,"
                " description, track, trackless, published_at, updated_at,"
                " prevention)"
                " VALUES (%s, %s, NULL, %s, %s, NULL, true, %s, %s, %s)"
                " ON CONFLICT (user_id, key) DO UPDATE"
                " SET visibility = EXCLUDED.visibility,"
                " description = EXCLUDED.description,"
                " updated_at = EXCLUDED.updated_at"
                # What was done stays as it was posted; and any other post
                # that took this key is not turned into one.
                f" WHERE drawings.{PREVENTION_POST_SQL} RETURNING {_MY_COLUMNS}",
                (user_id, key, body.visibility, description, now, now, Jsonb(done)),
            ).fetchone()
        if row is None:
            raise AccountError(409, "http_error", KEY_TAKEN)
        return _body(row)

    def remove(self, user_id: int, key: str) -> None:
        """Off the Feed, with its reactions, comments and reports; the second
        time changes nothing."""
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM drawings WHERE user_id = %s AND key = %s"
                f" AND {PREVENTION_POST_SQL}",
                (user_id, key),
            )


# --- The endpoints ---


def prevention_posts_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> PreventionPosts:
    """In the database of the accounts, on the same clock."""
    return PreventionPosts(accounts.database, accounts.now)


Posts = Annotated[PreventionPosts, Depends(prevention_posts_of)]
Me = Annotated[UserBody, Depends(current_user)]


def prevention_post_routes() -> APIRouter:
    router = APIRouter(tags=["prevention posts"], responses=ACCOUNT_ERRORS)
    unknown: dict[int | str, dict[str, object]] = {404: {"model": ErrorBody}}

    @router.get("/me/prevention-posts/{key}", responses=unknown)
    def my_prevention_post(key: Key, posts: Posts, user: Me) -> MyPreventionPostBody:
        found = posts.mine(user.id, key)
        if found is None:
            raise HTTPException(404, NO_PREVENTION_POST)
        return found

    # The whole post every time: the app may send it again after a phone
    # without network, and the second time is the same post.
    @router.put("/me/prevention-posts/{key}", responses={409: {"model": ErrorBody}})
    def keep_prevention_post(
        key: Key, body: PreventionPostRequestBody, posts: Posts, user: Me
    ) -> MyPreventionPostBody:
        return posts.keep(user.id, key, body)

    @router.delete("/me/prevention-posts/{key}", status_code=204)
    def remove_prevention_post(key: Key, posts: Posts, user: Me) -> Response:
        posts.remove(user.id, key)
        return Response(status_code=204)

    return router


def install_prevention_posts(app: FastAPI) -> None:
    """The «Prevention» routines posted; after install_accounts, which sets
    the database and the errors, and install_drawings, whose readers show
    them."""
    app.include_router(prevention_post_routes())
