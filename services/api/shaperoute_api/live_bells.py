"""The «started» bell: who follows somebody may ask to be told when that
person goes live (TASK-592 part C, ADR-0456, docs/API.md, «La campanella
«è partito»»).

A bell is of one person for one person, off for everybody at first (the
user's choice 9): GET, PUT and DELETE /users/{public_id}/live-bell. Only on
somebody one follows, the request accepted; somebody kept apart and an
unknown id are the same 404. Who is followed never learns who turned a bell
on.

Nothing here is called when a live begins: live_shares.py is not touched.
LiveBellRound looks, every ROUND_EVERY_S, for the lives that began in the
last STARTED_WITHIN and that the followers may open (`audience_feed` of the
followers or of everyone), and tells the bells of who began them. Who may
be told is asked again at that moment, not when the bell was turned on: the
follow still accepted, nobody kept apart. A bell is told at most once every
BELL_EVERY for the same person, and its row is taken in one statement, so
two processes never tell it twice. At most once may be never: the day is
spent before the notification leaves, so a restart in between, or an Expo
that does not answer, loses that one. A bell turned on while the person is
already out tells nothing of that outing once STARTED_WITHIN has passed.
Who asked «Remind me» of a planned live is told by planned_lives.py, not
again here, and the day of the bell is spent with it: another live of the
same day rings nothing.

Push only: no line in the bell of the app and none in the daily email,
where «started» would be read when it is no longer true. The notification
says who and which sport, and carries the share's id: never a position,
never a place. The app opens the live with it, and live_shares.py asks
again there whether the reader may see it.

A bell whose follow ended (taken back, refused, or gone with a block) tells
nobody, and is deleted at most every CLEAN_EVERY by the round.
"""

from __future__ import annotations

import logging
import threading
from collections.abc import AsyncIterator, Callable, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Response
from pydantic import BaseModel

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.follows import NO_PROFILE, apart_sql, followed_by_sql, follows_sql
from shaperoute_api.push import Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.sport_words import sport_words

log = logging.getLogger(__name__)

# The user's choice 9 (tasks/TASK-592.md): at most one a day for a person.
BELL_EVERY = timedelta(days=1)
# A live is «started» for this long: the round finds it in its first
# minute. A round that failed before taking its bells has others to tell
# them; bells already taken are not told again.
STARTED_WITHIN = timedelta(minutes=10)
ROUND_EVERY_S = 30.0
# What one round takes; the rest waits for the next, while the live is
# «started»: some 1000 bells in STARTED_WITHIN. Few on purpose: every
# notification of the API leaves from one thread (push.py), one event after
# the other, and a message or a follow waits behind these.
MAX_TOLD = 50
CLEAN_EVERY = timedelta(minutes=10)
MAX_CLEANED = 500

OWN_BELL = "A bell is for somebody else."
NOT_FOLLOWED = "A bell is for somebody you follow."


class LiveBellBody(BaseModel):
    """GET /users/{public_id}/live-bell:
    packages/shared-types/fixtures/live-bell.json."""

    on: bool
    """The reader is told when this person goes live."""


# --- In the SQL ---

# The bells due now. The live is one that began in the last STARTED_WITHIN,
# still goes on and is for the followers; the follow is accepted and nobody
# is kept apart, read now. A live for the followers rings only who followed
# before it began, the ones who may open it (TASK-592, the user's choice 16).
_DUE_FROM_SQL = (
    " FROM live_shares s JOIN live_bells b ON b.of_user_id = s.user_id"
    " WHERE s.created_at > %(since)s AND s.created_at <= %(now)s"
    " AND s.stopped_at IS NULL AND s.finished_at IS NULL"
    " AND s.expires_at > %(now)s"
    " AND s.audience_feed IN ('followers', 'everyone')"
    " AND (b.told_at IS NULL OR b.told_at <= %(day)s)"
    " AND "
    + follows_sql("b.user_id", "b.of_user_id")
    + " AND (s.audience_feed = 'everyone' OR "
    + followed_by_sql("b.user_id", "b.of_user_id", "s.created_at")
    + ") AND NOT "
    + apart_sql("b.user_id", "b.of_user_id")
)
# Who asked «Remind me» of the planned live is told of it by that.
_REMINDED_SQL = (
    "EXISTS (SELECT 1 FROM planned_live_reminders m"
    " WHERE m.planned_live_id = s.planned_live_id AND m.user_id = b.user_id)"
)
# Each bell taken by setting `told_at`, the reminded ones too: a row another
# process is taking is skipped, and after its commit `told_at` says no.
DUE_SQL = (
    "WITH due AS ("
    "SELECT b.user_id, b.of_user_id, s.id AS share_id, s.activity, "
    + _REMINDED_SQL
    + " AS reminded"
    + _DUE_FROM_SQL
    + " ORDER BY s.created_at, s.id, b.user_id LIMIT %(limit)s"
    " FOR UPDATE OF b SKIP LOCKED)"
    " UPDATE live_bells b SET told_at = %(now)s FROM due"
    " WHERE b.user_id = due.user_id AND b.of_user_id = due.of_user_id"
    " RETURNING b.user_id, b.of_user_id, due.share_id, due.activity, due.reminded"
)
# The bells a full round left behind.
LEFT_SQL = (
    "SELECT count(DISTINCT (b.user_id, b.of_user_id)) AS n"
    + _DUE_FROM_SQL
    + " AND NOT "
    + _REMINDED_SQL
)
# The bells left after their follow ended.
STALE_SQL = (
    "DELETE FROM live_bells WHERE (user_id, of_user_id) IN ("
    "SELECT b.user_id, b.of_user_id FROM live_bells b WHERE NOT "
    + follows_sql("b.user_id", "b.of_user_id")
    + " LIMIT %(limit)s)"
)


