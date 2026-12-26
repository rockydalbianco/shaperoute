"""Live cheers: one tap of who sees somebody active, and the thanks at the
end (TASK-592 part B, ADR-0456, docs/API.md, «Il tifo dal vivo»).

Who sees a person active now may send one of four ready cheers (the user's
choice 3: never a free text): POST /users/{public_id}/live-cheers. «Sees»
is asked again at every cheer, with the rules that already say it: the live
view's (live_shares.MAY_SEE_SQL: a follower, one the share was sent to,
anyone for a share of everyone) or the Live map's (live_map.shown_share: a
stranger too, when the person chose everyone, but not while the map hides
the share: its first minutes, near where it began, slow or still). A cheer
is sent to a person, not to a
share: a stranger never learns the id of a share. Nobody to cheer, somebody
kept apart, somebody not out and an unknown id are the same 404.

One cheer for each sender every CHEER_EVERY on the same activity (choice
6). The owner's phone is told at most once every ALERT_EVERY for an
activity (choice 7): the first cheer at once, those of the next
ALERT_EVERY summed in one notification at its end. A cheer that finds others
still waiting (the summed alert is late) joins them, and a summed alert that
finds another one too near waits again: never two in a row. Push only: no line in
the bell and none in the daily email, which would outlive the cheer.

Muted, for one activity (PUT /me/live-shares/{id}/cheers/mute) or for all
(PUT /me/live-cheers), the cheers are silent: no notification and no line
for the owner. They are still counted, so the end can say how many people
cheered and thank them (POST /me/live-shares/{id}/cheers/thanks): one tap,
a notification to each sender, once.

Who cheered is kept KEPT, the 7 days of the privacy page (approved by the
user 2026-12-08), then deleted: every reading leaves the older ones out,
and they are deleted at most every CLEAN_EVERY by whatever request comes
to this module. Never a position here, and never one in the logs.
"""

from __future__ import annotations

import logging
import math
import threading
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict

from shaperoute_api.access import RateLimiter, refuse
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.follows import PersonBody, _person, apart_sql, person_columns
from shaperoute_api.live_map import shown_share
from shaperoute_api.live_shares import MAY_SEE_SQL, UNKNOWN_SHARE
from shaperoute_api.push import Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

# The user's choices of 2026-12-08 (tasks/TASK-592.md, choices 6 and 7).
CHEER_EVERY = timedelta(minutes=5)
ALERT_EVERY = timedelta(seconds=30)
# How old a cheer a summed alert still tells of.
SUMMED_WITHIN = 2 * ALERT_EVERY
# The privacy page: «MuW keeps who cheered you for 7 days».
KEPT = timedelta(days=7)
CLEAN_EVERY = timedelta(minutes=10)
# One sender, to everybody it sees: more is not a person tapping.
CHEERS_PER_MINUTE = 20
# What one reading of an activity's cheers holds, the newest.
MAX_LINES = 50

NOBODY_OUT = "Nobody to cheer here: this person is not out where you can see them."
OWN_CHEER = "A cheer goes to somebody else."
TOO_SOON = "One cheer every five minutes for the same activity: wait a moment."
TOO_MANY_CHEERS = "Too many cheers in a minute: wait a moment."

Cheer = Literal["bravo", "go", "clap", "fire"]
Later = Callable[[float, Callable[[], None]], object]


class LiveCheerRequestBody(BaseModel):
    """POST /users/{public_id}/live-cheers:
    packages/shared-types/fixtures/live-cheer-request.json."""

    model_config = ConfigDict(extra="forbid")

    cheer: Cheer


class LiveCheerSentBody(BaseModel):
    """The cheer was sent: packages/shared-types/fixtures/live-cheer-sent.json."""

    cheer: Cheer
    again_at: datetime
    """When the same activity takes the sender's next cheer."""


class LiveCheerBody(BaseModel):
    """One cheer, as who received it reads it."""

    id: UUID
    person: PersonBody
    cheer: Cheer
    at: datetime


