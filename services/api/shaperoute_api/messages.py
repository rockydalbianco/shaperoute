"""Private messages between two members, with message requests (TASK-319,
ADR-0279, docs/API.md, «Messages»).

A member writes to any other one it is not kept apart from (a block, a
member hidden: follows.apart_sql). One conversation for each pair, read and
written by the other's public_id. Where a message lands:

- with someone who follows the writer, or who accepted, replied or wrote
  first: in its «Messages», and the two write freely;
- with anyone else: in its «Requests», one message at most until it
  accepts («Accept»), replies, or deletes the request («Delete»: out of its
  view; nothing says so, and the writer may write one message again, as
  after a follow request declined, ADR-0173). The message of a request
  passes the filter of the comments (comment_filter.py); the others do not.

A message is plain text, 1 to MAX_MESSAGE_LENGTH characters, deleted for
both by who wrote it. Nobody is told a message was read: `read_at` only
says which conversations have news, to their own member. Deleting a
conversation takes its messages out of one's own view; a message neither
member sees any more is deleted. A block deletes the conversation of the
two (on_block), as it ends their follows; deleting either account deletes
it too (ON DELETE CASCADE). A message is reported (moderation.py, kind
"message") only by the other member of its conversation; hidden from the
report's email, who wrote it still sees it.

Each message is told by push to the other (push.py, "message", with its
beginning); a request once a day for each writer ("message_request",
without its text). Never by email.

A message of a conversation `open` to its writer may carry one attachment
(TASK-333, ADR-0289): a photo or a video uploaded first (message_media.py,
files on disk), or a drawing, a copy of the route as a favorite keeps it.
With one the text may be empty. A request is text only (409). An app that
does not ask `?with=attachments` reads «[Photo]», «[Video]» or «[Drawing]»
before the text instead. So does an app that does not read the activity of
a drawing attached, as its header X-MuW-Reads says (reads.py, TASK-387): it
never receives the drawing, and GET /messages/{id}/drawing is 404 for it.

A message may carry a post instead (TASK-455, ADR-0382): a pointer to a
drawing somebody published, never a copy. The message keeps the drawing's id
and nothing of it; who sends it must see the drawing, and each reader is
shown its card only while it may open the post itself, asked again at every
reading (drawings.drawing_seen_sql). The block «A post attached», below.

A message may carry a live share too (TASK-468 part A1b, ADR-0381): its
owner sends it from the recording («Send in MuW», POST
/me/live-shares/{id}/send) or as an attachment, in a conversation `open` to
it. Sending it lets the other see it in the app (live_share_recipients);
the card says how it goes, asked at every reading, and is null once the
share is gone or the reader may not see it: «Live ended». Only an app that
says READS_LIVE in X-MuW-Reads receives it; the others read «[Live]».

An outing proposed with «Invite» (TASK-592 part E4) goes in the same way: its
id, written by outing_invites.py with the outing itself and never attached
from here, and a card asked again at every reading. READS_OUTING, «[Outing]».

An open conversation is asked again every few seconds (TASK-498): the first
page says `latest`, the place of its newest message, and `?after=<latest>`
answers only what came after it (MessageNewsBody), without the other's
picture and in two queries when nothing did. What that answer cannot say (a
message deleted or hidden, the other's name and picture, a card that
changed) is still said by the page, which the app reads now and then.
"""

from __future__ import annotations

