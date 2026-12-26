"""The bell's list: what push.py told an account, kept for it to read in
the app (TASK-367 part C, ADR-0311, docs/API.md, «The bell»).

push.py hands each event it lets through (not one's own but for its own
kinds, the first of the day) to `record`: a row in notifications, whatever
the switches of «Settings» say, since the list is read in the app and not
sent. The private messages are not kept: they have their own tab. The same
event again (a reaction changed, a group run changed twice) takes the place
of the one before, unread and on top.

GET /notifications reads the account's rows, the newest first, PAGE_SIZE at
a time, with how many are unread. Each has the push's text in the account's
language (the sign-up's, then the phone's, then English), who acted, and
what the app opens when it is touched: push.py's data_of, the same as the
push's. What is no longer true is left out, as in the email of the notices:
a request withdrawn, a follow ended (a new follower too), a reaction taken
back, a comment or a reply deleted or hidden, a reaction to a comment taken back, a tag
removed, a drawing no longer seen, and anything across a block or from an
account hidden from a report. Nor a row of a
drawing of an activity the app does not read (reads.py, TASK-387): it
would open a drawing that is not found.

GET /notifications/unread gives that number alone (TASK-499): what the bell
of the header asks every few minutes, by the same rules, in one query and
with no picture. The list is read when the bell is opened.

POST /notifications/read marks read every row up to the newest the app
showed: one that came after stays unread. A row goes KEPT_DAYS after its
event, with its account, with the account who acted, with the drawing or
the comment.
"""

from __future__ import annotations