class LiveCheersBody(BaseModel):
    """GET /me/live-shares/{id}/cheers:
    packages/shared-types/fixtures/live-cheers.json."""

    cheers: list[LiveCheerBody]
    """In their order; none while the cheers are muted."""
    people: int
    """How many people cheered this activity, muted or not."""
    muted: bool
    thanked: bool
    """Everybody who cheered so far was thanked."""


class LiveCheerPrefBody(BaseModel):
    """GET and PUT /me/live-cheers:
    packages/shared-types/fixtures/live-cheer-pref.json."""

    model_config = ConfigDict(extra="forbid")

    muted: bool
    """Cheers silent for every activity, the switch of «Settings»."""


class TooSoon(Exception):
    """The sender's next cheer to this activity is `wait_s` away."""

    def __init__(self, wait_s: float) -> None:
        super().__init__(TOO_SOON)
        self.wait_s = wait_s


def _later(delay_s: float, task: Callable[[], None]) -> object:
    timer = threading.Timer(delay_s, task)
    timer.daemon = True
    timer.start()
    return timer


@dataclass
class CheerAlerts:
    """What the module keeps between two requests, in memory as push.py
    keeps what it sent: the activities that wait for their summed alert, and
    when the old cheers were last deleted. A restart forgets both: a summed
    alert not sent yet is lost, its cheers are still read and counted."""

    later: Later = _later
    _lock: threading.Lock = field(default_factory=threading.Lock)
    _waiting: set[UUID] = field(default_factory=set)
    _cleaned_at: datetime | None = None

    def wait(self, share_id: UUID, delay_s: float, task: Callable[[], None]) -> None:
        """`task` once, `delay_s` from now, unless the share waits already."""
        with self._lock:
            if share_id in self._waiting:
                return
            self._waiting.add(share_id)

        def run() -> None:
            with self._lock:
                self._waiting.discard(share_id)
            try:
                task()
            except Exception:
                log.exception("live cheers: a summed alert failed")

        self.later(max(0.0, delay_s), run)

    def clean_due(self, now: datetime) -> bool:
        """Whether the old cheers are to be deleted now; said once."""
        with self._lock:
            if self._cleaned_at is not None and now - self._cleaned_at < CLEAN_EVERY:
                return False
            self._cleaned_at = now
            return True


# --- In the SQL ---

# The newest share of %(owner)s that is live and that %(viewer)s may open
# (live_shares.py's rule of the live view).
OPEN_SHARE_SQL = (
    "SELECT s.id FROM live_shares s"
    " WHERE s.user_id = %(owner)s AND s.stopped_at IS NULL"
    " AND s.finished_at IS NULL AND s.expires_at > %(now)s"
    f" AND {MAY_SEE_SQL}"
    " ORDER BY s.created_at DESC, s.id LIMIT 1"
)
# The cheers %(me)s got on a share and may still read: of the last KEPT, and
# not of somebody now kept apart.
_MINE_SQL = (
    " FROM live_cheers c WHERE c.share_id = %(share)s AND c.to_user_id = %(me)s"
    " AND c.created_at > %(kept)s AND NOT " + apart_sql("%(me)s", "c.from_user_id")
)
# The cheers of a share its owner was not told of yet, that a summed alert
# would take.
_WAITING_SQL = (
    " FROM live_cheers WHERE share_id = %(share)s AND alerted_at IS NULL"
    " AND created_at > %(since)s"
)
# When the owner's phone was last told of a cheer on a share.
_ALERTED_SQL = "SELECT max(alerted_at) AS at FROM live_cheers WHERE share_id = %s"
COUNT_SQL = (
    "SELECT count(DISTINCT c.from_user_id) AS people,"
    " count(*) FILTER (WHERE c.thanked_at IS NULL) AS unthanked" + _MINE_SQL
)
LINES_SQL = (
    f"SELECT c.id, c.cheer, c.created_at, {person_columns(True)}"
    " FROM live_cheers c JOIN users u ON u.id = c.from_user_id"
    " LEFT JOIN profile_photos p ON p.user_id = u.id"
    " WHERE c.share_id = %(share)s AND c.to_user_id = %(me)s"
    " AND c.created_at > %(kept)s AND NOT "
    + apart_sql("%(me)s", "c.from_user_id")
    + " AND (%(after)s::timestamptz IS NULL OR c.created_at > %(after)s)"
    " ORDER BY c.created_at DESC, c.id DESC LIMIT %(limit)s"
)