import math
import unicodedata
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Annotated, Any, Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    FastAPI,
    HTTPException,
    Query,
    Request,
    Response,
)
from fastapi.responses import JSONResponse
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, model_validator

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
from shaperoute_api.activities import EPOCH, MICROSECOND, turn_kept
from shaperoute_api.comment_filter import check_comment
from shaperoute_api.db import Database
from shaperoute_api.drawings import NO_DRAWING as NO_POST
from shaperoute_api.drawings import _line, drawing_seen_sql, photo_url
from shaperoute_api.favorites import FavoriteRequestBody
from shaperoute_api.follows import (
    CURSOR_PATTERN,
    MAX_PAGE_SIZE,
    NO_PROFILE,
    PAGE_SIZE,
    PersonBody,
    _account,
    _apart,
    _person,
    apart_sql,
    follows_sql,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.push import PushEvent, notify
from shaperoute_api.reads import EVERYTHING, READS_HEADER, Reads, Shown
from shaperoute_api.recommended import preview
from shaperoute_api.schemas import MAX_IMAGE_BYTES, ErrorBody, ErrorDetail

if TYPE_CHECKING:
    # Not at run time: message_media.py reads SEEN here.
    from shaperoute_api.message_media import MessageMedia

MAX_MESSAGE_LENGTH = 1000
# A chat goes faster than comments; more is a script.
MAX_MESSAGES_PER_MINUTE = 20
# The most a conversation of the list counts as not read: the app says «9+»
# from ten on (TASK-353; CONVERSATION_UNREAD_COUNT_MAX in shared-types).
UNREAD_COUNT_MAX = 10

# Where who asks stands in a conversation:
# - "open": it writes freely;
# - "first": it writes one message, a request for the other;
# - "waiting": it wrote that one, and writes again once the other accepts;
# - "request": the other wrote it a request: «Accept», «Delete», «Block».
State = Literal["open", "first", "waiting", "request"]
Box = Literal["inbox", "requests"]

# The attachments (TASK-333, ADR-0289): the user's limits of 2026-10-29.
AttachmentKind = Literal["photo", "video", "drawing", "post", "live", "outing"]
VIDEO_MAX_S = 60
VIDEO_MAX_BYTES = 40_000_000
# A photo before the API makes it smaller: as the photos of the drawings.
PHOTO_MAX_BYTES = MAX_IMAGE_BYTES
# A video is kept this long after its message, then «This video has expired».
VIDEO_DAYS = 30
# What an app that does not ask ?with=attachments reads before the text.
OLD_APP_LABELS: dict[str, str] = {
    "photo": "[Photo]",
    "video": "[Video]",
    "drawing": "[Drawing]",
    "post": "[Post]",
    "live": "[Live]",
    "outing": "[Outing]",
}
WITH_ATTACHMENTS = "attachments"
# The activity of the route a message carries (FavoriteRequestBody).
DRAWN_ACTIVITY = "m.drawing->>'activity'"

MESSAGE_EMPTY = "A message needs some words."
MESSAGE_TOO_LONG = f"A message is at most {MAX_MESSAGE_LENGTH} characters."
MESSAGE_NOT_TEXT = (
    "A message is words and new lines: it cannot hold control characters."
)
NOT_YOURSELF = "You cannot write to yourself."
TOO_MANY_MESSAGES = "Too many messages in a minute: wait a moment and try again."
WAITING = "Your message request is waiting: write again once it is accepted."
NO_CONVERSATION = "No conversation with this member."
NO_MESSAGE = "No message with this id."
NOT_YOUR_MESSAGE = "Only who wrote a message deletes it."
NEGATIVE_MESSAGE = "You can't send negative messages in this app."
ATTACHMENT_IN_REQUEST = (
    "Photos, videos and drawings can be sent once they accept your message."
)
AFTER_OR_CURSOR = "Ask for the messages after a place or before one, not both."
NO_UPLOAD = "No photo or video with this id to send: upload it again."
NO_DRAWING = "No drawing in a message with this id."


def checked_text(value: str, attached: bool = False) -> str:
    """The message as kept: without spaces at either end; or 422 saying
    what is wrong with it. New lines stay. Empty only with an attachment."""
    text = value.strip()
    if not text and not attached:
        raise AccountError(422, "invalid_request", MESSAGE_EMPTY)
    if len(text) > MAX_MESSAGE_LENGTH:
        raise AccountError(422, "invalid_request", MESSAGE_TOO_LONG)
    if any(unicodedata.category(c) == "Cc" and c != "\n" for c in text):
        raise AccountError(422, "invalid_request", MESSAGE_NOT_TEXT)
    return text


class MessageRejected(Exception):
    """The message of a request the filter refuses: 422 comment_rejected,
    with `reason`, as a comment (the app says it in its words)."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def rejected_answer(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, MessageRejected)
    detail = ErrorDetail.model_validate(
        {"code": "comment_rejected", "message": NEGATIVE_MESSAGE, "reason": exc.reason}
    )
    return JSONResponse(status_code=422, content=ErrorBody(error=detail).model_dump())


# --- The bodies ---


class MessageAttachmentRequestBody(BaseModel):
    """What a message carries: a photo or a video uploaded with POST
    /me/message-media, a drawing, or a post; one of them."""

    model_config = ConfigDict(extra="forbid")

    media_id: UUID | None = None
    drawing: FavoriteRequestBody | None = None
    """The route as PUT /me/favorites/{key} takes it."""
    post_id: UUID | None = None
    """A drawing published, which who sends sees (TASK-455): its id only."""
    live_share_id: UUID | None = None
    """One's own live share going on (TASK-468): its id only."""

    @model_validator(mode="after")
    def one_of_them(self) -> MessageAttachmentRequestBody:
        given = (self.media_id, self.drawing, self.post_id, self.live_share_id)
        if sum(one is not None for one in given) != 1:
            raise ValueError(
                "attachment: a media_id, a drawing, a post_id or a live_share_id,"
                " one of them"
            )
        return self


class MessageRequestBody(BaseModel):
    """POST /conversations/{public_id}/messages:
    packages/shared-types/fixtures/message-request.json, and with an
    attachment message-attachment-request.json."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(
        default="",
        description=(
            f"1 to {MAX_MESSAGE_LENGTH} characters once the spaces at either end"
            " are gone; new lines are kept. May be empty with an attachment."
        ),
    )
    attachment: MessageAttachmentRequestBody | None = None


LatLon = tuple[float, float]


class DrawingCardBody(BaseModel):
    """A drawing as the conversation shows it; GET /messages/{id}/drawing
    has it whole."""

    title: str | None
    shape: str | None
    word: str | None
    style: Literal["round", "block"] | None
    distance_m: int
    route_m: int
    activity: str
    rotation_deg: float | None
    preview: list[LatLon]
    """At most 64 points of its line."""


# What a post without a run that can be sent is (TASK-562, and a member's
# recipe from TASK-564 part D): drawings.py calls them so in a drawing's
# `source`.
PostCardSource = Literal["plan", "routine", "recipe"]


class PostCoverBody(BaseModel):
    """The cover of a recipe posted, on the card of its post (TASK-564 part
    D): the first of its photos, a JPEG fetched with the token from `url`
    (GET /drawings/{id}/photos/{n}), as a photo of a drawing."""

    url: str
    """On this API; it changes when the photo does."""
    width: int
    height: int


class PostCardBody(BaseModel):
    """A post as the conversation shows it to who asks (TASK-455, ADR-0382):
    packages/shared-types/fixtures/message-post.json. GET /drawings/{id} has
    it whole."""

    id: UUID
    """The drawing's."""
    author: PersonBody
    title: str | None
    """Its owner's; null: none."""
    shape: str | None
    word: str | None
    style: str | None
    route_title: str | None
    """As in a drawing: what its route draws without a shape or a word."""
    distance_m: int
    activity: str
    rotation_deg: float | None
    preview: list[LatLon]
    """At most 64 points of its line; none for a post without one."""
    source: PostCardSource | None = None
    """A gym plan posted (TASK-485) or a stretching routine posted (TASK-466
    part E), without a run (TASK-562): its activity is `gym` or
    `stretching`, no distance, no line. Null for the post of a run. Only an
    app that reads `plans` or `routines` is given one. A member's recipe
    posted (TASK-564 part D) is `recipe`: its activity says `recipe` too,
    which is no sport, and only an app that reads `recipes` is given one."""
    name: str | None = None
    """The plan's, the routine's or the recipe's name, as its post carries
    it; null for the post of a run."""
    cover: PostCoverBody | None = None
    """The cover of a recipe posted (TASK-564 part D); null for every other
    post, which has a line or nothing to show."""


class OutingCardBody(BaseModel):
    """An outing proposed with «Invite» as the conversation shows it to who
    asks (TASK-592 part E4): packages/shared-types/fixtures/
    message-outing.json. GET /group-runs/{id} shows it whole."""

    id: UUID
    title: str
    activity: str
    starts_at: datetime
    i_am_going: bool
    """Whether who asks goes; always for its organiser."""


class LiveCardBody(BaseModel):
    """A live share as the conversation shows it to who asks (TASK-468,
    ADR-0381): packages/shared-types/fixtures/message-live.json. GET
    /live-shares/{share_id} shows it whole."""

    share_id: UUID
    activity: str
    status: Literal["live", "paused", "finished", "stopped", "expired"]
    distance_m: int | None
    duration_s: int | None
    """The last numbers the phone sent; null after the end."""
    updated_at: datetime | None
    """When the phone last sent; null once stopped or expired."""


class AttachmentBody(BaseModel):
    """What a message carries besides its text."""

    kind: AttachmentKind
    media_id: UUID | None
    """A photo's or a video's: GET /message-media/{media_id}. Null for a
    drawing and for a video expired."""
    width: int | None
    height: int | None
    duration_ms: int | None
    """A video's length."""
    poster: bool
    """A video's first picture: GET /message-media/{media_id}/poster."""
    expired: bool
    """A video VIDEO_DAYS after its message: gone from the server."""
    drawing: DrawingCardBody | None
    post: PostCardBody | None = None
    """A post's card while who asks may open the post; null for one it may
    not see, or gone: «This post is no longer available». Always answered
    from TASK-455; the default is for the examples written before."""
    live: LiveCardBody | None = None
    """A live share's card (TASK-468) while who asks may see it; null once
    it is gone: «Live ended»."""
    outing: OutingCardBody | None = None
    """An outing's card (TASK-592 part E4) while who asks may see it; null
    once it is cancelled or gone: «This outing is no longer available.»"""


class MessageBody(BaseModel):
    """One message, as who asks sees it:
    packages/shared-types/fixtures/message.json."""

    id: UUID
    text: str
    created_at: datetime
    mine: bool
    """Who asks wrote it, and may delete it."""
    attachment: AttachmentBody | None
    """Null for text only (TASK-333)."""


class AttachmentsAllowedBody(BaseModel):
    """What who asks may attach in this conversation now."""

    kinds: list[AttachmentKind]
    """"video" leaves while the server is full of them; "post" only for an
    app that reads it (READS_POST)."""
    video_max_s: int
    video_max_bytes: int
    photo_max_bytes: int


class MessagesBody(BaseModel):
    """GET /conversations/{public_id}/messages: a page, the latest first:
    packages/shared-types/fixtures/messages.json."""

    person: PersonBody
    state: State
    messages: list[MessageBody]
    next: str | None
    """The `cursor` of the page of older ones; null on the oldest."""
    attachments: AttachmentsAllowedBody | None
    """Null outside an `open` conversation: a request is text only. An API
    before TASK-333 has no field, and the app shows no «+»."""
    latest: str | None = None
    """The `after` of the next check (TASK-498): the place of the newest
    message, NOTHING_YET in a conversation without one. Null on a page of
    older ones. An API before has no field, and the app asks the page."""


class MessageNewsBody(BaseModel):
    """GET /conversations/{public_id}/messages?after=: what came after a
    place, for a conversation on screen (TASK-498):
    packages/shared-types/fixtures/message-news.json. Never the other's
    picture, nor what may be attached: the page says them."""

    state: State
    messages: list[MessageBody]
    """Those after `after`, the latest first; none when nothing came."""
    more: bool
    """More came than a page holds, and the oldest of them are not here:
    the app reads the first page again."""
    latest: str
    """The `after` of the next check: the place of the newest message
    here, or the `after` asked when there is none."""


class ConversationBody(BaseModel):
    """One conversation in a list: who with, and its latest message."""

    person: PersonBody
    last: MessageBody
    unread: bool
    """The other wrote since who asks last read it."""
    unread_count: int
    """How many it wrote since, up to UNREAD_COUNT_MAX (TASK-353)."""


class ConversationsBody(BaseModel):
    """GET /me/conversations: a page, the latest message first:
    packages/shared-types/fixtures/conversations.json."""

    conversations: list[ConversationBody]
    next: str | None
    """The `cursor` of the next page; null on the last one."""
    total: int
    """How many conversations the box has, on every page."""


class UnreadBody(BaseModel):
    """GET /me/conversations/unread: what the dot of «Messages» counts:
    packages/shared-types/fixtures/conversations-unread.json."""

    unread: int
    """Conversations of «Messages» with a message not read yet."""
    requests: int
    """Message requests waiting for an answer."""
    groups: int = 0
    """Chats of one's groups with a message not read yet (TASK-495 part E,
    group_chat.py). An API before has no field; an app before ignores it."""


# --- In the database ---

# The messages the member of `cm` sees: not before it cleared them, and not
# one hidden from a report's email unless it wrote it.
SEEN = (
    "(cm.cleared_at IS NULL OR m.created_at > cm.cleared_at)"
    " AND (m.hidden_at IS NULL OR m.sender_id = cm.user_id)"
)
# What the member of `cm` has not read: a message of the other since.
UNREAD = (
    "EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = cm.conversation_id"
    f" AND m.sender_id = cm.other_id AND {SEEN}"
    " AND (cm.read_at IS NULL OR m.created_at > cm.read_at))"
)
# How many of them, the latest first: never more than UNREAD_COUNT_MAX rows
# read for each conversation of a page (TASK-353).
UNREAD_COUNT = (
    "(SELECT count(*) FROM (SELECT 1 FROM messages m"
    " WHERE m.conversation_id = cm.conversation_id"
    f" AND m.sender_id = cm.other_id AND {SEEN}"
    " AND (cm.read_at IS NULL OR m.created_at > cm.read_at)"
    f" ORDER BY m.created_at DESC LIMIT {UNREAD_COUNT_MAX}) AS news)"
)
# The conversations of a box, as the member of `cm` sees them: one
# placeholder, its users.id, then the box's condition.
BOX_OF: dict[Box, str] = {
    "inbox": "cm.accepted_at IS NOT NULL",
    "requests": "cm.accepted_at IS NULL",
}
# A message with its attachment (TASK-333): `m` with `mm`, its photo or
# video if it has one.
MESSAGE_COLUMNS = (
    "m.id, m.text, m.created_at, m.sender_id, m.attachment, m.drawing_card,"
    " m.post_id, m.live_share_id, m.group_run_id, mm.id AS media_id, mm.width,"
    " mm.height, mm.duration_ms, mm.poster_bytes, mm.stored"
)
WITH_MEDIA = "LEFT JOIN message_media mm ON mm.message_id = m.id"
LAST = (
    f"JOIN LATERAL (SELECT {MESSAGE_COLUMNS} FROM messages m {WITH_MEDIA}"
    " WHERE m.conversation_id = cm.conversation_id"
    f" AND {SEEN} ORDER BY m.created_at DESC, m.id DESC LIMIT 1) last ON true"
)
LAST_COLUMNS = (
    "last.id, last.text, last.created_at, last.sender_id, last.attachment,"
    " last.drawing_card, last.post_id, last.live_share_id, last.group_run_id,"
    " last.media_id,"
    " last.width, last.height, last.duration_ms, last.poster_bytes, last.stored"
)


def _box(box: Box) -> str:
    return (
        "conversation_members cm"
        " JOIN users u ON u.id = cm.other_id"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        f" {LAST}"
        f" WHERE cm.user_id = %s AND {BOX_OF[box]}"
        f" AND NOT {apart_sql('cm.user_id', 'cm.other_id')}"
    )


def _cursor(at: datetime, key: UUID) -> str:
    return f"{(at - EPOCH) // MICROSECOND}-{key.hex}"


def _after_cursor(cursor: str) -> tuple[datetime, UUID]:
    micros, key = cursor.split("-")
    return EPOCH + int(micros) * MICROSECOND, UUID(key)


# The `latest` of a conversation without messages: every message is after it.
NOTHING_YET = _cursor(EPOCH, UUID(int=0))
# Who the conversation is with and where the two stand, in one query, for
# the check of every few seconds (Messages.news). Placeholders: who asks,
# three times, then the other's public_id. `open` is the common case of
# _state, answered without asking again: the other accepted, and who asks
# has no request waiting for its own answer.
NEWS_OF = (
    f"SELECT u.id, {apart_sql('%s', 'u.id')} AS apart, mine.conversation_id,"
    " (mine.user_id IS NULL OR mine.accepted_at IS NOT NULL)"
    " AND theirs.accepted_at IS NOT NULL AS open"
    " FROM users u"
    " LEFT JOIN conversation_members mine"
    " ON mine.user_id = %s AND mine.other_id = u.id"
    " LEFT JOIN conversation_members theirs"
    " ON theirs.user_id = u.id AND theirs.other_id = %s"
    " WHERE u.public_id = %s"
)


def _uuid(value: str) -> UUID | None:
    try:
        return UUID(value)
    except ValueError:
        return None


def _pair(a: int, b: int) -> tuple[int, int]:
    return (a, b) if a < b else (b, a)


def _member(conn: Connection[DictRow], user_id: int, other: int) -> DictRow | None:
    """The row of `user_id` in its conversation with `other`; None without
    one."""
    return conn.execute(
        "SELECT conversation_id, accepted_at, cleared_at, read_at"
        " FROM conversation_members WHERE user_id = %s AND other_id = %s",
        (user_id, other),
    ).fetchone()


def _state(conn: Connection[DictRow], user_id: int, other: int) -> State:
    """Where `user_id` stands towards `other`: the comment of State."""
    mine, theirs = _member(conn, user_id, other), _member(conn, other, user_id)
    if mine is not None and mine["accepted_at"] is None:
        asked = conn.execute(
            "SELECT 1 FROM messages m JOIN conversation_members cm"
            " ON cm.conversation_id = m.conversation_id AND cm.user_id = %s"
            f" WHERE m.conversation_id = %s AND m.sender_id = %s AND {SEEN}",
            (user_id, mine["conversation_id"], other),
        ).fetchone()
        if asked is not None:
            return "request"
    if theirs is not None and theirs["accepted_at"] is not None:
        return "open"
    followed = conn.execute(
        f"SELECT {follows_sql('%s', '%s')} AS yes", (other, user_id)
    ).fetchone()
    if followed is not None and followed["yes"]:
        return "open"
    if theirs is not None:
        # The one message of a request, still in the other's view.
        pending = conn.execute(
            "SELECT 1 FROM messages WHERE conversation_id = %s AND sender_id = %s"
            " AND (%s::timestamptz IS NULL OR created_at > %s)",
            (
                theirs["conversation_id"],
                user_id,
                theirs["cleared_at"],
                theirs["cleared_at"],
            ),
        ).fetchone()
        if pending is not None:
            return "waiting"
    return "first"


def _other(conn: Connection[DictRow], user_id: int, public_id: str) -> int:
    """The users.id of the member `user_id` writes to: 404 for nobody, or
    one kept apart; 422 for itself."""
    other = _account(conn, public_id)
    if other == user_id:
        raise AccountError(422, "invalid_request", NOT_YOURSELF)
    if _apart(conn, user_id, other):
        raise AccountError(404, "http_error", NO_PROFILE)
    return other


def _person_of(
    conn: Connection[DictRow], user_id: int, photo_urls: bool = False
) -> PersonBody:
    row = conn.execute(
        f"SELECT {person_columns(photo_urls)} FROM users u"
        " LEFT JOIN profile_photos p ON p.user_id = u.id WHERE u.id = %s",
        (user_id,),
    ).fetchone()
    assert row is not None
    return _person(row)


def expired(created_at: datetime, now: datetime) -> bool:
    """A video's message older than VIDEO_DAYS: its file is gone, or goes
    at the next round."""
    return created_at <= now - timedelta(days=VIDEO_DAYS)


def _attachment(
    row: DictRow,
    now: datetime,
    posts: Mapping[UUID, PostCardBody],
    lives: Mapping[UUID, LiveCardBody] | None = None,
    outings: Mapping[UUID, OutingCardBody] | None = None,
) -> AttachmentBody | None:
    kind: AttachmentKind | None = row["attachment"]
    if kind is None:
        return None
    if kind == "outing":
        return AttachmentBody(
            kind=kind,
            media_id=None,
            width=None,
            height=None,
            duration_ms=None,
            poster=False,
            expired=False,
            drawing=None,
            # None once cancelled or gone, or who asks may not see it.
            outing=(outings or {}).get(row["group_run_id"]),
        )
    if kind == "live":
        return AttachmentBody(
            kind=kind,
            media_id=None,
            width=None,
            height=None,
            duration_ms=None,
            poster=False,
            expired=False,
            drawing=None,
            # None once the share is gone, or who asks may not see it.
            live=(lives or {}).get(row["live_share_id"]),
        )
    if kind == "post":
        return AttachmentBody(
            kind=kind,
            media_id=None,
            width=None,
            height=None,
            duration_ms=None,
            poster=False,
            expired=False,
            drawing=None,
            # None for a post deleted, and for one who asks may not open.
            post=posts.get(row["post_id"]),
        )
    if kind == "drawing":
        return AttachmentBody(
            kind=kind,
            media_id=None,
            width=None,
            height=None,
            duration_ms=None,
            poster=False,
            expired=False,
            drawing=DrawingCardBody.model_validate(row["drawing_card"]),
        )
    gone = kind == "video" and (not row["stored"] or expired(row["created_at"], now))
    return AttachmentBody(
        kind=kind,
        media_id=None if gone else row["media_id"],
        width=row["width"],
        height=row["height"],
        duration_ms=row["duration_ms"],
        poster=not gone and row["poster_bytes"] is not None,
        expired=gone,
        drawing=None,
    )


def _message(
    row: DictRow,
    user_id: int,
    now: datetime,
    with_attachments: bool = True,
    reads: Reads = EVERYTHING,
    posts: Mapping[UUID, PostCardBody] | None = None,
    lives: Mapping[UUID, LiveCardBody] | None = None,
    outings: Mapping[UUID, OutingCardBody] | None = None,
) -> MessageBody:
    """`posts`: the cards of the posts who asks may open (_post_cards); None
    for an app that does not read a post attached, which reads «[Post]».
    `lives` the same for the live shares (_live_cards, «[Live]»), `outings`
    for the outings (_outing_cards, «[Outing]»)."""
    text: str = row["text"]
    kind = row["attachment"]
    unread = (
        (kind == "drawing" and not reads.shows(row["drawing_card"]["activity"]))
        or (kind == "post" and posts is None)
        or (kind == "live" and lives is None)
        or (kind == "outing" and outings is None)
    )
    if kind is not None and (unread or not with_attachments):
        # An app of before reads its text only.
        text = f"{OLD_APP_LABELS[kind]} {text}".rstrip()
    return MessageBody(
        id=row["id"],
        text=text,
        created_at=row["created_at"],
        mine=row["sender_id"] == user_id,
        attachment=(
            None if unread else _attachment(row, now, posts or {}, lives, outings)
        ),
    )


def drawing_card(drawing: FavoriteRequestBody) -> DrawingCardBody:
    """The drawing as the conversation shows it."""
    return DrawingCardBody(
        title=drawing.title,
        shape=drawing.shape,
        word=drawing.word,
        style=drawing.style,
        distance_m=drawing.distance_m,
        route_m=drawing.route_m,
        activity=drawing.activity,
        rotation_deg=drawing.rotation_deg,
        preview=preview(drawing.points),
    )


# --- A post attached (TASK-455, ADR-0382) ---

# What an app says in X-MuW-Reads when it shows a post attached. Read here
# and not in reads.py, which lists what a run can be: an API of before leaves
# the value out, as every one it does not know, and an app of before, which
# asks ?with=attachments already, never says it.
READS_POST = "post"
POST_ONLY_YOU = "Only you can see this post: choose who can see it, then send it."
# The drawing `d` is a post that can be sent: of a run, of a gym plan or of
# a stretching routine (TASK-562), or a member's recipe published (TASK-564
# part D): one that waits for its first photo is not, for its owner either,
# since nobody else would open it. One of photos only or of a night of
# sleep is not sent in a chat: the app offers no «Share» under it.
SENDABLE_SQL = (
    "(d.run_id IS NOT NULL OR d.plan IS NOT NULL OR d.stretch_routine IS NOT NULL"
    " OR (d.recipe IS NOT NULL AND d.published_at IS NOT NULL))"
)


def reads_posts(request: Request) -> bool:
    """True when the app of the request shows a post attached."""
    return any(
        value.strip().lower() == READS_POST
        for line in request.headers.getlist(READS_HEADER)
        for value in line.split(",")
    )


def _post_cards(
    conn: Connection[DictRow],
    viewer_id: int,
    rows: Sequence[DictRow],
    reads: Reads,
    photo_urls: bool = False,
) -> dict[UUID, PostCardBody]:
    """The posts the messages of `rows` point at, as `viewer_id` sees them
    now: those it may open and no other (drawing_seen_sql: who can see it, a
    follow accepted, no block either way, nothing hidden), of an activity
    its app shows. Asked at every reading, for who wrote the message too:
    nothing of a post is kept in a message, so a post deleted, made private,
    or of someone no longer followed is gone from the next page."""
    wanted = [row["post_id"] for row in rows if row["post_id"] is not None]
    if not wanted:
        return {}
    # A plan or a routine posted has no run (TASK-562), nor has a recipe
    # (TASK-564 part D): only an app that reads it is given it
    # (Reads.drawings_sql), as in the feed. The cover of a recipe is the
    # first of its photos by place, as recipe_posts.py says; the photos of
    # any other post are not read.
    found = conn.execute(
        "SELECT d.id, d.title, r.shape, r.word, r.style, r.title AS route_title,"
        " r.distance_m, r.activity, r.route_rotation_deg,"
        " d.plan ->> 'name' AS plan_name, d.plan IS NOT NULL AS is_plan,"
        " d.stretch_routine ->> 'name' AS routine_name,"
        " d.stretch_routine IS NOT NULL AS is_routine,"
        " d.recipe ->> 'name' AS recipe_name, d.recipe IS NOT NULL AS is_recipe,"
        " c.n AS cover_n, c.width AS cover_width, c.height AS cover_height,"
        " c.updated_at AS cover_at,"
        f" ST_AsGeoJSON(d.preview, 15) AS track, {person_columns(photo_urls)}"
        " FROM drawings d LEFT JOIN runs r ON r.id = d.run_id"
        " JOIN users u ON u.id = d.user_id"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        " LEFT JOIN LATERAL (SELECT ph.n, ph.width, ph.height, ph.updated_at"
        " FROM drawing_photos ph WHERE ph.drawing_id = d.id"
        " ORDER BY ph.n LIMIT 1) c ON d.recipe IS NOT NULL"
        f" WHERE d.id = ANY(%s) AND {drawing_seen_sql('%s')}"
        f" AND {SENDABLE_SQL} AND {reads.drawings_sql()}",
        (wanted, viewer_id),
    ).fetchall()
    return {row["id"]: _post_card(row) for row in found}


def _post_card(row: DictRow) -> PostCardBody:
    """The card of one post `_post_cards` found: of a run, or of a plan or a
    routine posted, without a run (TASK-562), or of a recipe posted, with
    its name and its cover (TASK-564 part D)."""
    if row["is_recipe"]:
        return PostCardBody(
            id=row["id"],
            author=_person(row),
            title=row["title"],
            shape=None,
            word=None,
            style=None,
            route_title=None,
            distance_m=0,
            activity="recipe",
            rotation_deg=None,
            preview=[],
            source="recipe",
            name=row["recipe_name"],
            cover=(
                None
                if row["cover_n"] is None
                else PostCoverBody(
                    url=photo_url(row["id"], row["cover_n"], row["cover_at"]),
                    width=row["cover_width"],
                    height=row["cover_height"],
                )
            ),
        )
    if row["is_plan"] or row["is_routine"]:
        plan = bool(row["is_plan"])
        return PostCardBody(
            id=row["id"],
            author=_person(row),
            title=row["title"],
            shape=None,
            word=None,
            style=None,
            route_title=None,
            distance_m=0,
            activity="gym" if plan else "stretching",
            rotation_deg=None,
            preview=[],
            source="plan" if plan else "routine",
            name=row["plan_name"] if plan else row["routine_name"],
        )
    return PostCardBody(
        id=row["id"],
        author=_person(row),
        title=row["title"],
        shape=row["shape"],
        word=row["word"],
        style=row["style"],
        route_title=row["route_title"],
        distance_m=row["distance_m"],
        activity=row["activity"],
        rotation_deg=turn_kept(row["route_rotation_deg"]),
        preview=preview(_line(row["track"])),
    )


def _sendable_post(conn: Connection[DictRow], user_id: int, post_id: UUID) -> None:
    """Nothing when `user_id` may send the drawing `post_id`: it sees it, and
    somebody else may. A post of a run, of a gym plan or of a stretching
    routine (TASK-562, SENDABLE_SQL), or a recipe published (TASK-564 part
    D). 404 for one it does not see, or of photos only or of a night of
    sleep, or its own recipe without a photo yet, as for an id that is not
    there; 422 for its own that only it sees."""
    row = conn.execute(
        "SELECT d.visibility FROM drawings d"
        f" WHERE d.id = %s AND {SENDABLE_SQL} AND {drawing_seen_sql('%s')}",
        (post_id, user_id),
    ).fetchone()
    if row is None:
        raise AccountError(404, "http_error", NO_POST)
    if row["visibility"] == "only_me":
        raise AccountError(422, "invalid_request", POST_ONLY_YOU)


# --- A live share attached (TASK-468 part A1b, ADR-0381) ---

# What an app says in X-MuW-Reads when it shows a live share attached, as
# READS_POST.
READS_LIVE = "live"
LIVE_NOT_YOURS = "No live share of yours with this id."
LIVE_ENDED = "This live share has ended: make a new one."


def reads_lives(request: Request) -> bool:
    """True when the app of the request shows a live share attached."""
    return any(
        value.strip().lower() == READS_LIVE
        for line in request.headers.getlist(READS_HEADER)
        for value in line.split(",")
    )


def _live_cards(
    conn: Connection[DictRow],
    viewer_id: int,
    rows: Sequence[DictRow],
    now: datetime,
) -> dict[UUID, LiveCardBody]:
    """The live shares the messages of `rows` point at, as `viewer_id` may
    see them now (live_shares.MAY_SEE_SQL: its owner, or one it was sent to
    with no block either way). Asked at every reading."""
    from shaperoute_api.live_shares import MAY_SEE_SQL, _status

    wanted = [r["live_share_id"] for r in rows if r["live_share_id"] is not None]
    if not wanted:
        return {}
    found = conn.execute(
        "SELECT s.id, s.activity, s.expires_at, s.finished_at, s.stopped_at,"
        " s.paused, s.stats, s.updated_at FROM live_shares s"
        f" WHERE s.id = ANY(%(ids)s) AND {MAY_SEE_SQL}",
        {"ids": wanted, "viewer": viewer_id},
    ).fetchall()
    cards: dict[UUID, LiveCardBody] = {}
    for row in found:
        status = _status(row, now)
        # Null after the end: the sweep may keep a warned share's numbers
        # for its safety contacts (TASK-597 part A3b), not for the chat.
        ended = status in ("stopped", "expired")
        stats: dict[str, Any] = {} if ended else (row["stats"] or {})
        cards[row["id"]] = LiveCardBody(
            share_id=row["id"],
            activity=row["activity"],
            status=status,
            distance_m=stats.get("distance_m"),
            duration_s=stats.get("duration_s"),
            updated_at=None if ended else row["updated_at"],
        )
    return cards


def _sendable_live(
    conn: Connection[DictRow], user_id: int, share_id: UUID, other: int, now: datetime
) -> None:
    """Nothing when `user_id` may send its share `share_id`, which goes on;
    the other may see it from now on (live_share_recipients). 404 for a
    share not its own, as for none; 422 for one that ended."""
    from shaperoute_api.live_shares import _status

    row = conn.execute(
        "SELECT id, expires_at, finished_at, stopped_at, paused FROM live_shares"
        " WHERE id = %s AND user_id = %s",
        (share_id, user_id),
    ).fetchone()
    if row is None:
        raise AccountError(404, "http_error", LIVE_NOT_YOURS)
    if _status(row, now) in ("stopped", "expired", "finished"):
        raise AccountError(422, "invalid_request", LIVE_ENDED)
    conn.execute(
        "INSERT INTO live_share_recipients (share_id, user_id, sent_at)"
        " VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
        (share_id, other, now),
    )


# --- An outing proposed with «Invite» (TASK-592 part E4, ADR-0456) ---

# What an app says in X-MuW-Reads when it shows an outing attached, as
# READS_LIVE.
READS_OUTING = "outing"


def reads_outings(request: Request) -> bool:
    """True when the app of the request shows an outing attached."""
    return any(
        value.strip().lower() == READS_OUTING
        for line in request.headers.getlist(READS_HEADER)
        for value in line.split(",")
    )


def _outing_cards(
    conn: Connection[DictRow],
    viewer_id: int,
    rows: Sequence[DictRow],
    reads: Reads = EVERYTHING,
) -> dict[UUID, OutingCardBody]:
    """The outings the messages of `rows` point at, not cancelled, as
    `viewer_id` may open them now (group_runs.seen_sql, of a sport `reads`
    shows). Asked at every reading."""
    from shaperoute_api.group_runs import seen_sql

    wanted = [r["group_run_id"] for r in rows if r["group_run_id"] is not None]
    if not wanted:
        return {}
    found = conn.execute(
        "SELECT g.id, g.title, g.activity, g.starts_at,"
        " (g.owner_id = %(viewer)s OR EXISTS (SELECT 1 FROM group_run_going mine"
        " WHERE mine.group_run_id = g.id AND mine.user_id = %(viewer)s))"
        " AS i_am_going FROM group_runs g WHERE g.id = ANY(%(ids)s)"
        f" AND g.cancelled_at IS NULL AND {seen_sql('%(viewer)s')}"
        f" AND {reads.routes_sql('g.activity', 'g.line IS NOT NULL')}",
        {"ids": wanted, "viewer": viewer_id},
    ).fetchall()
    return {row["id"]: OutingCardBody(**row) for row in found}


# --- Writing in a conversation ---


def opened(conn: Connection[DictRow], user_id: int, other: int, now: datetime) -> UUID:
    """The conversation of the two, made when it is not there, locked: one
    writer at a time, so two requests sent together are still one."""
    low, high = _pair(user_id, other)
    conn.execute(
        "INSERT INTO conversations (low_id, high_id, created_at)"
        " VALUES (%s, %s, %s) ON CONFLICT (low_id, high_id) DO NOTHING",
        (low, high, now),
    )
    row = conn.execute(
        "SELECT id FROM conversations WHERE low_id = %s AND high_id = %s FOR UPDATE",
        (low, high),
    ).fetchone()
    assert row is not None
    conversation_id: UUID = row["id"]
    conn.execute(
        "INSERT INTO conversation_members (conversation_id, user_id, other_id)"
        " VALUES (%s, %s, %s), (%s, %s, %s) ON CONFLICT DO NOTHING",
        (conversation_id, user_id, other, conversation_id, other, user_id),
    )
    return conversation_id


def wrote(
    conn: Connection[DictRow],
    conversation_id: UUID,
    user_id: int,
    other: int,
    state: State,
    now: datetime,
) -> None:
    """After a message of `user_id` is in: writing accepts, a reply to a
    request or the first message; and in an `open` conversation who follows
    the writer has it in «Messages» from now on."""
    conn.execute(
        "UPDATE conversation_members SET read_at = %s,"
        " accepted_at = COALESCE(accepted_at, %s)"
        " WHERE conversation_id = %s AND user_id = %s",
        (now, now, conversation_id, user_id),
    )
    if state == "open":
        conn.execute(
            "UPDATE conversation_members SET accepted_at = %s"
            " WHERE conversation_id = %s AND user_id = %s AND accepted_at IS NULL",
            (now, conversation_id, other),
        )


def _forget_unseen(conn: Connection[DictRow], conversation_id: UUID) -> None:
    """Deletes the messages neither member sees any more: both cleared
    them."""
    conn.execute(
        "DELETE FROM messages m USING (SELECT min(cleared_at) AS until,"
        " count(cleared_at) AS cleared FROM conversation_members"
        " WHERE conversation_id = %s) both_members"
        " WHERE m.conversation_id = %s AND both_members.cleared = 2"
        " AND m.created_at <= both_members.until",
        (conversation_id, conversation_id),
    )


@dataclass(frozen=True)
class Sent:
    """A message kept, and whether it landed as a request."""

    message: MessageBody
    recipient_id: int
    request: bool
    attachment: AttachmentKind | None = None
    text: str = ""
    """As written, for the push: without what an app of before reads."""


@dataclass
class Messages:
    """The conversations and their messages, in the database of the
    accounts."""

    database: Database
    now: Callable[[], datetime]
    # The photos and videos (message_media.py, TASK-333): None on a server
    # without their folder, where only drawings are attached.
    media: MessageMedia | None = None
    # The app of the request says follows.READS_PHOTO_URLS: the pictures go
    # as addresses only, and no JPEG is read (ADR-0440).
    photo_urls: bool = False

    def conversations(
        self,
        user_id: int,
        box: Box = "inbox",
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
        with_attachments: bool = True,
        reads: Reads = EVERYTHING,
        with_posts: bool = True,
        with_lives: bool = True,
        with_outings: bool = True,
    ) -> ConversationsBody:
        """A page of the box's conversations, the latest message first."""
        where = _box(box)
        values: list[Any] = [user_id]
        paged = where
        if cursor is not None:
            paged += " AND (last.created_at, cm.conversation_id) < (%s, %s)"
            values += _after_cursor(cursor)
        now = self.now()
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT cm.conversation_id, {person_columns(self.photo_urls)},"
                f" {LAST_COLUMNS}"
                f" FROM {paged}"
                " ORDER BY last.created_at DESC, cm.conversation_id DESC LIMIT %s",
                (*values, limit + 1),
            ).fetchall()
            count = conn.execute(
                f"SELECT count(*) AS n FROM {where}", (user_id,)
            ).fetchone()
            page, more = rows[:limit], len(rows) > limit
            # Asked apart, for this page only: the query above reads every
            # conversation of the box to sort them (measured in TASK-353).
            news = {
                row["conversation_id"]: row["unread_count"]
                for row in conn.execute(
                    f"SELECT cm.conversation_id, {UNREAD_COUNT} AS unread_count"
                    " FROM conversation_members cm"
                    " WHERE cm.user_id = %s AND cm.conversation_id = ANY(%s)",
                    (user_id, [row["conversation_id"] for row in page]),
                ).fetchall()
            }
            posts = (
                _post_cards(conn, user_id, page, reads, self.photo_urls)
                if with_posts
                else None
            )
            lives = _live_cards(conn, user_id, page, now) if with_lives else None
            outings = (
                _outing_cards(conn, user_id, page, reads) if with_outings else None
            )
        assert count is not None
        return ConversationsBody(
            conversations=[
                ConversationBody(
                    person=_person(row),
                    last=_message(
                        row,
                        user_id,
                        now,
                        with_attachments,
                        reads,
                        posts,
                        lives,
                        outings,
                    ),
                    unread=news[row["conversation_id"]] > 0,
                    unread_count=news[row["conversation_id"]],
                )
                for row in page
            ],
            next=(
                _cursor(page[-1]["created_at"], page[-1]["conversation_id"])
                if more
                else None
            ),
            total=count["n"],
        )

    def unread(self, user_id: int) -> UnreadBody:
        """How many conversations have news, how many requests wait, and how
        many chats of one's groups have news."""
        # Here, not at the top: group_chat.py reads this module.
        from shaperoute_api.group_chat import unread_chats

        with self.database.connect() as conn:
            row = conn.execute(
                f"SELECT count(*) FILTER (WHERE cm.accepted_at IS NOT NULL"
                f" AND {UNREAD}) AS unread,"
                " count(*) FILTER (WHERE cm.accepted_at IS NULL) AS requests"
                " FROM conversation_members cm"
                " WHERE cm.user_id = %s"
                f" AND NOT {apart_sql('cm.user_id', 'cm.other_id')}"
                " AND EXISTS (SELECT 1 FROM messages m"
                f" WHERE m.conversation_id = cm.conversation_id AND {SEEN})",
                (user_id,),
            ).fetchone()
            groups = unread_chats(conn, user_id)
        assert row is not None
        return UnreadBody(unread=row["unread"], requests=row["requests"], groups=groups)

    def allowed(
        self, state: State, with_posts: bool = True
    ) -> AttachmentsAllowedBody | None:
        """What may be attached now: nothing outside an `open`
        conversation; a drawing always; a photo and a video with the
        folder, a video while the server has room for it; a post for an app
        that reads one."""
        if state != "open":
            return None
        kinds: list[AttachmentKind] = (
            [] if self.media is None else self.media.kinds()
        ) + ["drawing"]
        if with_posts:
            kinds.append("post")
        return AttachmentsAllowedBody(
            kinds=kinds,
            video_max_s=VIDEO_MAX_S,
            video_max_bytes=VIDEO_MAX_BYTES,
            photo_max_bytes=PHOTO_MAX_BYTES,
        )

    def page(
        self,
        user_id: int,
        public_id: str,
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
        with_attachments: bool = True,
        reads: Reads = EVERYTHING,
        with_posts: bool = True,
        with_lives: bool = True,
        with_outings: bool = True,
    ) -> MessagesBody:
        """A page of the messages with `public_id`, the latest first; none
        before the first one is written."""
        now = self.now()
        with self.database.connect() as conn:
            other = _other(conn, user_id, public_id)
            person = _person_of(conn, other, self.photo_urls)
            state = _state(conn, user_id, other)
            mine = _member(conn, user_id, other)
            if mine is None:
                return MessagesBody(
                    person=person,
                    state=state,
                    messages=[],
                    next=None,
                    attachments=self.allowed(state, with_posts),
                    latest=NOTHING_YET,
                )
            where = f"m.conversation_id = %s AND {SEEN}"
            values: list[Any] = [user_id, mine["conversation_id"]]
            if cursor is not None:
                where += " AND (m.created_at, m.id) < (%s, %s)"
                values += _after_cursor(cursor)
            rows = conn.execute(
                f"SELECT {MESSAGE_COLUMNS} FROM messages m {WITH_MEDIA}"
                " JOIN conversation_members cm"
                " ON cm.conversation_id = m.conversation_id AND cm.user_id = %s"
                f" WHERE {where} ORDER BY m.created_at DESC, m.id DESC LIMIT %s",
                (*values, limit + 1),
            ).fetchall()
            page, more = rows[:limit], len(rows) > limit
            posts = (
                _post_cards(conn, user_id, page, reads, self.photo_urls)
                if with_posts
                else None
            )
            lives = _live_cards(conn, user_id, page, now) if with_lives else None
            outings = (
                _outing_cards(conn, user_id, page, reads) if with_outings else None
            )
        return MessagesBody(
            person=person,
            state=state,
            messages=[
                _message(
                    row, user_id, now, with_attachments, reads, posts, lives, outings
                )
                for row in page
            ],
            next=_cursor(page[-1]["created_at"], page[-1]["id"]) if more else None,
            attachments=self.allowed(state, with_posts),
            # Of the first page only: a page of older ones has no news.
            latest=(
                None
                if cursor is not None
                else (
                    _cursor(page[0]["created_at"], page[0]["id"])
                    if page
                    else NOTHING_YET
                )
            ),
        )

    def news(
        self,
        user_id: int,
        public_id: str,
        after: str,
        limit: int = PAGE_SIZE,
        with_attachments: bool = True,
        reads: Reads = EVERYTHING,
        with_posts: bool = True,
        with_lives: bool = True,
        with_outings: bool = True,
    ) -> MessageNewsBody:
        """The messages with `public_id` after the place `after`, the latest
        first, as the page would show them; and the state, which is the
        page's. Two queries when nothing came and the conversation is open
        both ways. 404 and 422 as the page."""
        try:
            wanted = UUID(public_id)
        except ValueError:
            raise AccountError(404, "http_error", NO_PROFILE) from None
        now = self.now()
        with self.database.connect() as conn:
            who = conn.execute(NEWS_OF, (user_id, user_id, user_id, wanted)).fetchone()
            if who is None:
                raise AccountError(404, "http_error", NO_PROFILE)
            if who["id"] == user_id:
                raise AccountError(422, "invalid_request", NOT_YOURSELF)
            if who["apart"]:
                raise AccountError(404, "http_error", NO_PROFILE)
            state: State = "open" if who["open"] else _state(conn, user_id, who["id"])
            rows: list[DictRow] = []
            if who["conversation_id"] is not None:
                rows = conn.execute(
                    f"SELECT {MESSAGE_COLUMNS} FROM messages m {WITH_MEDIA}"
                    " JOIN conversation_members cm"
                    " ON cm.conversation_id = m.conversation_id AND cm.user_id = %s"
                    f" WHERE m.conversation_id = %s AND {SEEN}"
                    " AND (m.created_at, m.id) > (%s, %s)"
                    " ORDER BY m.created_at DESC, m.id DESC LIMIT %s",
                    (user_id, who["conversation_id"], *_after_cursor(after), limit + 1),
                ).fetchall()
            page, more = rows[:limit], len(rows) > limit
            posts = (
                _post_cards(conn, user_id, page, reads, self.photo_urls)
                if with_posts
                else None
            )
            lives = _live_cards(conn, user_id, page, now) if with_lives else None
            outings = (
                _outing_cards(conn, user_id, page, reads) if with_outings else None
            )
        return MessageNewsBody(
            state=state,
            messages=[
                _message(
                    row, user_id, now, with_attachments, reads, posts, lives, outings
                )
                for row in page
            ],
            more=more,
            latest=_cursor(page[0]["created_at"], page[0]["id"]) if page else after,
        )

    def send(
        self,
        user: UserBody,
        public_id: str,
        text: str,
        attachment: MessageAttachmentRequestBody | None = None,
        with_attachments: bool = True,
        with_posts: bool = True,
        with_lives: bool = True,
    ) -> Sent:
        """`text` from `user` to `public_id`: the comment of State says when.
        409 while a request waits, or for an attachment outside an `open`
        conversation; 404 for a photo or video not uploaded by `user`, or
        sent already, and for a post `user` does not see; 422 for a text
        refused, a request's negative one, or a post only `user` sees."""
        kept = checked_text(text, attached=attachment is not None)
        now = self.now()
        try:
            with self.database.connect() as conn:
                other = _other(conn, user.id, public_id)
                conversation_id = opened(conn, user.id, other, now)
                state = _state(conn, user.id, other)
                if state == "waiting":
                    raise AccountError(409, "http_error", WAITING)
                if attachment is not None and state != "open":
                    raise AccountError(409, "http_error", ATTACHMENT_IN_REQUEST)
                if state == "first":
                    reason = check_comment(kept)
                    if reason is not None:
                        raise MessageRejected(reason)
                kind: AttachmentKind | None = None
                drawing = None if attachment is None else attachment.drawing
                post_id = None if attachment is None else attachment.post_id
                live_share_id = None if attachment is None else attachment.live_share_id
                if attachment is not None and attachment.media_id is not None:
                    upload = conn.execute(
                        "SELECT kind FROM message_media WHERE id = %s"
                        " AND owner_id = %s AND message_id IS NULL AND stored"
                        " FOR UPDATE",
                        (attachment.media_id, user.id),
                    ).fetchone()
                    if upload is None:
                        raise AccountError(404, "http_error", NO_UPLOAD)
                    kind = upload["kind"]
                elif drawing is not None:
                    kind = "drawing"
                elif post_id is not None:
                    _sendable_post(conn, user.id, post_id)
                    kind = "post"
                elif live_share_id is not None:
                    _sendable_live(conn, user.id, live_share_id, other, now)
                    kind = "live"
                inserted = conn.execute(
                    "INSERT INTO messages (conversation_id, sender_id, text,"
                    " created_at, attachment, drawing, drawing_card, post_id,"
                    " live_share_id)"
                    " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id",
                    (
                        conversation_id,
                        user.id,
                        kept,
                        now,
                        kind,
                        (
                            None
                            if drawing is None
                            else Jsonb(drawing.model_dump(mode="json"))
                        ),
                        (
                            None
                            if drawing is None
                            else Jsonb(drawing_card(drawing).model_dump(mode="json"))
                        ),
                        post_id,
                        live_share_id,
                    ),
                ).fetchone()
                assert inserted is not None
                if attachment is not None and attachment.media_id is not None:
                    conn.execute(
                        "UPDATE message_media SET message_id = %s WHERE id = %s",
                        (inserted["id"], attachment.media_id),
                    )
                kept_row = conn.execute(
                    f"SELECT {MESSAGE_COLUMNS} FROM messages m {WITH_MEDIA}"
                    " WHERE m.id = %s",
                    (inserted["id"],),
                ).fetchone()
                assert kept_row is not None
                posts = (
                    _post_cards(conn, user.id, [kept_row], EVERYTHING, self.photo_urls)
                    if with_posts
                    else None
                )
                lives = (
                    _live_cards(conn, user.id, [kept_row], now) if with_lives else None
                )
                wrote(conn, conversation_id, user.id, other, state, now)
        except pg_errors.ForeignKeyViolation:
            # The account was deleted while it was writing.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN) from None
        return Sent(
            _message(
                kept_row, user.id, now, with_attachments, posts=posts, lives=lives
            ),
            other,
            state == "first",
            kind,
            kept,
        )

    def drawing(
        self, user_id: int, message_id: str, reads: Reads = EVERYTHING
    ) -> FavoriteRequestBody | None:
        """The drawing of a message whole, for a member who sees the
        message and reads its activity; None otherwise, as for an id that is
        not there."""
        wanted = _uuid(message_id)
        if wanted is None:
            return None
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT m.drawing FROM messages m JOIN conversation_members cm"
                " ON cm.conversation_id = m.conversation_id AND cm.user_id = %s"
                f" WHERE m.id = %s AND m.drawing IS NOT NULL AND {SEEN}"
                f" AND {reads.sql(DRAWN_ACTIVITY)}"
                f" AND NOT {apart_sql('cm.user_id', 'cm.other_id')}",
                (user_id, wanted),
            ).fetchone()
        return (
            None if row is None else FavoriteRequestBody.model_validate(row["drawing"])
        )

    def accept(self, user_id: int, public_id: str) -> bool:
        """The other's request accepted: the two write freely. False when
        there is no conversation to accept."""
        with self.database.connect() as conn:
            other = _other(conn, user_id, public_id)
            row = conn.execute(
                "UPDATE conversation_members"
                " SET accepted_at = COALESCE(accepted_at, %s)"
                " WHERE user_id = %s AND other_id = %s RETURNING 1",
                (self.now(), user_id, other),
            ).fetchone()
        return row is not None

    def read(self, user_id: int, public_id: str) -> None:
        """The conversation read up to now; nothing without one."""
        with self.database.connect() as conn:
            other = _other(conn, user_id, public_id)
            conn.execute(
                "UPDATE conversation_members SET read_at = %s"
                " WHERE user_id = %s AND other_id = %s",
                (self.now(), user_id, other),
            )

    def clear(self, user_id: int, public_id: str) -> None:
        """The conversation out of `user_id`'s view, up to now: a request
        deleted, or a conversation. Whether the other may write freely does
        not change; the messages neither sees any more are deleted."""
        with self.database.connect() as conn:
            other = _account(conn, public_id)
            row = conn.execute(
                "UPDATE conversation_members SET cleared_at = %s, read_at = %s"
                " WHERE user_id = %s AND other_id = %s RETURNING conversation_id",
                (self.now(), self.now(), user_id, other),
            ).fetchone()
            if row is not None:
                _forget_unseen(conn, row["conversation_id"])

    def delete(
        self, user_id: int, message_id: str
    ) -> Literal["deleted", "not_yours"] | None:
        """Deletes the message when `user_id` wrote it; "not_yours" when it
        only sees it; None when it does not, as for an id that is not
        there."""
        wanted = _uuid(message_id)
        if wanted is None:
            return None
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT m.sender_id, cm.user_id AS reader FROM messages m"
                " JOIN conversation_members cm"
                " ON cm.conversation_id = m.conversation_id AND cm.user_id = %s"
                f" WHERE m.id = %s AND {SEEN}"
                f" AND NOT {apart_sql('cm.user_id', 'cm.other_id')}",
                (user_id, wanted),
            ).fetchone()
            if row is None:
                return None
            if row["sender_id"] != user_id:
                return "not_yours"
            conn.execute("DELETE FROM messages WHERE id = %s", (wanted,))
        return "deleted"

    def on_block(self, conn: Connection[DictRow], blocker: int, blocked: int) -> None:
        """A block deletes the conversation of the two, as it ends their
        follows (moderation.py): unblocking brings nothing back."""
        low, high = _pair(blocker, blocked)
        conn.execute(
            "DELETE FROM conversations WHERE low_id = %s AND high_id = %s",
            (low, high),
        )


