"""The chat of a group (TASK-495 part E, ADR-0402 precisazione E,
docs/GRUPPI.md §15, docs/API.md «Group chat»).

One chat for each group, read and written by its members only: who sees the
group but is not in it is answered 403, who does not see it (groups.seen_sql:
kept apart from its admin, an `invite` group not invited to) 404, as for a
group that is not there. Tables of their own (migration 0094), next to the
private messages, which are made for two people (messages.py): the chat
follows the rules of the group instead. What is the same is taken from
there: the words of a message (checked_text), the photos uploaded first
(POST /me/message-media, message_media.py), the place of the newest message
(`latest`) and `?after=`, which answers only what came after it (TASK-498).

The user's choices of 2026-12-02 (GRUPPI.md §15):

- a member reads the messages written since it joined (`joined_at`), never
  those before; taken out and back in, it starts again from then;
- a message is words, a photo, or both; every text passes the filter of the
  comments (comment_filter.py), and one refused is not kept (422);
- who wrote a message deletes it, and so do the admin and the co-admins:
  it is gone for everybody, nothing says it was there;
- the members are told by push (push.py, "group_message"), at most once
  every PUSH_EVERY for each group and member while it has not read the chat
  since (`chat_pushed_at`, `chat_read_at`); «Mute» of the group silences it.

A message hidden from a report's email (moderation.py, kind
"group_message"; TASK-291) is seen by who wrote it only. Two members kept
apart (follows.apart_sql: a block, a member hidden) do not see each other's
messages. Leaving the group, or being taken out, ends the reading; the
messages stay, with the name of who wrote them. Deleting the group or the
account of who wrote them deletes them (ON DELETE CASCADE). Nobody is told
a message was read, nor that someone is writing; no WebSocket (ADR-0279).
"""

from __future__ import annotations

import logging
import math
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    NOT_SIGNED_IN,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.comment_filter import check_comment
from shaperoute_api.comments import CommentRejected
from shaperoute_api.db import Database
from shaperoute_api.follows import (
    CURSOR_PATTERN,
    MAX_PAGE_SIZE,
    PAGE_SIZE,
    PersonBody,
    _person,
    apart_sql,
)
from shaperoute_api.groups import (
    NO_GROUP,
    ONLY_MEMBERS,
    Role,
    _photo,
    group_photo_url,
    seen_sql,
)
from shaperoute_api.messages import (
    AFTER_OR_CURSOR,
    MAX_MESSAGE_LENGTH,
    MAX_MESSAGES_PER_MINUTE,
    NO_MESSAGE,
    NO_UPLOAD,
    NOTHING_YET,
    PHOTO_MAX_BYTES,
    TOO_MANY_MESSAGES,
    UNREAD_COUNT_MAX,
    AttachmentBody,
    _after_cursor,
    _cursor,
    _uuid,
    checked_text,
)
from shaperoute_api.push import Pusher, PushEvent
from shaperoute_api.reads import READS_HEADER
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

# The push of the chat, at most once in this while for each group and
# member, while it has not read the chat since (the user's choice E3).
PUSH_EVERY = timedelta(minutes=5)

ONLY_PHOTOS = "A group's chat takes photos only."
# The phone's key of a message (TASK-569, ADR-0445; 0107_client_keys.sql).
CLIENT_KEY_PATTERN = r"^[A-Za-z0-9_-]{8,64}$"

# What an app says in X-MuW-Reads when it shows the pictures of a group's
# chat from their addresses, `photo_url` (TASK-543, ADR-0429): then
# `photo` is null and no JPEG is read. Read here and not in reads.py, which
# lists what a run can be, as READS_POST in messages.py; an app of before
# never says it and reads `photo` in base64 as before.
READS_PHOTO_URLS = "photo_urls"
NOT_YOUR_MESSAGE = "Only who wrote a message, or the group's admins, delete it."

# --- In the SQL ---

