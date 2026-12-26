"""«Share live activity» (TASK-424, ADR-0352, docs/API.md, «Live shares»): a
link that shows a recording live, on a page of the site, to whoever has it,
without the app or an account.

POST /me/live-shares makes the link: a random token of 128 bits, kept only
as its SHA-256, given back once inside the page's address
(`https://getmuw.app/live/#<token>`). A new link stops the account's links
of activities not finished yet. At most MAX_SHARES_PER_DAY a day.

POST /me/live-shares/{id}/updates is what the phone sends every 15 s: the
new points, the numbers of the moment and whether the activity goes on, is
paused or is finished. The first «finished» leaves the link one hour more
(AFTER_FINISH), with its summary; no link lasts more than LINK_LIFE.

DELETE /me/live-shares/{id} stops it: the link shows nothing from then on,
and its points and numbers are deleted at once.

GET /live?t=<token>&after=<seq> is the page's, open without the API key
(access.OPEN_PATHS): what the link shows, with the points after `after`.
The token goes in the query, which the access log does not write
(ADR-0096); the answer may be read by the site only (SITE_ORIGIN). An
unknown token and an expired one answer the same.

LiveShareSweep deletes, every SWEEP_EVERY_S, the points and numbers of the
links that expired, and the rows a day later. The log never writes a
position (ADR-0092). Deleting the account deletes its links.

A safety check-in's warning (TASK-597 part A3b, the user's answer 6 of
2026-12-12) does not make a share last longer for anyone: the contacts it
warned, and only they, keep it CONTACTS_WINDOW after the warning while the
check-in's link is open (contacts_until_sql). The link of the contacts is
safety_checkins.py's; here, the people on MuW it warned (GET
/live-shares/{id}) and the sweep, which keeps the points until then. A
check-in that has not warned yet keeps the share CHECKIN_GRACE past its end
for the phone and the sweep only (grace_until_sql): the warning that comes
right after the end has a position to show; everyone else sees it expired.

In the app too (TASK-468 part A1a, ADR-0381): one share of a recording, seen
in more ways. The link is one of them, now optional (`link`, and POST
/me/live-shares/{id}/link makes it later); the others are the people chosen
in the chat (POST /me/live-shares/{id}/send, live_share_recipients) and the
Feed (`audience_feed`: the followers or everyone), changed with PATCH
/me/live-shares/{id}. GET /live-shares/{id} is what a signed-in viewer sees,
with the account's token: 404 to whoever may not, as for a share that is not
there, and never across a block or a hidden account. The heart rate reaches
those viewers only when `heart_visible` is on; the link shows it as before.

A share may carry a live video on YouTube or Twitch (TASK-667 part B1,
ADR-0486, live_videos.py): where it is, never the video. GET
/live-shares/{id} gives it to who may open the share (`video`); GET /live
does not, until the page shows it (part D).
"""

from __future__ import annotations

import hashlib
import logging
import math
import re
import secrets
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from shaperoute_api.access import RateLimiter, refuse
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import CLOCK_AHEAD, RunActivity
from shaperoute_api.db import Database
from shaperoute_api.follows import apart_sql, followed_by_sql
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

SITE_ORIGIN = "https://getmuw.app"
# After the `#` the token never reaches the site's server nor a Referer.
LIVE_PAGE = f"{SITE_ORIGIN}/live/#"
TOKEN_BYTES = 16
# What secrets.token_urlsafe(TOKEN_BYTES) gives: 22 characters.
TOKEN_PATTERN = re.compile(r"^[A-Za-z0-9_-]{22}$")
# The user's choices of 2026-11-09 (tasks/TASK-424.md).
LINK_LIFE = timedelta(hours=24)
AFTER_FINISH = timedelta(hours=1)
# The empty row of a link that ended, so its page can say it was stopped.
KEEP_ROW = timedelta(hours=24)
# How long the contacts a safety check-in warned keep its share after the
# warning (safety_checkins.ALERT_LINK_LIFE), while its link is open.
CONTACTS_WINDOW = timedelta(hours=24)
_WINDOW_SQL = f"interval '{int(CONTACTS_WINDOW.total_seconds())} seconds'"
# How long a share whose safety check-in is still waiting (armed, asking)
# goes on taking and keeping points past its end, seen by nobody: the
# warning comes at least safety_checkins.ANSWER_WITHIN after the end.
CHECKIN_GRACE = timedelta(minutes=15)
_GRACE_SQL = f"interval '{int(CHECKIN_GRACE.total_seconds())} seconds'"
MAX_SHARES_PER_DAY = 20
MAX_POINTS_PER_UPDATE = 200
# A day at one point every 5 s is 17 280. Past it the new points go before
# the share's end (the first one hides the start on the Live map), the
# oldest after it: the contacts a safety check-in warned keep the share
# another day (CONTACTS_WINDOW) and must see where the person is now.
MAX_POINTS = 20_000
POINTS_PER_PAGE = 2_000
# A page asks every 10 s: a family of viewers stays far below.
VIEWS_PER_MINUTE = 120
# Points a little older than the link: the fix that came while it was made.
EARLY_POINT = timedelta(minutes=5)
# A point stamped more than this ahead of the server is kept at the
# server's time (TASK-592, review of #2317): the map's looks back
# (live_map.py) walk a share's points from the newest, and points up to
# CLOCK_AHEAD ahead would make every look walk the whole share. Refusing
# them instead would lose the whole live of a phone whose clock is a few
# minutes ahead: the app drops an update that is refused.
LIVE_CLOCK_AHEAD = timedelta(minutes=2)
SWEEP_EVERY_S = 300.0
# The chat (TASK-468, ADR-0381): people a share goes to in one request, and
# requests a minute for an account, as the messages' 20 a minute.
MAX_RECIPIENTS = 20
SENDS_PER_MINUTE = 20