import logging
import threading
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Annotated, Any, get_args
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Query, Request, Response
from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    Language,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.away_email import language_sql
from shaperoute_api.db import Database
from shaperoute_api.drawings import drawing_seen_sql
from shaperoute_api.follows import (
    PersonBody,
    _person,
    apart_sql,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.push import Kind, PushEvent, data_of, text_of
from shaperoute_api.reads import EVERYTHING, Reads, Shown

log = logging.getLogger(__name__)

# Every kind push.py tells but the messages', private or of a group's chat
# (TASK-495 part E), and the list of a food photo (TASK-489 part M, the
# user's choice of 2026-12-03): the server keeps that list half an hour,
# and a line of the bell would outlive it. So for the copy of one's data
# (TASK-574 part A), kept 7 days against the bell's KEPT_DAYS; and for a
# live cheer and its thanks (TASK-592 part B): who cheered is kept 7 days.
# Nor «started» (TASK-592 part C): read later, it is no longer true.
# And «Are you OK?» of the safety check-in (TASK-597, ADR-0463): asked of
# who is out, now, not a line to find later. The warning, «… is OK» and
# the request to be a contact are in the bell (part A4, the user's choice
# of 2026-12-12): a contact who missed the push finds them there.
BELL_KINDS: frozenset[str] = frozenset(get_args(Kind)) - {
    "message",
    "message_request",
    "group_message",
    "food_list_ready",
    "data_copy_ready",
    "live_cheer",
    "live_cheer_many",
    "live_cheer_thanks",
    "live_started",
    "safety_check",
}
KEPT_DAYS = 90
# The rows older than KEPT_DAYS go at most this often, not with every row
# written: a group of up to 300 tells them all at once (TASK-543,
# ADR-0429). Every reading leaves them out already.
CLEAN_EVERY = timedelta(minutes=10)
# The kinds whose event is a comment's: its id is the event's key. A
# comment and a reply are the row itself, read again for its words; a
# reaction to a comment is left on that row (TASK-454).
COMMENT_KINDS: frozenset[str] = frozenset(
    {"comment", "comment_reply", "comment_reaction"}
)
# Those whose words are the comment's, as it reads now.
WORDS_KINDS: frozenset[str] = frozenset({"comment", "comment_reply"})
PAGE_SIZE = 30


# --- What is kept ---


def same_of(event: PushEvent) -> str:
    """What tells this event from another of its kind between the same two
    accounts: the same again replaces it."""
    parts = (
        event.drawing_id,
        event.key,
        event.challenge_id,
        event.group_run_id,
        event.contest_id,
        event.number,
        event.group_id,
    )
    return "|".join("" if part is None else str(part) for part in parts)


def extra_of(event: PushEvent) -> dict[str, Any]:
    """The rest of the event, as JSON: what its text and its data need that
    the row's columns do not hold."""
    extra: dict[str, Any] = {}
    if event.text is not None and event.kind not in WORDS_KINDS:
        extra["text"] = event.text
    if event.number is not None:
        extra["number"] = event.number
    if event.names is not None:
        extra["names"] = dict(event.names)
    if event.live_share_id is not None:
        extra["live_share_id"] = str(event.live_share_id)
    if event.reason is not None:
        extra["reason"] = event.reason
    if event.time is not None:
        extra["time"] = event.time
    for name in (
        "challenge_id",
        "group_run_id",
        "contest_id",
        "gear_id",
        "group_id",
        "yoga_class_id",
        "group_shape_id",
    ):
        value = getattr(event, name)
        if value is not None:
            extra[name] = str(value)
    return extra


def _uuid(value: object) -> UUID | None:
    try:
        return None if value is None else UUID(str(value))
    except ValueError:
        return None


RECORD_SQL = (
    "INSERT INTO notifications"
    " (recipient_id, actor_id, kind, drawing_id, comment_id, same, extra, at)"
    " VALUES (%(recipient)s, %(actor)s, %(kind)s, %(drawing)s, %(comment)s,"
    " %(same)s, %(extra)s, %(at)s)"
    " ON CONFLICT DO NOTHING"
)


def record_line(conn: Connection[DictRow], event: PushEvent, at: datetime) -> None:
    """The row of one event, in place of the same one before, in the caller's
    transaction: for one that must be there with what it tells (the warning
    of a safety check-in and its all clear, TASK-597)."""
    values = {
        "recipient": event.recipient_id,
        "actor": event.actor_id,
        "kind": event.kind,
        "drawing": event.drawing_id,
        "comment": _uuid(event.key) if event.kind in COMMENT_KINDS else None,
        "same": same_of(event),
        "extra": Jsonb(extra_of(event)),
        "at": at,
    }
    conn.execute(
        "DELETE FROM notifications WHERE recipient_id = %(recipient)s"
        " AND actor_id = %(actor)s AND kind = %(kind)s AND same = %(same)s",
        values,
    )
    conn.execute(RECORD_SQL, values)


# The rows the rules read: the event, who acted, for a reaction the one left
# now, for a comment the comment now. Each join finds one row at most.
RULES_FROM = (
    " FROM notifications n JOIN users u ON u.id = n.actor_id"
    " LEFT JOIN reactions re ON n.kind = 'reaction'"
    " AND re.drawing_id = n.drawing_id AND re.user_id = n.actor_id"
    " LEFT JOIN comments c ON c.id = n.comment_id"
)


def rules_sql(reads: Reads) -> str:
    """Over RULES_FROM: the events of %(reader)s since %(since)s that are
    still true, of a drawing `reads` shows or of none. The list and its
    number read the same rules (TASK-499): they cannot tell two stories."""
    return (
        " WHERE n.recipient_id = %(reader)s AND n.at > %(since)s"
        f" AND NOT {apart_sql('%(reader)s', 'n.actor_id')}"
        " AND CASE n.kind"
        " WHEN 'follow_request' THEN EXISTS (SELECT 1 FROM follows f"
        " WHERE f.follower_id = n.actor_id AND f.followed_id = n.recipient_id"
        " AND f.status = 'pending')"
        " WHEN 'follow_accepted' THEN EXISTS (SELECT 1 FROM follows f"
        " WHERE f.follower_id = n.recipient_id AND f.followed_id = n.actor_id"
        " AND f.status = 'accepted')"
        # A new follower (TASK-459): while it follows.
        " WHEN 'new_follower' THEN EXISTS (SELECT 1 FROM follows f"
        " WHERE f.follower_id = n.actor_id AND f.followed_id = n.recipient_id"
        " AND f.status = 'accepted')"
        " WHEN 'reaction' THEN re.user_id IS NOT NULL"
        " WHEN 'comment' THEN c.id IS NOT NULL AND c.hidden_at IS NULL"
        " WHEN 'comment_reply' THEN c.id IS NOT NULL AND c.hidden_at IS NULL"
        " WHEN 'comment_reaction' THEN c.id IS NOT NULL"
        " AND c.hidden_at IS NULL AND EXISTS (SELECT 1 FROM comment_reactions cr"
        " WHERE cr.comment_id = n.comment_id AND cr.user_id = n.actor_id)"
        " WHEN 'tag' THEN EXISTS (SELECT 1 FROM drawing_tags t"
        " WHERE t.drawing_id = n.drawing_id AND t.user_id = n.recipient_id)"
        # An item of gear past its limit (TASK-486 part G): while it is there.
        " WHEN 'gear_limit' THEN EXISTS (SELECT 1 FROM gear g"
        " WHERE g.id::text = n.extra->>'gear_id' AND g.user_id = n.recipient_id)"
        " ELSE true END"
        " AND (n.drawing_id IS NULL OR EXISTS (SELECT 1 FROM drawings d"
        " LEFT JOIN runs r ON r.id = d.run_id WHERE d.id = n.drawing_id"
        f" AND {drawing_seen_sql('%(reader)s')} AND {reads.drawings_sql()}))"
    )


def shown_sql(reads: Reads, photo_urls: bool = False) -> str:
    """The events rules_sql keeps, with who acted and its picture (only the
    address with `photo_urls`, follows.person_columns), for a reaction its
    kind now, for a comment its text now."""
    return (
        "SELECT n.id, n.kind, n.drawing_id, n.extra, n.at, n.read_at,"
        f" {person_columns(photo_urls)}, re.kind AS reaction,"
        " COALESCE(c.text, heart.text) AS comment_text"
        f"{RULES_FROM}"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        # A super like's words: the comment written with it (reactions.py).
        " LEFT JOIN LATERAL (SELECT h.text FROM comments h"
        " WHERE re.kind = 'super_like' AND h.drawing_id = re.drawing_id"
        " AND h.user_id = re.user_id AND h.created_at = re.created_at"
        " AND h.hidden_at IS NULL"
        " LIMIT 1) heart ON true"
        f"{rules_sql(reads)}"
    )


def page_sql(reads: Reads, photo_urls: bool = False) -> str:
    return (
        f"SELECT * FROM ({shown_sql(reads, photo_urls)}) shown"
        " WHERE %(before)s::bigint IS NULL OR shown.id < %(before)s"
        " ORDER BY shown.id DESC LIMIT %(limit)s"
    )


def unread_sql(reads: Reads) -> str:
    """How many of the events rules_sql keeps are unread: the rules alone,
    without the pictures and the words a line of the list carries."""
    return f"SELECT count(*) AS n{RULES_FROM}{rules_sql(reads)} AND n.read_at IS NULL"


# --- The answers ---


class NotificationBody(BaseModel):
    """One line of the bell: packages/shared-types/fixtures/notifications.json."""

    model_config = ConfigDict(extra="forbid")

    id: int = Field(description="Ascending: a newer line has a larger id.")
    kind: str = Field(description="push.py's kind: reaction, comment, tag, …")
    text: str = Field(description="The push's text, in the account's language.")
    at: datetime
    read: bool
    actor: PersonBody = Field(
        description="Who acted; the account itself for its own kinds."
    )
    opens: dict[str, str] = Field(
        description="What the app opens when it is touched: the push's data."
    )


class NotificationsBody(BaseModel):
    """GET /notifications: the newest first, with how many are unread."""

    model_config = ConfigDict(extra="forbid")

    notifications: list[NotificationBody]
    unread: int = Field(ge=0)
    before: int | None = Field(
        description="Ask with ?before= for the next page; null at the end."
    )


class UnreadBody(BaseModel):
    """GET /notifications/unread: the bell's number alone;
    packages/shared-types/fixtures/notifications-unread.json."""

    model_config = ConfigDict(extra="forbid")

    unread: int = Field(ge=0, description="As GET /notifications' `unread`.")


class ReadRequestBody(BaseModel):
    """POST /notifications/read: the newest line the app showed."""

    model_config = ConfigDict(extra="forbid")

    up_to: int = Field(ge=1)


def line_text(event: PushEvent, name: str, language: Language) -> str:
    """The push of the event, in `language`."""
    line = text_of(event, name, language)
    if event.text or not line.rstrip().endswith(":"):
        return line
    # A super like whose words are gone: the heart alone (notice_email.py).
    return line.rstrip().rstrip(":").rstrip() + "."


def notification_of(row: Mapping[str, Any], language: Language) -> NotificationBody:
    extra: Mapping[str, Any] = row["extra"] or {}
    words = row["kind"] in WORDS_KINDS or row["kind"] == "reaction"
    text = row["comment_text"] if words else None
    event = PushEvent(
        row["kind"],
        0,
        0,
        drawing_id=row["drawing_id"],
        reaction=row["reaction"],
        text=text if text is not None else extra.get("text"),
        challenge_id=_uuid(extra.get("challenge_id")),
        number=extra.get("number"),
        names=extra.get("names"),
        group_run_id=_uuid(extra.get("group_run_id")),
        contest_id=_uuid(extra.get("contest_id")),
        gear_id=_uuid(extra.get("gear_id")),
        group_id=_uuid(extra.get("group_id")),
        yoga_class_id=_uuid(extra.get("yoga_class_id")),
        group_shape_id=_uuid(extra.get("group_shape_id")),
        live_share_id=_uuid(extra.get("live_share_id")),
        reason=extra.get("reason"),
        time=extra.get("time"),
    )
    actor = _person(row)  # type: ignore[arg-type]
    return NotificationBody(
        id=row["id"],
        kind=row["kind"],
        text=line_text(event, actor.username, language),
        at=row["at"],
        read=row["read_at"] is not None,
        actor=actor,
        opens=data_of(event, actor.public_id, actor.username),
    )


# --- In the database ---


@dataclass
class NotificationList:
    """The bell's rows, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    # The app of the request says follows.READS_PHOTO_URLS: who acted has
    # its picture as an address only, and no JPEG is read (ADR-0440).
    photo_urls: bool = False
    # When the rows too old last went, in this process.
    _cleaned_at: datetime | None = field(default=None, init=False, repr=False)
    _clean_lock: threading.Lock = field(
        default_factory=threading.Lock, init=False, repr=False, compare=False
    )

    def record(self, event: PushEvent) -> None:
        """One event push.py lets through; the rows too old go with it, at
        most once every CLEAN_EVERY."""
        if event.kind not in BELL_KINDS:
            return
        at = self.now()
        with self._clean_lock:
            clean = self._cleaned_at is None or at - self._cleaned_at >= CLEAN_EVERY
            if clean:
                self._cleaned_at = at
        with self.database.connect() as conn, conn.transaction():
            if clean:
                conn.execute(
                    "DELETE FROM notifications WHERE at <= %s",
                    (at - timedelta(days=KEPT_DAYS),),
                )
            record_line(conn, event, at)

    def page(
        self, reader_id: int, before: int | None, reads: Reads = EVERYTHING
    ) -> NotificationsBody:
        params = {
            "reader": reader_id,
            "since": self.now() - timedelta(days=KEPT_DAYS),
            "before": before,
            "limit": PAGE_SIZE + 1,
        }
        with self.database.connect() as conn:
            language = conn.execute(
                f"SELECT {language_sql('u')} AS language FROM users u WHERE u.id = %s",
                (reader_id,),
            ).fetchone()
            rows: list[DictRow] = conn.execute(
                page_sql(reads, self.photo_urls), params
            ).fetchall()
            unread = conn.execute(unread_sql(reads), params).fetchone()
        said: Language = "en" if language is None else language["language"]
        shown = rows[:PAGE_SIZE]
        return NotificationsBody(
            notifications=[notification_of(row, said) for row in shown],
            unread=0 if unread is None else int(unread["n"]),
            before=shown[-1]["id"] if len(rows) > PAGE_SIZE else None,
        )

    def unread(self, reader_id: int, reads: Reads = EVERYTHING) -> int:
        """The number `page` gives as `unread`, in one query."""
        params = {
            "reader": reader_id,
            "since": self.now() - timedelta(days=KEPT_DAYS),
        }
        with self.database.connect() as conn:
            row = conn.execute(unread_sql(reads), params).fetchone()
        return 0 if row is None else int(row["n"])

    def read(self, reader_id: int, up_to: int) -> None:
        with self.database.connect() as conn:
            conn.execute(
                "UPDATE notifications SET read_at = %s"
                " WHERE recipient_id = %s AND id <= %s AND read_at IS NULL",
                (self.now(), reader_id, up_to),
            )


# --- The endpoints ---


def notification_list_of(
    request: Request,
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> NotificationList:
    """In the database of the accounts, on the same clock, with what the app
    of the request reads of the pictures."""
    return NotificationList(accounts.database, accounts.now, reads_photo_urls(request))


Bell = Annotated[NotificationList, Depends(notification_list_of)]
Me = Annotated[UserBody, Depends(current_user)]


def notification_list_routes() -> APIRouter:
    router = APIRouter(tags=["notifications"], responses=ACCOUNT_ERRORS)

    @router.get("/notifications")
    def notifications(
        bell: Bell,
        user: Me,
        reads: Shown,
        before: Annotated[int | None, Query(ge=1)] = None,
    ) -> NotificationsBody:
        return bell.page(user.id, before, reads)

    @router.get("/notifications/unread")
    def unread_notifications(bell: Bell, user: Me, reads: Shown) -> UnreadBody:
        return UnreadBody(unread=bell.unread(user.id, reads))

    @router.post("/notifications/read", status_code=204)
    def read_notifications(body: ReadRequestBody, bell: Bell, user: Me) -> Response:
        bell.read(user.id, body.up_to)
        return Response(status_code=204)

    return router


def install_notification_list(app: FastAPI) -> None:
    """After install_push: push.py hands its events to the list, and the
    list is read here. Without a database, nothing is kept: the endpoints
    answer 503 as the others of the accounts."""
    accounts: Accounts | None = app.state.accounts
    pusher = getattr(app.state, "pusher", None)
    if accounts is not None and pusher is not None:
        bell = NotificationList(accounts.database, accounts.now)
        pusher.listeners.append(bell.record)
    app.include_router(notification_list_routes())