# The messages `m` the member of `gm` sees: written since it joined, not
# hidden from a report's email unless it wrote it, not by one kept apart.
SEEN = (
    "m.created_at >= gm.joined_at"
    " AND (m.hidden_at IS NULL OR m.sender_id = gm.user_id)"
    f" AND NOT {apart_sql('gm.user_id', 'm.sender_id')}"
)
# What the member of `gm` has not read: a message of another since.
NEWS = (
    "m.group_id = gm.group_id AND m.sender_id <> gm.user_id"
    f" AND {SEEN} AND (gm.chat_read_at IS NULL OR m.created_at > gm.chat_read_at)"
)
UNREAD = f"EXISTS (SELECT 1 FROM group_messages m WHERE {NEWS})"
# How many, never more than UNREAD_COUNT_MAX rows read for each chat.
UNREAD_COUNT = (
    f"(SELECT count(*) FROM (SELECT 1 FROM group_messages m WHERE {NEWS}"
    f" ORDER BY m.created_at DESC LIMIT {UNREAD_COUNT_MAX}) AS news)"
)
# The groups of `gm` its member sees, `g` the group: one placeholder, the
# member's users.id. For GET /me/conversations/unread (messages.py).
MY_CHATS = (
    "group_members gm JOIN groups g ON g.id = gm.group_id"
    f" WHERE gm.user_id = %s AND {seen_sql('gm.user_id')}"
)
UNREAD_CHATS = f"SELECT count(*) AS n FROM {MY_CHATS} AND {UNREAD}"


# A message with its photo: `m` with `mm`, and who wrote it, its picture's
# version always, the picture itself (`jpeg`, follows.PERSON_COLUMNS) only
# for an app without READS_PHOTO_URLS.
def message_columns(photo_urls: bool) -> str:
    jpeg = "NULL::bytea AS jpeg" if photo_urls else "p.jpeg"
    return (
        "m.id, m.text, m.created_at, m.sender_id, m.attachment,"
        f" u.public_id, u.username, {jpeg}, p.updated_at AS photo_at,"
        " mm.id AS media_id, mm.width, mm.height"
    )


# The group's photo: its version always, the photo itself only for an app
# without READS_PHOTO_URLS.
def group_photo_columns(photo_urls: bool) -> str:
    jpeg = "NULL::bytea" if photo_urls else "ph.jpeg"
    return f"{jpeg} AS photo, ph.updated_at AS group_photo_at"


WITH_MEDIA = (
    "JOIN users u ON u.id = m.sender_id"
    " LEFT JOIN profile_photos p ON p.user_id = u.id"
    " LEFT JOIN message_media mm ON mm.group_message_id = m.id"
)
LAST_COLUMNS = (
    "last.id, last.text, last.created_at, last.sender_id, last.attachment,"
    " last.public_id, last.username, last.jpeg, last.photo_at, last.media_id,"
    " last.width, last.height"
)


def seen_media_sql(viewer: str, message: str) -> str:
    """An SQL condition: `viewer` sees the group message `message` (a
    column), so its photo too (message_media.stored)."""
    return (
        "EXISTS (SELECT 1 FROM group_messages m"
        " JOIN group_members gm ON gm.group_id = m.group_id"
        f" AND gm.user_id = {viewer}"
        " JOIN groups g ON g.id = m.group_id"
        f" WHERE m.id = {message} AND {SEEN} AND {seen_sql('gm.user_id')})"
    )


# --- The bodies ---


class GroupMessageAttachmentRequestBody(BaseModel):
    """A photo uploaded with POST /me/message-media."""

    model_config = ConfigDict(extra="forbid")

    media_id: UUID