UNKNOWN_SHARE = "No live share with this id."
TOO_MANY_SENDS = "Too many live shares sent in a minute: wait a moment."
SHARE_ENDED = "This live share has ended: make a new one."
CHECKIN_OPEN = "A safety check-in is still open: say you are OK first."
TOO_MANY_SHARES = f"At most {MAX_SHARES_PER_DAY} live shares a day: try again tomorrow."
TOO_MANY_VIEWS = "Too many requests for this link in a minute: wait a moment."
POINT_OUT_OF_TIME = "A point is from before the link or from the future."

LiveState = Literal["live", "paused", "finished"]
LiveStatus = Literal["live", "paused", "finished", "stopped", "expired"]
# Who sees the share in the Feed (TASK-468, the user's choice 1): nobody,
# the owner's followers, or everyone with an account.
LiveAudience = Literal["none", "followers", "everyone"]


def token_hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


class LiveShareRequestBody(BaseModel):
    """POST /me/live-shares: packages/shared-types/fixtures/live-share-request.json."""

    model_config = ConfigDict(extra="forbid")

    activity: RunActivity
    pool_length_m: float | None = Field(
        default=None, ge=10, le=100, allow_inf_nan=False
    )
    """A swim in a pool: its pool, and the page shows lengths with no map."""
    link: bool = True
    """Make the link now. False for a share only in the chat or the Feed:
    `url` is then null, and POST /me/live-shares/{id}/link makes it later."""
    audience_feed: LiveAudience = "none"
    heart_visible: bool = False
    """The heart rate to the viewers in the app; the link always shows it."""


class LiveAudienceBody(BaseModel):
    """PATCH /me/live-shares/{id}: what is given changes, the rest stays."""

    model_config = ConfigDict(extra="forbid")

    audience_feed: LiveAudience | None = None
    heart_visible: bool | None = None


class LiveShareSendBody(BaseModel):
    """POST /me/live-shares/{id}/send: fixtures/live-share-send-request.json.
    The people, by their public_id."""

    model_config = ConfigDict(extra="forbid")

    to: list[UUID] = Field(min_length=1, max_length=MAX_RECIPIENTS)


class LiveShareSentBody(BaseModel):
    """Who can now see the share, and who not: no such account, oneself,
    or kept apart by a block or a hidden account (the same answer for all)."""

    sent: list[str]
    skipped: list[str]


class LivePointBody(BaseModel):
    """A fix, exact as the phone took it."""

    model_config = ConfigDict(extra="forbid")

    lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    lon: float = Field(ge=-180, le=180, allow_inf_nan=False)
    at: AwareDatetime


class LiveStatsBody(BaseModel):
    """The numbers of the moment, as the recording screen has them. The page
    works out the average pace or speed from distance and time."""

    model_config = ConfigDict(extra="forbid")

    distance_m: int = Field(default=0, ge=0, le=2_000_000)
    duration_s: int = Field(default=0, ge=0, le=200_000)
    """Without the pauses, at the time of the update."""
    climb_m: int | None = Field(default=None, ge=0, le=50_000)
    kcal: int | None = Field(default=None, ge=0, le=50_000)
    heart_bpm: int | None = Field(default=None, ge=25, le=250)
    """From a watch, when it sends it: shown, the user's choice 3."""
    lengths: int | None = Field(default=None, ge=0, le=1_000)
    """A swim in a pool: the lengths the app estimates."""
    exercise: str | None = Field(default=None, min_length=1, max_length=80)
    """At the gym: the exercise in progress."""
    # A paragliding flight (TASK-305 parts R, ADR-0375, the user's choice
    # «Sì, numeri del volo»): the numbers of the flight. Optional, so an app
    # that does not send them and a page that does not read them work as
    # before; a server without them refuses them (extra="forbid"), so the
    # server goes out before the app and the page.
    alt_m: int | None = Field(default=None, ge=-500, le=9_000)
    """The height now, metres above the sea, from the phone's fixes."""
    max_alt_m: int | None = Field(default=None, ge=-500, le=9_000)
    """The highest so far."""
    vario_mps: float | None = Field(default=None, ge=-30, le=30, allow_inf_nan=False)
    """Climbing (+) or sinking (-), metres a second, over the last seconds."""
    speed_mps: float | None = Field(default=None, ge=0, le=100, allow_inf_nan=False)
    """The speed over the ground now, metres a second."""