@dataclass(frozen=True)
class Started:
    """One bell to ring: `user_id` is told that `of_user_id` began."""

    user_id: int
    of_user_id: int
    share_id: UUID
    activity: str

    def event(self) -> PushEvent:
        return PushEvent(
            "live_started",
            self.of_user_id,
            self.user_id,
            key=str(self.share_id),
            names=sport_words(self.activity),
            live_share_id=self.share_id,
        )


def take_due(conn: Any, now: datetime, limit: int = MAX_TOLD) -> list[Started]:
    """The bells to ring now, taken in the transaction of `conn`: once it
    commits they are told, and no other process takes them. A full round
    says in the log how many it left behind."""
    values = {"now": now, "since": now - STARTED_WITHIN, "day": now - BELL_EVERY}
    rows = conn.execute(DUE_SQL, {**values, "limit": limit}).fetchall()
    if len(rows) >= limit:
        left = conn.execute(LEFT_SQL, values).fetchone()["n"]
        log.warning("live bells: a full round of %d, %d left behind", limit, left)
    # Two lives of one person in the same round are one row, taken once.
    return [
        Started(row["user_id"], row["of_user_id"], row["share_id"], row["activity"])
        for row in rows
        if not row["reminded"]
    ]


@dataclass
class LiveBells:
    """The bells, in the database of the accounts, on its clock."""

    database: Database
    now: Callable[[], datetime]
    tell_all: Callable[[Sequence[PushEvent]], None] = lambda events: None
    _cleaned_at: datetime | None = field(default=None, repr=False)

    # --- One's own bells ---

    def _person(self, conn: Any, user_id: int, public_id: str) -> int:
        """The id of who `public_id` is, as `user_id` may see it: 404 for
        an unknown one and for one kept apart, 422 for oneself."""
        try:
            wanted = UUID(public_id)
        except ValueError:
            raise HTTPException(404, NO_PROFILE) from None
        row = conn.execute(
            "SELECT u.id FROM users u WHERE u.public_id = %(wanted)s AND NOT "
            + apart_sql("%(me)s", "u.id"),
            {"wanted": wanted, "me": user_id},
        ).fetchone()
        if row is None:
            raise HTTPException(404, NO_PROFILE)
        of_user_id: int = row["id"]
        if of_user_id == user_id:
            raise AccountError(422, "invalid_request", OWN_BELL)
        return of_user_id

    def read(self, user_id: int, public_id: str) -> LiveBellBody:
        """On only while the follow lasts: a bell left after it says off."""
        with self.database.connect() as conn:
            of_user_id = self._person(conn, user_id, public_id)
            row = conn.execute(
                "SELECT 1 FROM live_bells b WHERE b.user_id = %(me)s"
                " AND b.of_user_id = %(of)s AND "
                + follows_sql("b.user_id", "b.of_user_id"),
                {"me": user_id, "of": of_user_id},
            ).fetchone()
        return LiveBellBody(on=row is not None)

    def turn_on(self, user_id: int, public_id: str) -> None:
        """Again on a bell already on changes nothing: not when it was last
        told either."""
        now = self.now()
        with self.database.connect() as conn:
            of_user_id = self._person(conn, user_id, public_id)
            followed = conn.execute(
                "SELECT " + follows_sql("%(me)s", "%(of)s") + " AS followed",
                {"me": user_id, "of": of_user_id},
            ).fetchone()
            if followed is None or not followed["followed"]:
                raise AccountError(422, "invalid_request", NOT_FOLLOWED)
            conn.execute(
                "INSERT INTO live_bells (user_id, of_user_id, created_at)"
                " VALUES (%s, %s, %s) ON CONFLICT (user_id, of_user_id) DO NOTHING",
                (user_id, of_user_id, now),
            )

    def turn_off(self, user_id: int, public_id: str) -> None:
        with self.database.connect() as conn:
            of_user_id = self._person(conn, user_id, public_id)
            conn.execute(
                "DELETE FROM live_bells WHERE user_id = %s AND of_user_id = %s",
                (user_id, of_user_id),
            )

    # --- The round ---

    def tell_due(self) -> int:
        """One round: the bells of who began a live are told, once; how
        many. The rows are taken first and told after the commit, so a
        notification is never sent for a row another process holds."""
        now = self.now()
        with self.database.connect() as conn:
            due = take_due(conn, now)
        if due:
            self.tell_all([started.event() for started in due])
        self._clean(now)
        return len(due)

    def _clean(self, now: datetime) -> None:
        """The bells whose follow ended, deleted; at most every
        CLEAN_EVERY."""
        if self._cleaned_at is not None and now - self._cleaned_at < CLEAN_EVERY:
            return
        self._cleaned_at = now
        with self.database.connect() as conn:
            conn.execute(STALE_SQL, {"limit": MAX_CLEANED})