class GroupMessageRequestBody(BaseModel):
    """POST /groups/{id}/messages:
    packages/shared-types/fixtures/group-chat-message-request.json."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(
        default="",
        description=(
            f"1 to {MAX_MESSAGE_LENGTH} characters once the spaces at either end"
            " are gone; new lines are kept. May be empty with a photo."
        ),
    )
    attachment: GroupMessageAttachmentRequestBody | None = None
    client_key: str | None = Field(
        default=None,
        pattern=CLIENT_KEY_PATTERN,
        description=(
            "The phone's key of this message (TASK-569, ADR-0445): sent again"
            " with a try after a timeout, it gives back the message made the"
            " first time, with no second push. 8 to 64 letters, digits, - or _;"
            " left out, every send is a new message, as before."
        ),
    )


class GroupChatPersonBody(PersonBody):
    """Who wrote a message of a group's chat: a member of a list, with the
    address of its picture too (TASK-543, ADR-0429)."""

    photo_url: str | None = Field(
        default=None,
        description=(
            "Where its small picture is read (GET /users/{public_id}/photo?v=),"
            " a new address for a new picture; null without one. With"
            f" {READS_PHOTO_URLS!r} in X-MuW-Reads `photo` is null and this is"
            " the picture. Absent from an API of before."
        ),
    )


class GroupMessageBody(BaseModel):
    """One message of a group's chat, as who asks sees it:
    packages/shared-types/fixtures/group-chat-message.json."""

    id: UUID
    text: str
    created_at: datetime
    sender: GroupChatPersonBody
    """Who wrote it: its name and small picture, never the email."""
    mine: bool
    """Who asks wrote it, and may delete it."""
    attachment: AttachmentBody | None
    """A photo (`kind` "photo"); null for words only."""


class GroupChatGroupBody(BaseModel):
    """The group of a chat, as its header and the list show it."""

    id: UUID
    name: str
    photo: str | None
    """The small square photo in base64; null without one, and for an app
    that says READS_PHOTO_URLS."""
    photo_url: str | None = None
    """Where the small square photo is read (GET /groups/{id}/photo?v=), a
    new address for a new photo; null without one. Absent from an API of
    before (TASK-543, ADR-0429)."""
    sports: list[str] = Field(default_factory=list)
    """The group's sports, as runs.activity, in the group's order: the sign
    of a group without a photo is its first sport's (TASK-540, O26). Absent
    from an API of before, where the app shows the run's."""


class GroupChatAllowedBody(BaseModel):
    """What may be attached now."""

    kinds: list[Literal["photo"]]
    """Empty while the server takes no photos."""
    photo_max_bytes: int


class GroupMessagesBody(BaseModel):
    """GET /groups/{id}/messages: a page, the latest first:
    packages/shared-types/fixtures/group-chat-messages.json."""

    group: GroupChatGroupBody
    role: Role
    """Who asks in the group: an admin or a co-admin deletes every message."""
    messages: list[GroupMessageBody]
    next: str | None
    """The `cursor` of the page of older ones; null on the oldest."""
    attachments: GroupChatAllowedBody
    latest: str | None
    """The `after` of the next check: the place of the newest message,
    NOTHING_YET in a chat without one. Null on a page of older ones."""


class GroupMessageNewsBody(BaseModel):
    """GET /groups/{id}/messages?after=: what came after a place, for a chat
    on screen: packages/shared-types/fixtures/group-chat-news.json."""

    messages: list[GroupMessageBody]
    """Those after `after`, the latest first; none when nothing came."""
    more: bool
    """More came than a page holds: the app reads the first page again."""
    latest: str
    """The `after` of the next check."""


class GroupChatBody(BaseModel):
    """One chat in the list of «Messages»: its group, its latest message."""

    group: GroupChatGroupBody
    last: GroupMessageBody
    unread: bool
    """Another member wrote since who asks last read it."""
    unread_count: int
    """How many messages since, up to UNREAD_COUNT_MAX."""


class GroupChatsBody(BaseModel):
    """GET /me/group-chats: the chats of who asks with a message it sees, a
    page, the latest message first:
    packages/shared-types/fixtures/group-chats.json."""

    chats: list[GroupChatBody]
    next: str | None
    """The `cursor` of the next page; null on the last one."""


# --- In the database ---


def _attachment(row: DictRow) -> AttachmentBody | None:
    if row["attachment"] is None:
        return None
    return AttachmentBody(
        kind="photo",
        media_id=row["media_id"],
        width=row["width"],
        height=row["height"],
        duration_ms=None,
        poster=False,
        expired=False,
        drawing=None,
    )


def _sender(row: DictRow) -> GroupChatPersonBody:
    # `photo_url` from the `photo_at` of message_columns (follows._person).
    return GroupChatPersonBody(**_person(row).model_dump())


def _message(row: DictRow, user_id: int) -> GroupMessageBody:
    return GroupMessageBody(
        id=row["id"],
        text=row["text"],
        created_at=row["created_at"],
        sender=_sender(row),
        mine=row["sender_id"] == user_id,
        attachment=_attachment(row),
    )