class LiveUpdateBody(BaseModel):
    """POST /me/live-shares/{id}/updates: fixtures/live-share-update.json."""

    model_config = ConfigDict(extra="forbid")

    points: list[LivePointBody] = Field(
        default_factory=list, max_length=MAX_POINTS_PER_UPDATE
    )
    stats: LiveStatsBody
    state: LiveState


class LiveShareCreatedBody(BaseModel):
    """The new link: `url` carries the token, never given again; null for a
    share made without its link."""

    id: str
    url: str | None
    expires_at: datetime


class LiveShareBody(BaseModel):
    """A link as its owner sees it after an update."""

    id: str
    status: LiveStatus
    expires_at: datetime
    # TASK-468: who else sees it. An app of before does not read them.
    link: bool = True
    audience_feed: LiveAudience = "none"
    heart_visible: bool = False


class LiveVideoBody(BaseModel):
    """The live video of a share (TASK-667, live_videos.py): where it is on
    its platform, never a link. The app builds the player's address from the
    two."""

    platform: Literal["youtube", "twitch"]
    id: str
    """The video's id on YouTube, the channel's name on Twitch."""
    mine: bool = False
    """The viewer is the share's owner: nothing to report."""


class LiveViewBody(BaseModel):
    """GET /live: what the page shows. For a link stopped, expired or never
    made, only `status`. `points` are [lat, lon, epoch seconds]."""

    status: LiveStatus
    activity: str | None = None
    pool_length_m: float | None = None
    started_at: datetime | None = None
    updated_at: datetime | None = None
    finished_at: datetime | None = None
    expires_at: datetime | None = None
    stats: LiveStatsBody | None = None
    points: list[tuple[float, float, float]] = Field(default_factory=list)
    last_seq: int = 0
    """The `after` of the next request."""
    more: bool = False
    """More points than one answer holds: ask again at once."""
    video: LiveVideoBody | None = None
    """TASK-667: the share's live video, only from GET /live-shares/{id}."""


def _status(row: DictRow, now: datetime, until: datetime | None = None) -> LiveStatus:
    """With `until`, as a warned contact sees it: an expiry before then is
    not one (CONTACTS_WINDOW)."""
    if row["stopped_at"] is not None:
        return "stopped"
    if now >= _end(row, until):
        return "expired"
    if row["finished_at"] is not None:
        return "finished"
    return "paused" if row["paused"] else "live"


SHARE_COLUMNS = (
    "id, user_id, activity, pool_length_m::float8 AS pool_length_m, created_at,"
    " expires_at, finished_at, stopped_at, paused, stats, updated_at,"
    " token_hash IS NOT NULL AS link, audience_feed, heart_visible"
)


def _share(row: DictRow, now: datetime, until: datetime | None = None) -> LiveShareBody:
    return LiveShareBody(
        id=str(row["id"]),
        status=_status(row, now, until),
        expires_at=_end(row, until),
        link=row["link"],
        audience_feed=row["audience_feed"],
        heart_visible=row["heart_visible"],
    )


def _end(row: DictRow, until: datetime | None) -> datetime:
    end: datetime = row["expires_at"]
    return end if until is None else max(end, until)


def _ended(row: DictRow, now: datetime) -> bool:
    return _status(row, now) in ("stopped", "expired", "finished")


# A signed-in viewer (%(viewer)s) may see the share `s`: its owner; or, not
# kept apart from the owner, one it was sent to, a follower when the Feed
# is for the followers, anyone when it is for everyone. A follower of
# before the share began (TASK-592, the user's choice 16): who starts
# following while it goes on sees the next one, or this one when it is sent
# to them.
MAY_SEE_SQL = (
    "(s.user_id = %(viewer)s OR (NOT "
    + apart_sql("%(viewer)s", "s.user_id")
    + " AND (EXISTS (SELECT 1 FROM live_share_recipients r"
    " WHERE r.share_id = s.id AND r.user_id = %(viewer)s)"
    " OR (s.audience_feed = 'followers' AND "
    + followed_by_sql("%(viewer)s", "s.user_id", "s.created_at")
    + ") OR s.audience_feed = 'everyone')))"
)


def contacts_until_sql(share: str) -> str:
    """The end of the contacts' window of the share `share` (an SQL
    expression, NULL without one): CONTACTS_WINDOW after a safety check-in's
    warning, while its link is open (not closed by «I'm OK», «I've
    arrived», the owner's end of the share, or the window's end) and the
    share neither finished nor stopped (before the round closes it)."""
    return (
        f"(SELECT c.alerted_at + {_WINDOW_SQL} FROM safety_checkins c"
        " JOIN live_shares x ON x.id = c.share_id"
        f" WHERE c.share_id = {share} AND c.alerted_at IS NOT NULL"
        " AND c.closed_at IS NULL"
        " AND x.finished_at IS NULL AND x.stopped_at IS NULL)"
    )


def grace_until_sql(share: str) -> str:
    """CHECKIN_GRACE past the end of the share `share` while its safety
    check-in has not warned yet (armed, asking) and the share is neither
    finished nor stopped (an SQL expression, NULL otherwise): for the phone
    and the sweep only, never for a viewer."""
    return (
        f"(SELECT x.expires_at + {_GRACE_SQL} FROM safety_checkins c"
        " JOIN live_shares x ON x.id = c.share_id"
        f" WHERE c.share_id = {share} AND c.state IN ('armed', 'asking')"
        " AND x.finished_at IS NULL AND x.stopped_at IS NULL)"
    )