def _uuid(value: str, missing: str) -> UUID:
    try:
        return UUID(value)
    except ValueError:
        raise HTTPException(404, missing) from None


def _muted(conn: Any, owner_id: int, share_id: UUID) -> bool:
    """Silent for this activity, or for every one."""
    row = conn.execute(
        "SELECT EXISTS (SELECT 1 FROM live_cheer_mutes WHERE share_id = %s)"
        " OR EXISTS (SELECT 1 FROM live_cheer_prefs WHERE user_id = %s AND muted)"
        " AS muted",
        (share_id, owner_id),
    ).fetchone()
    return bool(row["muted"])


def _mine(conn: Any, user_id: int, share_id: str) -> UUID:
    """The share as its owner names it. 404 for one of somebody else; a
    share whose row is gone already (a day after its end) is still its
    owner's while it has cheers."""
    wanted = _uuid(share_id, UNKNOWN_SHARE)
    row = conn.execute(
        "SELECT EXISTS (SELECT 1 FROM live_shares WHERE id = %(share)s"
        " AND user_id = %(me)s) OR EXISTS (SELECT 1 FROM live_cheers"
        " WHERE share_id = %(share)s AND to_user_id = %(me)s) AS mine",
        {"share": wanted, "me": user_id},
    ).fetchone()
    if not row["mine"]:
        raise HTTPException(404, UNKNOWN_SHARE)
    return wanted