def _group(row: DictRow) -> GroupChatGroupBody:
    return GroupChatGroupBody(
        id=row["group_id"],
        name=row["name"],
        photo=_photo(row["photo"], small=True),
        photo_url=group_photo_url(row["group_id"], row["group_photo_at"]),
        sports=list(row["sports"]),
    )


@dataclass(frozen=True)
class _Told:
    """The pushes of a message, sent once its transaction is over."""

    sender_id: int
    recipients: tuple[int, ...]
    group_id: UUID
    group_name: str
    message_id: UUID
    text: str
    photo: bool


PusherOf = Callable[[], Pusher | None]


@dataclass
class GroupChat:
    """The chats of the groups, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    pusher_of: PusherOf = field(default=lambda: None)
    # Whether the server takes photos now (message_media.MessageMedia.kinds);
    # None on a server without their folder.
    photos: Callable[[], bool] | None = None
    # The app of the request says READS_PHOTO_URLS: the pictures go as
    # addresses only, and no JPEG is read.
    photo_urls: bool = False

    def _member(
        self,
        conn: Connection[DictRow],
        user_id: int,
        group_id: UUID,
        photo: bool = False,
    ) -> DictRow:
        """The row of `user_id` in the group, with the group's name and its
        photo's version; with `photo`, the photo too: 404 when it does not
        see the group, 403 when it sees it from outside."""
        row = conn.execute(
            "SELECT g.id AS group_id, g.name, g.sports,"
            f" {group_photo_columns(not photo)}, gm.role,"
            " gm.joined_at, gm.chat_read_at"
            " FROM groups g LEFT JOIN group_photos ph ON ph.group_id = g.id"
            " LEFT JOIN group_members gm ON gm.group_id = g.id"
            " AND gm.user_id = %(viewer)s"
            f" WHERE g.id = %(id)s AND {seen_sql('%(viewer)s')}",
            {"id": group_id, "viewer": user_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP)
        if row["role"] is None:
            raise AccountError(403, "http_error", ONLY_MEMBERS)
        return row

    def _allowed(self) -> GroupChatAllowedBody:
        takes = self.photos is not None and self.photos()
        return GroupChatAllowedBody(
            kinds=["photo"] if takes else [], photo_max_bytes=PHOTO_MAX_BYTES
        )

    def _rows(
        self,
        conn: Connection[DictRow],
        user_id: int,
        group_id: UUID,
        place: str,
        values: Sequence[Any],
        limit: int,
    ) -> list[DictRow]:
        return conn.execute(
            f"SELECT {message_columns(self.photo_urls)}"
            f" FROM group_messages m {WITH_MEDIA}"
            " JOIN group_members gm ON gm.group_id = m.group_id AND gm.user_id = %s"
            f" WHERE m.group_id = %s AND {SEEN} {place}"
            " ORDER BY m.created_at DESC, m.id DESC LIMIT %s",
            (user_id, group_id, *values, limit + 1),
        ).fetchall()

    def page(
        self,
        user_id: int,
        group_id: UUID,
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
    ) -> GroupMessagesBody:
        """A page of the chat, the latest first."""
        with self.database.connect() as conn:
            member = self._member(conn, user_id, group_id, not self.photo_urls)
            place, values = "", []
            if cursor is not None:
                place = "AND (m.created_at, m.id) < (%s, %s)"
                values = list(_after_cursor(cursor))
            rows = self._rows(conn, user_id, group_id, place, values, limit)
        page, more = rows[:limit], len(rows) > limit
        latest = None
        if cursor is None:
            latest = (
                _cursor(page[0]["created_at"], page[0]["id"]) if page else NOTHING_YET
            )
        return GroupMessagesBody(
            group=_group(member),
            role=member["role"],
            messages=[_message(row, user_id) for row in page],
            next=_cursor(page[-1]["created_at"], page[-1]["id"]) if more else None,
            attachments=self._allowed(),
            latest=latest,
        )

    def news(
        self, user_id: int, group_id: UUID, after: str, limit: int = PAGE_SIZE
    ) -> GroupMessageNewsBody:
        """The messages after the place `after`, the latest first; 404 and
        403 as the page."""
        with self.database.connect() as conn:
            self._member(conn, user_id, group_id)
            rows = self._rows(
                conn,
                user_id,
                group_id,
                "AND (m.created_at, m.id) > (%s, %s)",
                _after_cursor(after),
                limit,
            )
        page, more = rows[:limit], len(rows) > limit
        return GroupMessageNewsBody(
            messages=[_message(row, user_id) for row in page],
            more=more,
            latest=_cursor(page[0]["created_at"], page[0]["id"]) if page else after,
        )

    def send(
        self,
        user_id: int,
        group_id: UUID,
        text: str,
        attachment: GroupMessageAttachmentRequestBody | None = None,
        client_key: str | None = None,
    ) -> GroupMessageBody:
        """`text` from `user_id` to the chat of the group, with a photo it
        uploaded. 404 for a photo not uploaded by it, or sent already; 422
        for a text refused, or a video; 404 and 403 as the page. With a
        `client_key` sent already by `user_id` to this group, the message
        made then, unchanged and with no push (TASK-569)."""
        photo = attachment is not None
        kept = checked_text(text, attached=photo)
        if kept:
            reason = check_comment(kept)
            if reason is not None:
                raise CommentRejected(reason)
        now = self.now()
        try:
            with self.database.connect() as conn:
                member = self._member(conn, user_id, group_id)
                if client_key is not None:
                    before = self._sent_with(conn, user_id, group_id, client_key)
                    if before is not None:
                        return before
                if attachment is not None:
                    upload = conn.execute(
                        "SELECT kind FROM message_media WHERE id = %s"
                        " AND owner_id = %s AND message_id IS NULL"
                        " AND group_message_id IS NULL AND stored FOR UPDATE",
                        (attachment.media_id, user_id),
                    ).fetchone()
                    if upload is None:
                        raise AccountError(404, "http_error", NO_UPLOAD)
                    if upload["kind"] != "photo":
                        raise AccountError(422, "invalid_request", ONLY_PHOTOS)
                inserted = conn.execute(
                    "INSERT INTO group_messages (group_id, sender_id, text,"
                    " attachment, created_at, client_key)"
                    " VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
                    (
                        group_id,
                        user_id,
                        kept,
                        "photo" if photo else None,
                        now,
                        client_key,
                    ),
                ).fetchone()
                assert inserted is not None
                message_id: UUID = inserted["id"]
                if attachment is not None:
                    conn.execute(
                        "UPDATE message_media SET group_message_id = %s WHERE id = %s",
                        (message_id, attachment.media_id),
                    )
                # Writing reads: the chat is on the writer's screen.
                conn.execute(
                    "UPDATE group_members SET chat_read_at = %s"
                    " WHERE group_id = %s AND user_id = %s",
                    (now, group_id, user_id),
                )
                told = self._recipients(conn, user_id, group_id, now)
                kept_row = conn.execute(
                    f"SELECT {message_columns(self.photo_urls)}"
                    f" FROM group_messages m {WITH_MEDIA} WHERE m.id = %s",
                    (message_id,),
                ).fetchone()
                assert kept_row is not None
        except pg_errors.ForeignKeyViolation:
            # The account, or the group, was deleted while it was writing.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN) from None
        except pg_errors.UniqueViolation:
            # The same key sent twice at once: the other one made it.
            if client_key is None:
                raise
            with self.database.connect() as conn:
                again = self._sent_with(conn, user_id, group_id, client_key)
            if again is None:
                raise
            return again
        self._tell(
            _Told(
                user_id,
                told,
                group_id,
                member["name"],
                message_id,
                kept,
                photo,
            )
        )
        return _message(kept_row, user_id)

    def _sent_with(
        self,
        conn: Connection[DictRow],
        user_id: int,
        group_id: UUID,
        client_key: str,
    ) -> GroupMessageBody | None:
        """The message `user_id` sent to the group with `client_key`, as it
        sees it; None when there is none (TASK-569)."""
        row = conn.execute(
            f"SELECT {message_columns(self.photo_urls)}"
            f" FROM group_messages m {WITH_MEDIA} WHERE m.group_id = %s"
            " AND m.sender_id = %s AND m.client_key = %s",
            (group_id, user_id, client_key),
        ).fetchone()
        return None if row is None else _message(row, user_id)

    @staticmethod
    def _recipients(
        conn: Connection[DictRow], sender_id: int, group_id: UUID, now: datetime
    ) -> tuple[int, ...]:
        """The members to tell of a new message, marked as told now: not
        the writer, not one who muted the group nor one kept apart from the
        writer, and only one not told in the last PUSH_EVERY, or that read
        the chat since it was told."""
        rows = conn.execute(
            "UPDATE group_members gm SET chat_pushed_at = %s"
            " WHERE gm.group_id = %s AND gm.user_id <> %s AND NOT gm.muted"
            f" AND NOT {apart_sql('%s', 'gm.user_id')}"
            " AND (gm.chat_pushed_at IS NULL OR gm.chat_pushed_at <= %s"
            " OR gm.chat_read_at > gm.chat_pushed_at)"
            " RETURNING gm.user_id",
            (now, group_id, sender_id, sender_id, now - PUSH_EVERY),
        ).fetchall()
        return tuple(sorted(int(row["user_id"]) for row in rows))

    def _tell(self, told: _Told) -> None:
        """The pushes, after the write, outside the request
        (Pusher.notify_all); never raises."""
        try:
            pusher = self.pusher_of()
            if pusher is None:
                return
            pusher.notify_all(
                [
                    PushEvent(
                        "group_message",
                        told.sender_id,
                        recipient,
                        text=told.text,
                        key=str(told.message_id),
                        names={"en": told.group_name},
                        attachment="photo" if told.photo else None,
                        group_id=told.group_id,
                    )
                    for recipient in told.recipients
                ]
            )
        except Exception:
            log.exception("group chat: the pushes of a message were not sent")

    def read(self, user_id: int, group_id: UUID) -> None:
        """The chat read up to now."""
        with self.database.connect() as conn:
            self._member(conn, user_id, group_id)
            conn.execute(
                "UPDATE group_members SET chat_read_at = %s"
                " WHERE group_id = %s AND user_id = %s",
                (self.now(), group_id, user_id),
            )

    def delete(
        self, user_id: int, message_id: str
    ) -> Literal["deleted", "not_yours"] | None:
        """Deletes the message when `user_id` wrote it, or is the admin or a
        co-admin of its group; "not_yours" when it only sees it; None when
        it does not, as for an id that is not there."""
        wanted = _uuid(message_id)
        if wanted is None:
            return None
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT m.sender_id, gm.role FROM group_messages m"
                " JOIN group_members gm ON gm.group_id = m.group_id"
                " AND gm.user_id = %s JOIN groups g ON g.id = m.group_id"
                f" WHERE m.id = %s AND {SEEN} AND {seen_sql('gm.user_id')}",
                (user_id, wanted),
            ).fetchone()
            if row is None:
                return None
            if row["sender_id"] != user_id and row["role"] not in ("admin", "coadmin"):
                return "not_yours"
            conn.execute("DELETE FROM group_messages WHERE id = %s", (wanted,))
        return "deleted"

    def chats(
        self, user_id: int, limit: int = PAGE_SIZE, cursor: str | None = None
    ) -> GroupChatsBody:
        """The chats of `user_id`'s groups with a message it sees, the
        latest message first."""
        place: str = ""
        values: list[Any] = [user_id]
        if cursor is not None:
            place = " AND (last.created_at, g.id) < (%s, %s)"
            values += _after_cursor(cursor)
        with self.database.connect() as conn:
            rows = conn.execute(
                "SELECT g.id AS group_id, g.name, g.sports,"
                f" {group_photo_columns(self.photo_urls)}, {LAST_COLUMNS}"
                " FROM group_members gm JOIN groups g ON g.id = gm.group_id"
                " LEFT JOIN group_photos ph ON ph.group_id = g.id"
                f" JOIN LATERAL (SELECT {message_columns(self.photo_urls)}"
                " FROM group_messages m"
                f" {WITH_MEDIA} WHERE m.group_id = gm.group_id AND {SEEN}"
                " ORDER BY m.created_at DESC, m.id DESC LIMIT 1) last ON true"
                f" WHERE gm.user_id = %s AND {seen_sql('gm.user_id')}{place}"
                " ORDER BY last.created_at DESC, g.id DESC LIMIT %s",
                (*values, limit + 1),
            ).fetchall()
            page, more = rows[:limit], len(rows) > limit
            # Asked apart, for this page only, as messages.py does.
            news = {
                row["group_id"]: row["n"]
                for row in conn.execute(
                    f"SELECT gm.group_id, {UNREAD_COUNT} AS n FROM group_members gm"
                    " WHERE gm.user_id = %s AND gm.group_id = ANY(%s)",
                    (user_id, [row["group_id"] for row in page]),
                ).fetchall()
            }
        return GroupChatsBody(
            chats=[
                GroupChatBody(
                    group=_group(row),
                    last=_message(row, user_id),
                    unread=news[row["group_id"]] > 0,
                    unread_count=news[row["group_id"]],
                )
                for row in page
            ],
            next=(
                _cursor(page[-1]["created_at"], page[-1]["group_id"]) if more else None
            ),
        )


def unread_chats(conn: Connection[DictRow], user_id: int) -> int:
    """How many chats of `user_id`'s groups have a message it has not read:
    the field `groups` of GET /me/conversations/unread (messages.py)."""
    row = conn.execute(UNREAD_CHATS, (user_id,)).fetchone()
    assert row is not None
    return int(row["n"])


# --- The endpoints ---


def group_chat_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> GroupChat:
    """In the database of the accounts, on the same clock, with the app's
    pusher and its photos."""
    return GroupChat(
        accounts.database,
        accounts.now,
        lambda: getattr(request.app.state, "pusher", None),
        _photos_of(request.app),
        reads_photo_urls(request),
    )


def reads_photo_urls(request: Request) -> bool:
    """True when the app of the request shows the pictures of a group's
    chat from their addresses (READS_PHOTO_URLS)."""
    return any(
        value.strip().lower() == READS_PHOTO_URLS
        for line in request.headers.getlist(READS_HEADER)
        for value in line.split(",")
    )


def _photos_of(app: FastAPI) -> Callable[[], bool] | None:
    media = getattr(app.state, "message_media", None)
    if media is None:
        return None
    return lambda: "photo" in media.kinds()


Them = Annotated[GroupChat, Depends(group_chat_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {
    403: {"model": ErrorBody},
    404: {"model": ErrorBody},
}


def group_chat_routes() -> APIRouter:
    router = APIRouter(tags=["groups"], responses=ACCOUNT_ERRORS)
    # Per account, as the private messages: one person, one limit.
    written = RateLimiter(MAX_MESSAGES_PER_MINUTE)

    @router.get("/groups/{group_id}/messages", responses=NOT_FOUND)
    def messages(
        group_id: UUID,
        chat: Them,
        user: Me,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
        after: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
    ) -> GroupMessagesBody | GroupMessageNewsBody:
        if after is not None:
            if cursor is not None:
                raise AccountError(422, "invalid_request", AFTER_OR_CURSOR)
            return chat.news(user.id, group_id, after, limit)
        return chat.page(user.id, group_id, limit, cursor)

    @router.post(
        "/groups/{group_id}/messages",
        status_code=201,
        responses=NOT_FOUND,
    )
    def send(
        group_id: UUID, body: GroupMessageRequestBody, chat: Them, user: Me
    ) -> GroupMessageBody:
        wait = written.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_MESSAGES, math.ceil(wait)
            )
        return chat.send(user.id, group_id, body.text, body.attachment, body.client_key)

    @router.put(
        "/groups/{group_id}/messages/read", status_code=204, responses=NOT_FOUND
    )
    def read(group_id: UUID, chat: Them, user: Me) -> Response:
        chat.read(user.id, group_id)
        return Response(status_code=204)

    @router.delete("/group-messages/{message_id}", status_code=204, responses=NOT_FOUND)
    def delete(message_id: str, chat: Them, user: Me) -> Response:
        deleted = chat.delete(user.id, message_id)
        if deleted is None:
            raise HTTPException(404, NO_MESSAGE)
        if deleted == "not_yours":
            raise HTTPException(403, NOT_YOUR_MESSAGE)
        return Response(status_code=204)

    @router.get("/me/group-chats")
    def chats(
        chat: Them,
        user: Me,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
    ) -> GroupChatsBody:
        return chat.chats(user.id, limit, cursor)

    return router


def install_group_chat(app: FastAPI) -> None:
    """The chats of the groups; after install_comments, which answers the
    filter's refusal (comment_rejected), and install_message_media."""
    app.include_router(group_chat_routes())