def phone_until_sql(share: str) -> str:
    """Until when the phone of the share `share` goes on sending and the
    sweep keeps its points (an SQL expression, NULL for its expires_at):
    the contacts' window, or the grace of a check-in still waiting."""
    return f"greatest({contacts_until_sql(share)}, {grace_until_sql(share)})"


def viewer_until_sql(viewer: str, share: str, owner: str) -> str:
    """As contacts_until_sql, for the signed-in viewer `viewer` only: a
    contact of this check-in, still one of the owner's who said yes,
    whether a push reached a phone of theirs or not (without one, the chat
    and the bell told them). Anybody else, NULL: the share ends at its
    expires_at."""
    return (
        f"(SELECT c.alerted_at + {_WINDOW_SQL} FROM safety_checkins c"
        " JOIN live_shares x ON x.id = c.share_id"
        f" WHERE c.share_id = {share} AND c.alerted_at IS NOT NULL"
        " AND c.closed_at IS NULL"
        " AND x.finished_at IS NULL AND x.stopped_at IS NULL"
        " AND EXISTS (SELECT 1 FROM safety_checkin_contacts cc"
        f" WHERE cc.share_id = c.share_id AND cc.contact_user_id = {viewer})"
        " AND EXISTS (SELECT 1 FROM safety_contacts sc"
        f" WHERE sc.owner_id = {owner} AND sc.contact_user_id = {viewer}"
        " AND sc.accepted_at IS NOT NULL AND sc.declined_at IS NULL))"
    )


class CheckinOpen(Exception):
    """A new share while a safety check-in of the account is still open
    (TASK-597, the user's choice of 2026-12-23): nothing closes it but its
    owner's yes. The app asks «Are you OK?», ends that one with DELETE
    /me/live-shares/{share_id}/checkin, and asks for the share again."""

    def __init__(self, share_id: UUID) -> None:
        super().__init__(CHECKIN_OPEN)
        self.share_id = share_id


class CheckinOpenDetail(BaseModel):
    """Its own code, not one of schemas.ErrorCode: that file is in the
    engine the phone carries, which has nothing to do with this."""

    code: Literal["checkin_open"] = "checkin_open"
    message: str = CHECKIN_OPEN
    share_id: str


class CheckinOpenBody(BaseModel):
    """409 checkin_open: fixtures/safety-checkin-open.json."""

    error: CheckinOpenDetail


def checkin_open_answer(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, CheckinOpen)
    detail = CheckinOpenDetail(share_id=str(exc.share_id))
    return JSONResponse(
        status_code=409, content=CheckinOpenBody(error=detail).model_dump()
    )


CHECKIN_OPEN_ANSWER: dict[int | str, dict[str, Any]] = {409: {"model": CheckinOpenBody}}


def insert_share(
    conn: Any,
    user_id: int,
    body: LiveShareRequestBody,
    now: datetime,
    planned_live_id: UUID | None = None,
) -> LiveShareCreatedBody:
    """A new share in the transaction of `conn`: at most MAX_SHARES_PER_DAY a
    day, and the account's shares of activities never finished stop, but
    CheckinOpen while one of them has a safety check-in still open. A
    planned live (TASK-468 part A2a) starts its share here too."""
    token = secrets.token_urlsafe(TOKEN_BYTES) if body.link else None
    pool = body.pool_length_m if body.activity == "swimming" else None
    # One account's links change one at a time: the count is right. Not
    # FOR UPDATE: a message of theirs with a live checks its sender's row
    # while it holds the share, and the two would wait for each other.
    conn.execute("SELECT 1 FROM users WHERE id = %s FOR NO KEY UPDATE", (user_id,))
    made = conn.execute(
        "SELECT count(*) AS n FROM live_shares"
        " WHERE user_id = %s AND created_at > %s",
        (user_id, now - timedelta(days=1)),
    ).fetchone()
    assert made is not None
    if made["n"] >= MAX_SHARES_PER_DAY:
        raise AccountError(429, "too_many_requests", TOO_MANY_SHARES)
    # The links of earlier activities never finished: one at a time. Also
    # one past its end that a safety check-in keeps (phone_until_sql).
    open_ids = [
        r["id"]
        for r in conn.execute(
            "SELECT s.id FROM live_shares s WHERE s.user_id = %s"
            " AND s.stopped_at IS NULL AND s.finished_at IS NULL"
            f" AND greatest(s.expires_at, {phone_until_sql('s.id')}) > %s"
            # The share first, then its points, as update() takes them: never
            # each waiting for the other.
            " ORDER BY s.id FOR UPDATE OF s",
            (user_id, now),
        ).fetchall()
    ]
    # Read once the shares are locked, as arming and the round lock them: a
    # check-in is there or not, never about to be. One past its share's end
    # too: that share is never stopped here, so it still reads «expired» and
    # nobody learns there was a check-in.
    watched = conn.execute(
        "SELECT c.share_id FROM safety_checkins c WHERE c.share_id = ANY(%s)"
        " AND c.state IN ('armed', 'asking', 'alerted')"
        " ORDER BY c.armed_at DESC, c.share_id LIMIT 1",
        (open_ids,),
    ).fetchone()
    if watched is not None:
        raise CheckinOpen(watched["share_id"])
    for share_id in open_ids:
        _stop(conn, share_id, now)
    row = conn.execute(
        "INSERT INTO live_shares (user_id, token_hash, activity,"
        " pool_length_m, created_at, expires_at, audience_feed,"
        " heart_visible, planned_live_id)"
        " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id, expires_at",
        (
            user_id,
            None if token is None else token_hash(token),
            body.activity,
            None if pool is None else round(pool, 2),
            now,
            now + LINK_LIFE,
            body.audience_feed,
            body.heart_visible,
            planned_live_id,
        ),
    ).fetchone()
    assert row is not None
    return LiveShareCreatedBody(
        id=str(row["id"]),
        url=None if token is None else LIVE_PAGE + token,
        expires_at=row["expires_at"],
    )