def messages_of(
    accounts: Annotated[Accounts, Depends(accounts_of)], request: Request
) -> Messages:
    """In the database of the accounts, on the same clock, with the photos
    and videos when the server has their folder."""
    media: MessageMedia | None = getattr(request.app.state, "message_media", None)
    return Messages(accounts.database, accounts.now, media, reads_photo_urls(request))


Them = Annotated[Messages, Depends(messages_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}
# ?with=attachments: an app that shows them (TASK-333); without, the text
# of a message says «[Photo]» and the like before it.
With = Annotated[str | None, Query(alias="with", pattern=f"^{WITH_ATTACHMENTS}$")]
# An app that shows a post attached (TASK-455): READS_POST in X-MuW-Reads.
WithPosts = Annotated[bool, Depends(reads_posts)]
# An app that shows a live share attached (TASK-468): READS_LIVE.
WithLives = Annotated[bool, Depends(reads_lives)]
# An app that shows an outing attached (TASK-592 part E4): READS_OUTING.
WithOutings = Annotated[bool, Depends(reads_outings)]


def message_routes() -> APIRouter:
    router = APIRouter(tags=["messages"], responses=ACCOUNT_ERRORS)
    # Per account, as the comments: one person, one limit.
    written = RateLimiter(MAX_MESSAGES_PER_MINUTE)

    @router.get("/me/conversations")
    def conversations(
        messages: Them,
        user: Me,
        reads: Shown,
        with_posts: WithPosts,
        with_lives: WithLives,
        with_outings: WithOutings,
        box: Box = "inbox",
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
        with_: With = None,
    ) -> ConversationsBody:
        return messages.conversations(
            user.id,
            box,
            limit,
            cursor,
            with_ is not None,
            reads,
            with_posts,
            with_lives,
            with_outings,
        )

    @router.get("/me/conversations/unread")
    def unread(messages: Them, user: Me) -> UnreadBody:
        return messages.unread(user.id)

    @router.get("/conversations/{public_id}/messages", responses=NOT_FOUND)
    def conversation(
        public_id: str,
        messages: Them,
        user: Me,
        reads: Shown,
        with_posts: WithPosts,
        with_lives: WithLives,
        with_outings: WithOutings,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
        after: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
        with_: With = None,
    ) -> MessagesBody | MessageNewsBody:
        # ?after=: only what came after a place (TASK-498). An API before
        # ignores it and answers the page, which the app reads as well.
        if after is not None:
            if cursor is not None:
                raise AccountError(422, "invalid_request", AFTER_OR_CURSOR)
            return messages.news(
                user.id,
                public_id,
                after,
                limit,
                with_ is not None,
                reads,
                with_posts,
                with_lives,
                with_outings,
            )
        return messages.page(
            user.id,
            public_id,
            limit,
            cursor,
            with_ is not None,
            reads,
            with_posts,
            with_lives,
            with_outings,
        )

    @router.post(
        "/conversations/{public_id}/messages",
        status_code=201,
        responses={404: {"model": ErrorBody}, 409: {"model": ErrorBody}},
    )
    def send(
        public_id: str,
        body: MessageRequestBody,
        messages: Them,
        user: Me,
        request: Request,
        with_posts: WithPosts,
        with_lives: WithLives,
        with_: With = None,
    ) -> MessageBody:
        wait = written.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_MESSAGES, math.ceil(wait)
            )
        sent = messages.send(
            user,
            public_id,
            body.text,
            body.attachment,
            with_ is not None,
            with_posts,
            with_lives,
        )
        pushed_message(request, user, sent)
        return sent.message

    @router.put(
        "/conversations/{public_id}/accept", status_code=204, responses=NOT_FOUND
    )
    def accept(public_id: str, messages: Them, user: Me) -> Response:
        if not messages.accept(user.id, public_id):
            raise HTTPException(404, NO_CONVERSATION)
        return Response(status_code=204)

    @router.put("/conversations/{public_id}/read", status_code=204, responses=NOT_FOUND)
    def read(public_id: str, messages: Them, user: Me) -> Response:
        messages.read(user.id, public_id)
        return Response(status_code=204)

    @router.delete("/conversations/{public_id}", status_code=204, responses=NOT_FOUND)
    def clear(public_id: str, messages: Them, user: Me) -> Response:
        messages.clear(user.id, public_id)
        return Response(status_code=204)

    @router.get("/messages/{message_id}/drawing", responses=NOT_FOUND)
    def message_drawing(
        message_id: str, messages: Them, user: Me, reads: Shown
    ) -> FavoriteRequestBody:
        drawing = messages.drawing(user.id, message_id, reads)
        if drawing is None:
            raise HTTPException(404, NO_DRAWING)
        return drawing

    @router.delete(
        "/messages/{message_id}",
        status_code=204,
        responses={403: {"model": ErrorBody}, 404: {"model": ErrorBody}},
    )
    def delete_message(message_id: str, messages: Them, user: Me) -> Response:
        deleted = messages.delete(user.id, message_id)
        if deleted is None:
            raise HTTPException(404, NO_MESSAGE)
        if deleted == "not_yours":
            raise HTTPException(403, NOT_YOUR_MESSAGE)
        return Response(status_code=204)

    return router


def install_messages(app: FastAPI) -> None:
    """The private messages; after install_accounts, which sets the database
    and the errors, and install_moderation, whose blocks delete a
    conversation."""
    accounts: Accounts | None = app.state.accounts
    if accounts is not None:
        on_block: list[Any] | None = getattr(app.state, "on_block", None)
        if on_block is not None:
            on_block.append(Messages(accounts.database, accounts.now).on_block)
    app.add_exception_handler(MessageRejected, rejected_answer)
    app.include_router(message_routes())


# --- Push notifications (TASK-262, ADR-0226) ---


def pushed_message(request: Request, user: UserBody, sent: Sent) -> None:
    """After a message is kept: the other is told (push.py). Each message
    with its beginning and what it carries; a request without its text,
    once a day."""
    if sent.request:
        notify(request, PushEvent("message_request", user.id, sent.recipient_id))
    else:
        notify(
            request,
            PushEvent(
                "message",
                user.id,
                sent.recipient_id,
                text=sent.text,
                key=str(sent.message.id),
                attachment=sent.attachment,
            ),
        )