def _owned(conn: Any, user_id: int, share_id: str) -> UUID:
    """A share whose row is there and is the account's; 404 otherwise."""
    wanted = _uuid(share_id, UNKNOWN_SHARE)
    row = conn.execute(
        "SELECT 1 FROM live_shares WHERE id = %s AND user_id = %s FOR UPDATE",
        (wanted, user_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, UNKNOWN_SHARE)
    return wanted


@dataclass
class LiveCheers:
    """The cheers, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    alerts: CheerAlerts
    # After the write, never raising: push.py's notify and notify_all.
    tell: Callable[[PushEvent], None]
    tell_all: Callable[[Sequence[PushEvent]], None]

    def send(self, sender_id: int, public_id: str, cheer: Cheer) -> LiveCheerSentBody:
        """One cheer to who `public_id` is, on the activity the sender sees.
        404 when it sees none, 422 to oneself, TooSoon within CHEER_EVERY."""
        now = self.now()
        wanted = _uuid(public_id, NOBODY_OUT)
        cheer_id = uuid4()
        with self.database.connect() as conn:
            owner = conn.execute(
                "SELECT id FROM users WHERE public_id = %s", (wanted,)
            ).fetchone()
            if owner is None:
                raise HTTPException(404, NOBODY_OUT)
            owner_id: int = owner["id"]
            if owner_id == sender_id:
                raise AccountError(422, "invalid_request", OWN_CHEER)
            # One sender's cheers one at a time, and one owner's alerts:
            # both accounts, in the order of their ids. Not their keys: a
            # message that carries a live (messages.py) writes who receives
            # it and then who sends it, and where a cheer takes the two the
            # other way round neither would let the other end.
            conn.execute(
                "SELECT 1 FROM users WHERE id = ANY(%s) ORDER BY id"
                " FOR NO KEY UPDATE",
                ([sender_id, owner_id],),
            )
            share_id = self._seen(conn, sender_id, owner_id, now)
            if share_id is None:
                raise HTTPException(404, NOBODY_OUT)
            last = conn.execute(
                "SELECT max(created_at) AS at FROM live_cheers"
                " WHERE share_id = %s AND from_user_id = %s",
                (share_id, sender_id),
            ).fetchone()["at"]
            if last is not None and now - last < CHEER_EVERY:
                raise TooSoon((last + CHEER_EVERY - now).total_seconds())
            silent = _muted(conn, owner_id, share_id)
            alerted = conn.execute(_ALERTED_SQL, (share_id,)).fetchone()["at"]
            others = conn.execute(
                "SELECT EXISTS (SELECT 1" + _WAITING_SQL + ") AS wait",
                {"share": share_id, "since": now - SUMMED_WITHIN},
            ).fetchone()["wait"]
            alone = not silent and (
                alerted is None or (now - alerted >= ALERT_EVERY and not others)
            )
            conn.execute(
                "INSERT INTO live_cheers (id, share_id, to_user_id, from_user_id,"
                " cheer, created_at, alerted_at) VALUES (%s, %s, %s, %s, %s, %s, %s)",
                (
                    cheer_id,
                    share_id,
                    owner_id,
                    sender_id,
                    cheer,
                    now,
                    now if alone else None,
                ),
            )
        if alone:
            self.tell(
                PushEvent(
                    "live_cheer",
                    sender_id,
                    owner_id,
                    reaction=cheer,
                    key=str(cheer_id),
                    live_share_id=share_id,
                )
            )
        elif not silent:
            assert alerted is not None
            wait_s = (alerted + ALERT_EVERY - now).total_seconds()
            self.alerts.wait(share_id, wait_s, lambda: self.sum_up(share_id))
        self._clean(now)
        return LiveCheerSentBody(cheer=cheer, again_at=now + CHEER_EVERY)

    def _seen(
        self, conn: Any, viewer_id: int, owner_id: int, now: datetime
    ) -> UUID | None:
        """The owner's activity the viewer sees now: in the live view, else
        on the Live map."""
        row = conn.execute(
            OPEN_SHARE_SQL, {"viewer": viewer_id, "owner": owner_id, "now": now}
        ).fetchone()
        if row is not None:
            found: UUID = row["id"]
            return found
        return shown_share(conn, viewer_id, owner_id, now)

    def sum_up(self, share_id: UUID) -> None:
        """The cheers of a share its owner was not told of yet, in one
        notification: the last sender's name, and how many others. The
        owner's row is locked, as `send` locks it: a cheer is either in this
        sum or comes after it. Within ALERT_EVERY of the last alert it waits
        again."""
        with self.database.connect() as conn:
            owner = conn.execute(
                "SELECT id FROM users WHERE id = (SELECT to_user_id FROM live_cheers"
                " WHERE share_id = %s LIMIT 1) FOR UPDATE",
                (share_id,),
            ).fetchone()
            if owner is None:
                return
            owner_id: int = owner["id"]
            now = self.now()
            rows = conn.execute(
                "SELECT id, from_user_id, cheer"
                + _WAITING_SQL
                + " ORDER BY created_at, id FOR UPDATE",
                {"share": share_id, "since": now - SUMMED_WITHIN},
            ).fetchall()
            if not rows:
                return
            last = conn.execute(_ALERTED_SQL, (share_id,)).fetchone()["at"]
            wait_s = 0.0 if last is None else (last + ALERT_EVERY - now).total_seconds()
            silent = _muted(conn, owner_id, share_id)
            if wait_s <= 0:
                conn.execute(
                    "UPDATE live_cheers SET alerted_at = %s WHERE id = ANY(%s)",
                    (now, [row["id"] for row in rows]),
                )
        if wait_s > 0:
            self.alerts.wait(share_id, wait_s, lambda: self.sum_up(share_id))
            return
        if silent:
            return
        newest = rows[-1]
        others = len({row["from_user_id"] for row in rows} - {newest["from_user_id"]})
        if others == 0:
            event = PushEvent(
                "live_cheer",
                newest["from_user_id"],
                owner_id,
                reaction=newest["cheer"],
                key=str(newest["id"]),
                live_share_id=share_id,
            )
        else:
            event = PushEvent(
                "live_cheer_many",
                newest["from_user_id"],
                owner_id,
                number=others,
                key=str(newest["id"]),
                live_share_id=share_id,
            )
        self.tell(event)

    def cheers(self, user_id: int, share_id: str, after: str | None) -> LiveCheersBody:
        """What the owner reads during its activity and at its end: the
        cheers after the one it read last, and how many people cheered."""
        now = self.now()
        last = None if after is None else _uuid(after, UNKNOWN_SHARE)
        with self.database.connect() as conn:
            wanted = _mine(conn, user_id, share_id)
            params: dict[str, Any] = {
                "share": wanted,
                "me": user_id,
                "kept": now - KEPT,
            }
            count = conn.execute(COUNT_SQL, params).fetchone()
            muted = _muted(conn, user_id, wanted)
            rows = []
            if not muted:
                since = None
                if last is not None:
                    read = conn.execute(
                        "SELECT created_at FROM live_cheers"
                        " WHERE id = %s AND share_id = %s AND to_user_id = %s",
                        (last, wanted, user_id),
                    ).fetchone()
                    since = None if read is None else read["created_at"]
                rows = conn.execute(
                    LINES_SQL, {**params, "after": since, "limit": MAX_LINES}
                ).fetchall()
        self._clean(now)
        return LiveCheersBody(
            cheers=[
                LiveCheerBody(
                    id=row["id"],
                    person=_person(row),
                    cheer=row["cheer"],
                    at=row["created_at"],
                )
                for row in reversed(rows)
            ],
            people=count["people"],
            muted=muted,
            thanked=count["people"] > 0 and count["unthanked"] == 0,
        )

    def mute(self, user_id: int, share_id: str, muted: bool) -> None:
        """«Mute cheers» for one activity, on or off. Twice is once."""
        now = self.now()
        with self.database.connect() as conn:
            wanted = _owned(conn, user_id, share_id)
            if muted:
                conn.execute(
                    "INSERT INTO live_cheer_mutes (share_id, muted_at) VALUES (%s, %s)"
                    " ON CONFLICT (share_id) DO NOTHING",
                    (wanted, now),
                )
            else:
                conn.execute(
                    "DELETE FROM live_cheer_mutes WHERE share_id = %s", (wanted,)
                )

    def pref(self, user_id: int) -> LiveCheerPrefBody:
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT muted FROM live_cheer_prefs WHERE user_id = %s", (user_id,)
            ).fetchone()
        return LiveCheerPrefBody(muted=row is not None and row["muted"])

    def choose(self, user_id: int, body: LiveCheerPrefBody) -> LiveCheerPrefBody:
        with self.database.connect() as conn:
            conn.execute(
                "INSERT INTO live_cheer_prefs (user_id, muted, updated_at)"
                " VALUES (%s, %s, %s) ON CONFLICT (user_id) DO UPDATE"
                " SET muted = EXCLUDED.muted, updated_at = EXCLUDED.updated_at",
                (user_id, body.muted, self.now()),
            )
        return body

    def thank(self, user_id: int, share_id: str) -> None:
        """«Say thanks»: everybody who cheered this activity and was not
        thanked yet is told, once. Nobody to thank is no error."""
        now = self.now()
        with self.database.connect() as conn:
            wanted = _mine(conn, user_id, share_id)
            rows = conn.execute(
                "UPDATE live_cheers c SET thanked_at = %(now)s"
                " WHERE c.share_id = %(share)s AND c.to_user_id = %(me)s"
                " AND c.thanked_at IS NULL AND c.created_at > %(kept)s"
                " AND NOT "
                + apart_sql("%(me)s", "c.from_user_id")
                + " RETURNING c.from_user_id",
                {"now": now, "share": wanted, "me": user_id, "kept": now - KEPT},
            ).fetchall()
        senders = sorted({row["from_user_id"] for row in rows})
        self.tell_all(
            [
                PushEvent("live_cheer_thanks", user_id, sender, key=str(wanted))
                for sender in senders
            ]
        )
        self._clean(now)

    def _clean(self, now: datetime) -> None:
        """The cheers older than KEPT, deleted; at most every CLEAN_EVERY.
        Never raises: it is nobody's request."""
        if not self.alerts.clean_due(now):
            return
        try:
            with self.database.connect() as conn:
                conn.execute(
                    "DELETE FROM live_cheers WHERE created_at <= %s", (now - KEPT,)
                )
        except Exception:
            log.exception("live cheers: the old ones were not deleted")


# --- The endpoints ---


def live_cheers_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> LiveCheers:
    """In the database of the accounts, on the same clock; told by the
    app's pusher, when there is one."""
    pusher: Pusher | None = getattr(request.app.state, "pusher", None)
    return LiveCheers(
        accounts.database,
        accounts.now,
        request.app.state.live_cheer_alerts,
        (lambda event: None) if pusher is None else pusher.notify,
        (lambda events: None) if pusher is None else pusher.notify_all,
    )


Cheers = Annotated[LiveCheers, Depends(live_cheers_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}
SEND_ERRORS: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorBody},
    429: {"model": ErrorBody},
}