@dataclass
class LiveShares:
    """The live links, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def create(self, user_id: int, body: LiveShareRequestBody) -> LiveShareCreatedBody:
        with self.database.connect() as conn:
            return insert_share(conn, user_id, body, self.now())

    def link(self, user_id: int, share_id: str) -> LiveShareCreatedBody:
        """The link of a share, made now: a new token, so a link given
        before stops working. 410 once the share has ended."""
        now = self.now()
        token = secrets.token_urlsafe(TOKEN_BYTES)
        with self.database.connect() as conn:
            row = self._owned(conn, user_id, share_id)
            if _ended(row, now):
                raise HTTPException(410, SHARE_ENDED)
            conn.execute(
                "UPDATE live_shares SET token_hash = %s WHERE id = %s",
                (token_hash(token), row["id"]),
            )
        return LiveShareCreatedBody(
            id=str(row["id"]), url=LIVE_PAGE + token, expires_at=row["expires_at"]
        )

    def change(
        self, user_id: int, share_id: str, body: LiveAudienceBody
    ) -> LiveShareBody:
        """Who sees it in the Feed, and whether they see the heart rate. 410
        once the share has ended."""
        now = self.now()
        with self.database.connect() as conn:
            row = self._owned(conn, user_id, share_id)
            if _ended(row, now):
                raise HTTPException(410, SHARE_ENDED)
            changed = conn.execute(
                "UPDATE live_shares SET audience_feed = %s, heart_visible = %s"
                f" WHERE id = %s RETURNING {SHARE_COLUMNS}",
                (
                    body.audience_feed or row["audience_feed"],
                    (
                        row["heart_visible"]
                        if body.heart_visible is None
                        else body.heart_visible
                    ),
                    row["id"],
                ),
            ).fetchone()
            assert changed is not None
        return _share(changed, now)

    def send(
        self,
        user: UserBody,
        share_id: str,
        body: LiveShareSendBody,
        media: Any = None,
        told: Callable[[Any], None] = lambda sent: None,
    ) -> LiveShareSentBody:
        """«Send in MuW» (TASK-468 part A1b): a message with the share to
        each person, by public_id, as POST /conversations/{id}/messages
        sends it (messages.py), and `told` pushes it. Who has no account,
        oneself, one kept apart, or one the conversation is not `open` with
        (a request carries no attachment) is skipped, all the same. Sent
        twice, sent twice: each a message. 410 once the share has ended."""
        from shaperoute_api.messages import (
            MessageAttachmentRequestBody,
            MessageRejected,
            Messages,
        )

        now = self.now()
        wanted = list(dict.fromkeys(body.to))
        with self.database.connect() as conn:
            row = self._owned(conn, user.id, share_id)
            if _ended(row, now):
                raise HTTPException(410, SHARE_ENDED)
        messages = Messages(self.database, self.now, media)
        attachment = MessageAttachmentRequestBody(live_share_id=row["id"])
        sent: list[str] = []
        skipped: list[str] = []
        for public_id in wanted:
            try:
                message = messages.send(user, str(public_id), "", attachment)
            except (AccountError, HTTPException, MessageRejected):
                skipped.append(str(public_id))
                continue
            sent.append(str(public_id))
            told(message)
        return LiveShareSentBody(sent=sent, skipped=skipped)

    def _owned(self, conn: Any, user_id: int, share_id: str) -> DictRow:
        try:
            wanted = UUID(share_id)
        except ValueError:
            raise HTTPException(404, UNKNOWN_SHARE) from None
        row: DictRow | None = conn.execute(
            f"SELECT {SHARE_COLUMNS} FROM live_shares"
            " WHERE id = %s AND user_id = %s FOR UPDATE",
            (wanted, user_id),
        ).fetchone()
        if row is None:
            raise HTTPException(404, UNKNOWN_SHARE)
        return row

    def update(
        self, user_id: int, share_id: str, body: LiveUpdateBody
    ) -> LiveShareBody:
        """410 once the link has ended: stopped, expired or finished. A
        share expired while a warning of its safety check-in is open goes on
        taking points until the contacts' window ends (part A3b, the user's
        choice of 2026-12-22): only they see them, and the answer says
        `live` so the phone keeps sending. One whose check-in has not warned
        yet, CHECKIN_GRACE past its end, seen by nobody (phone_until_sql).
        Past MAX_POINTS the new points go, after the share's end the
        oldest."""
        now = self.now()
        with self.database.connect() as conn:
            row = self._owned(conn, user_id, share_id)
            window = conn.execute(
                f"SELECT {phone_until_sql('%(id)s')} AS until", {"id": row["id"]}
            ).fetchone()
            until = None if window is None else window["until"]
            if _status(row, now, until) in ("stopped", "expired", "finished"):
                raise HTTPException(410, SHARE_ENDED)
            earliest = row["created_at"] - EARLY_POINT
            if any(not earliest <= p.at <= now + CLOCK_AHEAD for p in body.points):
                raise AccountError(422, "invalid_request", POINT_OUT_OF_TIME)
            kept = conn.execute(
                "SELECT count(*) AS n FROM live_share_points WHERE share_id = %s",
                (row["id"],),
            ).fetchone()
            assert kept is not None
            ahead = now + LIVE_CLOCK_AHEAD
            # Before the share's end, past MAX_POINTS the new points go: the
            # first stays, the Live map hides the start with it. After it
            # (a safety check-in keeps the share), the oldest go instead.
            past_end = now >= row["expires_at"]
            room = len(body.points) if past_end else max(0, MAX_POINTS - kept["n"])
            points = [
                p if p.at <= ahead else p.model_copy(update={"at": now})
                for p in body.points[:room]
            ]
            if points:
                with conn.cursor() as cur:
                    cur.executemany(
                        "INSERT INTO live_share_points"
                        " (share_id, lat, lon, at, received_at)"
                        " VALUES (%s, %s, %s, %s, %s)",
                        [(row["id"], p.lat, p.lon, p.at, now) for p in points],
                    )
                over = kept["n"] + len(points) - MAX_POINTS
                if past_end and over > 0:
                    conn.execute(
                        "DELETE FROM live_share_points WHERE id IN (SELECT id"
                        " FROM live_share_points WHERE share_id = %s"
                        " ORDER BY id LIMIT %s)",
                        (row["id"], over),
                    )
            finished = body.state == "finished"
            expires_at = (
                min(row["expires_at"], now + AFTER_FINISH)
                if finished
                else row["expires_at"]
            )
            updated = conn.execute(
                "UPDATE live_shares SET stats = %s, updated_at = %s, paused = %s,"
                " finished_at = %s, expires_at = %s WHERE id = %s"
                f" RETURNING {SHARE_COLUMNS}",
                (
                    Jsonb(body.stats.model_dump(exclude_none=True)),
                    now,
                    body.state == "paused",
                    now if finished else None,
                    expires_at,
                    row["id"],
                ),
            ).fetchone()
            assert updated is not None
            if finished:
                # The activity is over: its video goes with it (TASK-667
                # part B). The summary is seen for an hour more; a broadcast
                # forgotten on would show where its owner is, and the app
                # has no «Remove video» left. Emptied as by the owner's
                # DELETE: the row and a report's «Hide» stay.
                conn.execute(
                    "UPDATE live_share_videos SET platform = NULL, video_id = NULL"
                    " WHERE share_id = %s",
                    (row["id"],),
                )
        return _share(updated, now, until)

    def stop(self, user_id: int, share_id: str) -> None:
        """Stopped twice, stopped once."""
        now = self.now()
        with self.database.connect() as conn:
            row = self._owned(conn, user_id, share_id)
            if row["stopped_at"] is None:
                _stop(conn, row["id"], now)

    def view(self, token: str, after: int) -> LiveViewBody:
        now = self.now()
        if not TOKEN_PATTERN.match(token):
            return LiveViewBody(status="expired")
        with self.database.connect() as conn:
            row = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE token_hash = %s",
                (token_hash(token),),
            ).fetchone()
            if row is None:
                return LiveViewBody(status="expired")
            return _view(conn, row, now, after, heart=True)

    def view_in_app(self, viewer_id: int, share_id: str, after: int) -> LiveViewBody:
        """What a signed-in viewer sees: 404 to whoever may not (MAY_SEE_SQL),
        asked again at every request, so a follow taken back or a block made
        during the activity stops the view at once."""
        now = self.now()
        try:
            wanted = UUID(share_id)
        except ValueError:
            raise HTTPException(404, UNKNOWN_SHARE) from None
        with self.database.connect() as conn:
            until = viewer_until_sql("%(viewer)s", "s.id", "s.user_id")
            row = conn.execute(
                f"SELECT {SHARE_COLUMNS}, {until} AS contacts_until"
                " FROM live_shares s"
                f" WHERE s.id = %(share)s AND {MAY_SEE_SQL}",
                {"share": wanted, "viewer": viewer_id},
            ).fetchone()
            if row is None:
                raise HTTPException(404, UNKNOWN_SHARE)
            heart = row["user_id"] == viewer_id or row["heart_visible"]
            # Here, as this module is what live_videos.py imports.
            from shaperoute_api.live_videos import video_seen

            return _view(
                conn,
                row,
                now,
                after,
                heart=heart,
                until=row["contacts_until"],
                video=video_seen(conn, row["id"], mine=row["user_id"] == viewer_id),
            )

    def sweep(self) -> int:
        """The points and numbers of the links that ended, then the empty
        rows a day later: how many points went. Those of a share whose
        warned contacts still see it (contacts_until_sql) go at the end of
        their window or when the check-in's link closes; those of a share
        whose check-in has not warned yet, CHECKIN_GRACE after its end or
        when the check-in ends (grace_until_sql)."""
        now = self.now()
        end = f"greatest(s.expires_at, {phone_until_sql('s.id')})"
        with self.database.connect() as conn:
            conn.execute(
                "UPDATE live_shares s SET stats = NULL"
                f" WHERE s.expires_at <= %(now)s AND s.stats IS NOT NULL"
                f" AND {end} <= %(now)s",
                {"now": now},
            )
            gone = conn.execute(
                "DELETE FROM live_share_points p USING live_shares s"
                " WHERE p.share_id = s.id AND s.expires_at <= %(now)s"
                f" AND {end} <= %(now)s",
                {"now": now},
            ).rowcount
            conn.execute(
                "DELETE FROM live_shares s WHERE s.expires_at <= %(old)s"
                f" AND {end} <= %(old)s",
                {"old": now - KEEP_ROW},
            )
        return gone


def _view(
    conn: Any,
    row: DictRow,
    now: datetime,
    after: int,
    *,
    heart: bool,
    until: datetime | None = None,
    video: LiveVideoBody | None = None,
) -> LiveViewBody:
    """The view of a share, with the points after `after`; for a share
    stopped or expired only its status. Without `heart`, no heart rate.
    With `until`, as a warned contact sees it (_status). `video` only where
    the caller gives it: the page of the link and the contacts' do not."""
    status = _status(row, now, until)
    if status in ("stopped", "expired"):
        return LiveViewBody(status=status)
    points = conn.execute(
        "SELECT id, lat, lon, extract(epoch FROM at)::float8 AS t"
        " FROM live_share_points WHERE share_id = %s AND id > %s"
        " ORDER BY id LIMIT %s",
        (row["id"], after, POINTS_PER_PAGE + 1),
    ).fetchall()
    more = len(points) > POINTS_PER_PAGE
    points = points[:POINTS_PER_PAGE]
    stats = None if row["stats"] is None else LiveStatsBody(**row["stats"])
    if stats is not None and not heart:
        stats.heart_bpm = None
    return LiveViewBody(
        status=status,
        activity=row["activity"],
        pool_length_m=row["pool_length_m"],
        started_at=row["created_at"],
        updated_at=row["updated_at"],
        finished_at=row["finished_at"],
        expires_at=_end(row, until),
        stats=stats,
        points=[(p["lat"], p["lon"], p["t"]) for p in points],
        last_seq=points[-1]["id"] if points else after,
        more=more,
        video=video,
    )