class LiveBellRound:
    """`tell_due` every ROUND_EVERY_S, in a thread of its own, while the app
    serves: started and stopped around its lifespan (install_live_bells), so
    it never runs on a database already closed. A round that tells nobody
    writes nothing in the log."""

    def __init__(self, bells: LiveBells, every_s: float = ROUND_EVERY_S) -> None:
        self.bells = bells
        self.every_s = every_s
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run, name="live-bells", daemon=True
        )
        self._thread.start()

    def stop(self) -> None:
        """No more rounds; one under way ends before this returns."""
        self._stop.set()
        thread, self._thread = self._thread, None
        if thread is not None:
            thread.join()

    def _run(self) -> None:
        while not self._stop.wait(self.every_s):
            try:
                told = self.bells.tell_due()
                if told:
                    log.info("live bells: %d told", told)
            except Exception:
                log.exception("live bells: the round failed")


# --- The endpoints ---


def live_bells_of(accounts: Annotated[Accounts, Depends(accounts_of)]) -> LiveBells:
    """In the database of the accounts, on the same clock. The endpoints
    tell nobody: only the round does."""
    return LiveBells(accounts.database, accounts.now)


Bells = Annotated[LiveBells, Depends(live_bells_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}


def live_bell_routes() -> APIRouter:
    router = APIRouter(tags=["live"], responses=ACCOUNT_ERRORS)

    @router.get("/users/{public_id}/live-bell", responses=NOT_FOUND)
    def live_bell(public_id: str, bells: Bells, user: Me) -> LiveBellBody:
        return bells.read(user.id, public_id)

    @router.put("/users/{public_id}/live-bell", status_code=204, responses=NOT_FOUND)
    def turn_live_bell_on(public_id: str, bells: Bells, user: Me) -> Response:
        bells.turn_on(user.id, public_id)
        return Response(status_code=204)

    @router.delete("/users/{public_id}/live-bell", status_code=204, responses=NOT_FOUND)
    def turn_live_bell_off(public_id: str, bells: Bells, user: Me) -> Response:
        bells.turn_off(user.id, public_id)
        return Response(status_code=204)

    return router


def install_live_bells(app: FastAPI) -> None:
    """After install_live_shares and install_push: the round reads the
    shares and tells through the app's pusher, the one it finds at each
    round. Without a database the endpoints answer 503, as the others of
    the accounts, and there is no round."""
    accounts: Accounts | None = app.state.accounts
    if accounts is not None:

        def tell_all(events: Sequence[PushEvent]) -> None:
            pusher: Pusher | None = getattr(app.state, "pusher", None)
            if pusher is not None:
                pusher.notify_all(events)

        bells = LiveBells(accounts.database, accounts.now, tell_all)
        round_ = LiveBellRound(bells)
        app.state.live_bells = bells
        app.state.live_bell_round = round_
        _around_lifespan(app, round_)
    app.include_router(live_bell_routes())


def _around_lifespan(app: FastAPI, round_: LiveBellRound) -> None:
    inner = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(app_: FastAPI) -> AsyncIterator[Any]:
        async with inner(app_) as state:
            round_.start()
            try:
                yield state
            finally:
                round_.stop()

    app.router.lifespan_context = lifespan