def live_cheer_routes() -> APIRouter:
    router = APIRouter(tags=["live"], responses=ACCOUNT_ERRORS)

    @router.post(
        "/users/{public_id}/live-cheers",
        status_code=201,
        response_model=LiveCheerSentBody,
        responses=SEND_ERRORS,
    )
    def send_live_cheer(
        public_id: str,
        body: LiveCheerRequestBody,
        request: Request,
        cheers: Cheers,
        user: Me,
    ) -> Any:
        limiter: RateLimiter = request.app.state.live_cheer_limiter
        wait = limiter.wait_s(f"cheer:{user.id}")
        if wait > 0:
            return _wait(TOO_MANY_CHEERS, wait)
        try:
            return cheers.send(user.id, public_id, body.cheer)
        except TooSoon as soon:
            return _wait(TOO_SOON, soon.wait_s)

    @router.get("/me/live-shares/{share_id}/cheers", responses=NOT_FOUND)
    def live_cheers(
        share_id: str,
        cheers: Cheers,
        user: Me,
        after: Annotated[str | None, Query(max_length=36)] = None,
    ) -> LiveCheersBody:
        return cheers.cheers(user.id, share_id, after)

    @router.put(
        "/me/live-shares/{share_id}/cheers/mute", status_code=204, responses=NOT_FOUND
    )
    def mute_live_cheers(share_id: str, cheers: Cheers, user: Me) -> Response:
        cheers.mute(user.id, share_id, True)
        return Response(status_code=204)

    @router.delete(
        "/me/live-shares/{share_id}/cheers/mute", status_code=204, responses=NOT_FOUND
    )
    def unmute_live_cheers(share_id: str, cheers: Cheers, user: Me) -> Response:
        cheers.mute(user.id, share_id, False)
        return Response(status_code=204)

    @router.post(
        "/me/live-shares/{share_id}/cheers/thanks",
        status_code=204,
        responses=NOT_FOUND,
    )
    def thank_for_live_cheers(share_id: str, cheers: Cheers, user: Me) -> Response:
        cheers.thank(user.id, share_id)
        return Response(status_code=204)

    @router.get("/me/live-cheers")
    def live_cheer_pref(cheers: Cheers, user: Me) -> LiveCheerPrefBody:
        return cheers.pref(user.id)

    @router.put("/me/live-cheers")
    def choose_live_cheers(
        body: LiveCheerPrefBody, cheers: Cheers, user: Me
    ) -> LiveCheerPrefBody:
        return cheers.choose(user.id, body)

    return router


def _wait(message: str, wait_s: float) -> Any:
    return refuse(
        429,
        "too_many_requests",
        message,
        **{"Retry-After": str(max(1, math.ceil(wait_s)))},
    )


def install_live_cheers(app: FastAPI) -> None:
    """After install_live_map and install_push: a cheer reads the shares
    and the map, and tells through the pusher. Without a database the
    endpoints answer 503, as the others of the accounts."""
    app.state.live_cheer_limiter = RateLimiter(CHEERS_PER_MINUTE)
    app.state.live_cheer_alerts = CheerAlerts()
    app.include_router(live_cheer_routes())