def _stop(conn: Any, share_id: UUID, now: datetime) -> None:
    """The link shows nothing from now on; its points and numbers go."""
    conn.execute("DELETE FROM live_share_points WHERE share_id = %s", (share_id,))
    conn.execute(
        "UPDATE live_shares SET stopped_at = %s, expires_at = greatest(created_at, %s),"
        " stats = NULL, updated_at = %s WHERE id = %s",
        (now, now, now, share_id),
    )


class LiveShareSweep:
    """`sweep` every SWEEP_EVERY_S, in a thread of its own, while the app
    serves: started and stopped around its lifespan (install_live_shares),
    so it never runs on a database already closed."""

    def __init__(self, shares: LiveShares, every_s: float = SWEEP_EVERY_S) -> None:
        self.shares = shares
        self.every_s = every_s
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run, name="live-shares", daemon=True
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
                gone = self.shares.sweep()
                if gone:
                    log.info("live shares: %d point(s) deleted", gone)
            except Exception:
                log.exception("live shares: the round failed")


# --- The endpoints ---


def live_shares_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> LiveShares:
    """In the database of the accounts, on the same clock."""
    return LiveShares(accounts.database, accounts.now)


Shares = Annotated[LiveShares, Depends(live_shares_of)]
Me = Annotated[UserBody, Depends(current_user)]

# The page is on the site, the API on its own host: only the site reads it.
VIEW_HEADERS = {
    "Access-Control-Allow-Origin": SITE_ORIGIN,
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
}


def live_share_routes() -> APIRouter:
    router = APIRouter(tags=["live"], responses=ACCOUNT_ERRORS)

    @router.post("/me/live-shares", status_code=201, responses=CHECKIN_OPEN_ANSWER)
    def create_live_share(
        body: LiveShareRequestBody, shares: Shares, user: Me
    ) -> LiveShareCreatedBody:
        return shares.create(user.id, body)

    @router.post(
        "/me/live-shares/{share_id}/updates",
        responses={404: {"model": ErrorBody}, 410: {"model": ErrorBody}},
    )
    def update_live_share(
        share_id: str, body: LiveUpdateBody, shares: Shares, user: Me
    ) -> LiveShareBody:
        return shares.update(user.id, share_id, body)

    @router.delete(
        "/me/live-shares/{share_id}",
        status_code=204,
        responses={404: {"model": ErrorBody}},
    )
    def stop_live_share(share_id: str, shares: Shares, user: Me) -> Response:
        shares.stop(user.id, share_id)
        return Response(status_code=204)

    @router.post(
        "/me/live-shares/{share_id}/link",
        status_code=201,
        responses={404: {"model": ErrorBody}, 410: {"model": ErrorBody}},
    )
    def link_live_share(
        share_id: str, shares: Shares, user: Me
    ) -> LiveShareCreatedBody:
        return shares.link(user.id, share_id)

    @router.patch(
        "/me/live-shares/{share_id}",
        responses={404: {"model": ErrorBody}, 410: {"model": ErrorBody}},
    )
    def change_live_share(
        share_id: str, body: LiveAudienceBody, shares: Shares, user: Me
    ) -> LiveShareBody:
        return shares.change(user.id, share_id, body)

    @router.post(
        "/me/live-shares/{share_id}/send",
        responses={
            404: {"model": ErrorBody},
            410: {"model": ErrorBody},
            429: {"model": ErrorBody},
        },
    )
    def send_live_share(
        request: Request,
        share_id: str,
        body: LiveShareSendBody,
        shares: Shares,
        user: Me,
    ) -> Any:
        limiter: RateLimiter = request.app.state.live_send_limiter
        wait = limiter.wait_s(str(user.id))
        if wait > 0:
            return refuse(
                429,
                "too_many_requests",
                TOO_MANY_SENDS,
                **{"Retry-After": str(math.ceil(wait))},
            )
        from shaperoute_api.messages import pushed_message

        return shares.send(
            user,
            share_id,
            body,
            getattr(request.app.state, "message_media", None),
            lambda sent: pushed_message(request, user, sent),
        )

    @router.get(
        "/live-shares/{share_id}",
        response_model=LiveViewBody,
        responses={404: {"model": ErrorBody}, 429: {"model": ErrorBody}},
    )
    def view_live_share_in_app(
        request: Request,
        share_id: str,
        shares: Shares,
        user: Me,
        after: Annotated[int, Query(ge=0)] = 0,
    ) -> Any:
        # Each viewer on its own: a race followed by many is not one page.
        limiter: RateLimiter = request.app.state.live_view_limiter
        wait = limiter.wait_s(f"app:{user.id}:{share_id}")
        if wait > 0:
            return refuse(
                429,
                "too_many_requests",
                TOO_MANY_VIEWS,
                **{"Retry-After": str(math.ceil(wait))},
            )
        return shares.view_in_app(user.id, share_id, after)

    @router.get(
        "/live", response_model=LiveViewBody, responses={429: {"model": ErrorBody}}
    )
    def view_live_share(
        request: Request,
        response: Response,
        shares: Shares,
        t: Annotated[str, Query(max_length=64)],
        after: Annotated[int, Query(ge=0)] = 0,
    ) -> Any:
        limiter: RateLimiter = request.app.state.live_view_limiter
        wait = limiter.wait_s(token_hash(t).hex())
        if wait > 0:
            # With the site's headers, so the page reads it and waits.
            return refuse(
                429,
                "too_many_requests",
                TOO_MANY_VIEWS,
                **VIEW_HEADERS,
                **{"Retry-After": str(math.ceil(wait))},
            )
        response.headers.update(VIEW_HEADERS)
        return shares.view(t, after)

    return router


def install_live_shares(app: FastAPI) -> None:
    """After install_accounts. Without a database the endpoints answer 503,
    as the others of the accounts, and there is no round. With one, the
    round runs only while the app serves: started and stopped around the
    app's lifespan, before the database closes."""
    app.state.live_view_limiter = RateLimiter(VIEWS_PER_MINUTE)
    app.state.live_send_limiter = RateLimiter(SENDS_PER_MINUTE)
    accounts: Accounts | None = app.state.accounts
    if accounts is not None:
        sweep = LiveShareSweep(LiveShares(accounts.database, accounts.now))
        app.state.live_share_sweep = sweep
        _around_lifespan(app, sweep)
    app.add_exception_handler(CheckinOpen, checkin_open_answer)
    app.include_router(live_share_routes())
    # The planned lives (TASK-468 part A2a) are mounted from here, so
    # app.py stays as it is; imported here, as they import this module.
    from shaperoute_api.planned_lives import planned_live_routes

    app.include_router(planned_live_routes())
    # The video of a share (TASK-667 part B1), as the planned lives.
    from shaperoute_api.live_videos import install_live_videos

    install_live_videos(app)


def _around_lifespan(app: FastAPI, sweep: LiveShareSweep) -> None:
    inner = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(app_: FastAPI) -> AsyncIterator[Any]:
        async with inner(app_) as state:
            sweep.start()
            try:
                yield state
            finally:
                sweep.stop()

    app.router.lifespan_context = lifespan
