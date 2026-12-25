"""Each report reaches whoever runs MuW by email, with a link that hides
what was reported (TASK-291, ADR-0251, docs/API.md, «Report emails»).

A new report (moderation.py: not the same member changing its reason) is
sent, outside its request, to SHAPEROUTE_REPORTS_TO: what was reported, the
reason, who reported it, who wrote it, its text, how many reports it has
and whether it is hidden already, and a link «Hide».

The link is signed with SHAPEROUTE_EMAIL_SECRET and says one action (hide
or show), one thing (a drawing, a comment, a member, a private message, an
item tagged on a photo, an item of gear, the video of a live share),
its id, when it expires (LINK_DAYS) and a random nonce. Opening it (GET)
only shows what it will do and a button: a mail reader that opens links
changes nothing.
The button (POST) does it, once: the nonce goes in report_links_used.
After «Hide» the page has «Undo», a new link of the same kind.

Hidden is from the others only: the author still sees it. A hidden
drawing is out of drawings.drawing_seen_sql and shown_sql, a hidden
comment out of comments.NOT_APART, a hidden group run out of
group_runs.seen_sql (TASK-309), a hidden message out of messages.SEEN, a
hidden item of a photo out of outfit_tags.tags_on_photos (TASK-394: only
that item, never its post), a hidden item of gear out of gear._seen_sql
(TASK-486), a hidden group out of groups.seen_sql for all but its members
(TASK-495), a hidden message of a group's chat out of group_chat.SEEN
(TASK-495 part E, with its photo), and a hidden member is kept apart
from everyone as across a block (follows.apart_sql), and the hidden video
of a live share (TASK-667) is out of live_videos.video_seen: only the video,
never its share. Nothing is deleted.
Of a private message (TASK-319) the email holds that message only, never
the rest of its conversation. A message with a photo, a video or a drawing (TASK-333)
says so, and the page of the link shows it: the file comes from the same
address, `?t=…&part=media`, so whoever runs MuW needs no account; «Hide»
hides the attachment with its message. Of an invitation (TASK-592 part E4)
the email holds the outing's own words, and «Hide» hides the outing with its
message: hidden alone, the message would leave it in the Feed of who was
invited.
Of a member's recipe posted (TASK-564, recipe_posts.py), which has no title
and no description, the email holds what its author wrote: the name, the
ingredients and the steps (recipe_lines).

Off unless the environment has RESEND_API_KEY, SHAPEROUTE_EMAIL_SECRET,
SHAPEROUTE_DOMAIN and SHAPEROUTE_REPORTS_TO (docs/DEPLOY.md, «Email delle
segnalazioni»): then reports are kept as before, and nothing is sent.
Neither the address, the key nor a token is ever in a log.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import math
import os
from collections.abc import Callable, Mapping
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from html import escape
from typing import TYPE_CHECKING, Annotated, Any, Literal, get_args
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from fastapi import APIRouter, FastAPI, Query, Request
from fastapi.responses import FileResponse, HTMLResponse, Response
from psycopg import Connection
from psycopg.rows import DictRow

from shaperoute_api.db import Database
from shaperoute_api.live_video_link import PLATFORM_NAME, LiveVideo, live_video_url
from shaperoute_api.send_email import Mailer, send_email

if TYPE_CHECKING:
    from shaperoute_api.message_media import MessageMedia

log = logging.getLogger(__name__)

KEY_VARIABLE = "RESEND_API_KEY"
SECRET_VARIABLE = "SHAPEROUTE_EMAIL_SECRET"
DOMAIN_VARIABLE = "SHAPEROUTE_DOMAIN"
SENDER_VARIABLE = "SHAPEROUTE_EMAIL_FROM"
TO_VARIABLE = "SHAPEROUTE_REPORTS_TO"
SENDER = "MuW <hello@getmuw.app>"
MIN_SECRET_LENGTH = 32

LINK_PATH = "/report-link"
LINK_DAYS = 7
# The HMAC in a link, in hexadecimal digits: 128 bits.
TAG_HEX = 32
MAX_TOKEN_LENGTH = 160
# A page that holds a token: kept by no cache, sent to no other site.
PAGE_HEADERS = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}

Action = Literal["hide", "show"]
Kind = Literal[
    "drawing",
    "comment",
    "user",
    "group_run",
    "message",
    "outfit_tag",
    "gear",
    "group",
    "group_message",
    "live_video",
]
ACTIONS: tuple[Action, ...] = get_args(Action)
KINDS: tuple[Kind, ...] = get_args(Kind)
# What a report's kind is called in the email and on the pages.
NOUN: dict[Kind, str] = {
    "drawing": "drawing",
    "comment": "comment",
    "user": "profile",
    "group_run": "group run",
    "message": "message",
    "outfit_tag": "tagged item",
    "gear": "gear item",
    "group": "group",
    "group_message": "group chat message",
    "live_video": "live video",
}

# The row of each kind, by the id a report keeps (a member: its public_id).
TABLE_OF: dict[Kind, tuple[str, str]] = {
    "drawing": ("drawings", "id"),
    "comment": ("comments", "id"),
    "user": ("users", "public_id"),
    "group_run": ("group_runs", "id"),
    "message": ("messages", "id"),
    "outfit_tag": ("drawing_outfit_tags", "id"),
    "gear": ("gear", "id"),
    "group": ("groups", "id"),
    "group_message": ("group_messages", "id"),
    # By its share: one video for a share.
    "live_video": ("live_share_videos", "share_id"),
}


class ReportConfigError(ValueError):
    """A variable of the report emails is set but cannot be used."""


# --- The signed links ---


@dataclass(frozen=True)
class Link:
    """What a link does: one action on one thing, until `expires`."""

    action: Action
    kind: Kind
    target: UUID
    expires: datetime
    nonce: UUID


@dataclass(frozen=True)
class Links:
    """Made and checked with the same secret."""

    secret: bytes = field(repr=False)
    # "https://api.getmuw.app": where the API answers from outside.
    base_url: str

    def _tag(self, payload: str) -> str:
        message = b"report-link:" + payload.encode()
        return hmac.new(self.secret, message, hashlib.sha256).hexdigest()[:TAG_HEX]

    def new(self, action: Action, kind: Kind, target: UUID, now: datetime) -> Link:
        expires = now + timedelta(days=LINK_DAYS)
        return Link(action, kind, target, expires.replace(microsecond=0), uuid4())

    def token(self, link: Link) -> str:
        payload = ".".join(
            (
                link.action,
                link.kind,
                link.target.hex,
                str(int(link.expires.timestamp())),
                link.nonce.hex,
            )
        )
        return f"{payload}.{self._tag(payload)}"

    def url(self, link: Link) -> str:
        return f"{self.base_url}{LINK_PATH}?t={self.token(link)}"

    def read(self, token: str) -> Link | None:
        """The link of a token, expired or not; None when not one of ours."""
        if len(token) > MAX_TOKEN_LENGTH:
            return None
        parts = token.split(".")
        if len(parts) != 6:
            return None
        action, kind, target, expires, nonce, tag = parts
        payload = token[: -len(tag) - 1]
        expected = self._tag(payload).encode()
        if len(tag) != TAG_HEX or not hmac.compare_digest(tag.encode(), expected):
            return None
        if action not in ACTIONS or kind not in KINDS or not expires.isdigit():
            return None
        try:
            return Link(
                action,  # type: ignore[arg-type]  (checked just above)
                kind,  # type: ignore[arg-type]
                UUID(hex=target),
                datetime.fromtimestamp(int(expires), UTC),
                UUID(hex=nonce),
            )
        except (ValueError, OverflowError, OSError):
            return None


# --- What the environment says ---


@dataclass(frozen=True)
class ReportSetup:
    """What the emails need: Resend, the address, the links."""

    mailer: Mailer
    to: str = field(repr=False)
    links: Links

    @classmethod
    def from_env(cls, environ: Mapping[str, str] = os.environ) -> ReportSetup | None:
        """None, emails off, when one of the four is missing."""
        key = environ.get(KEY_VARIABLE, "").strip()
        secret = environ.get(SECRET_VARIABLE, "").strip()
        domain = environ.get(DOMAIN_VARIABLE, "").strip()
        to = environ.get(TO_VARIABLE, "").strip()
        if not (key and secret and domain and to):
            return None
        if len(secret) < MIN_SECRET_LENGTH:
            raise ReportConfigError(
                f"{SECRET_VARIABLE} is at least {MIN_SECRET_LENGTH} characters:"
                " make one with `openssl rand -hex 32` (docs/DEPLOY.md)"
            )
        if "@" not in to:
            raise ReportConfigError(f"{TO_VARIABLE} is one email address")
        sender = environ.get(SENDER_VARIABLE, "").strip() or SENDER
        base = domain if domain.startswith("https://") else f"https://{domain}"
        return cls(Mailer(key, sender), to, Links(secret.encode(), base.rstrip("/")))


# --- The report, as the email tells it ---


@dataclass(frozen=True)
class Reported:
    """One report and the thing it is about, read from the database."""

    kind: Kind
    target: UUID
    reason: str
    reporter: str
    author: str
    author_id: UUID
    # Title and description, a recipe's words, the comment's text, the name
    # and the bio, or a group run's title, «Where exactly», notes and day.
    lines: tuple[str, ...]
    reports: int
    hidden: bool


def _drawing(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT d.title, d.description, d.recipe, d.hidden_at, u.username,"
        " u.public_id FROM drawings d JOIN users u ON u.id = d.user_id"
        " WHERE d.id = %s",
        (target,),
    ).fetchone()


def recipe_lines(recipe: Mapping[str, Any]) -> tuple[str, ...]:
    """A member's recipe posted (TASK-564), for the email: every word its
    author wrote, so its name, the ingredients typed by hand and the steps.
    A food of the app's table is its key and its grams: nobody typed it.
    No title and no description: a recipe has neither."""
    ingredients = tuple(
        str(item["text"]) if "text" in item else f"{item['grams']} g of {item['key']}"
        for item in recipe.get("ingredients") or ()
    )
    return (
        f"Recipe: {recipe.get('name') or '(none)'}",
        f"Group: {recipe.get('group')}, servings: {recipe.get('servings')},"
        f" language: {recipe.get('language')}",
        *(f"Ingredient {n}: {line}" for n, line in enumerate(ingredients, 1)),
        *(f"Step {n}: {step}" for n, step in enumerate(recipe.get("steps") or (), 1)),
        "Its photos are not in this email: they are on the post.",
    )


def _comment(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT c.text, c.drawing_id, c.hidden_at, u.username, u.public_id"
        " FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = %s",
        (target,),
    ).fetchone()


def _message(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT m.text, m.hidden_at, m.attachment, m.drawing_card, m.post_id,"
        " m.live_share_id, m.group_run_id, g.title AS outing_title,"
        " g.destination AS outing_destination, g.meeting_note AS outing_note,"
        " g.description AS outing_description,"
        " mm.duration_ms, mm.stored, u.username, u.public_id FROM messages m"
        " JOIN users u ON u.id = m.sender_id"
        " LEFT JOIN group_runs g ON g.id = m.group_run_id"
        " LEFT JOIN message_media mm ON mm.message_id = m.id WHERE m.id = %s",
        (target,),
    ).fetchone()


def _group_message(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    """A message of a group's chat (TASK-495 part E), with its group's
    name; a photo is its only attachment."""
    return conn.execute(
        "SELECT m.text, m.hidden_at, m.attachment, NULL AS drawing_card,"
        " NULL AS post_id, NULL AS duration_ms, mm.stored, u.username,"
        " u.public_id, g.name AS group_name FROM group_messages m"
        " JOIN users u ON u.id = m.sender_id JOIN groups g ON g.id = m.group_id"
        " LEFT JOIN message_media mm ON mm.group_message_id = m.id WHERE m.id = %s",
        (target,),
    ).fetchone()


def _outfit_tag(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT t.item, t.brand, t.product_name, t.url, t.drawing_id, t.n,"
        " t.hidden_at, u.username, u.public_id FROM drawing_outfit_tags t"
        " JOIN drawings d ON d.id = t.drawing_id"
        " JOIN users u ON u.id = d.user_id WHERE t.id = %s",
        (target,),
    ).fetchone()


def _gear(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT g.kind, g.brand, g.model, g.name, g.note, g.hidden_at,"
        " p.gear_id IS NOT NULL AS has_photo, u.username, u.public_id"
        " FROM gear g JOIN users u ON u.id = g.user_id"
        " LEFT JOIN gear_photos p ON p.gear_id = g.id WHERE g.id = %s",
        (target,),
    ).fetchone()


def gear_lines(row: DictRow) -> tuple[str, ...]:
    """An item of gear (TASK-486), for the email: its words, and whether it
    has a photo, which hiding hides with it."""
    return (
        f"Kind: {row['kind']}",
        f"Brand: {row['brand']}",
        f"Model: {row['model'] or '(none)'}",
        f"Name: {row['name'] or '(none)'}",
        f"Note: {row['note'] or '(none)'}",
        f"Photo: {'yes' if row['has_photo'] else 'no'}",
        "Hiding hides the whole item, photo included, from everyone but its" " owner.",
    )


def outfit_tag_lines(row: DictRow) -> tuple[str, ...]:
    """An item tagged on a photo (TASK-394), for the email: the whole link
    and its domain, which can go on the list of the blocked ones."""
    url = row["url"]
    host = urlsplit(url).hostname if url else None
    return (
        f"Item: {row['item']}",
        f"Brand: {row['brand']}",
        f"Model: {row['product_name'] or '(none)'}",
        f"Link: {url or '(none)'}",
        f"Domain: {host or '(none)'}",
        f"On photo {row['n']} of the drawing {row['drawing_id']}",
        "Hiding hides this item only. To stop a domain for every item, add it"
        " to outfit_blocked_domains (docs/API.md, «Outfit tags»).",
    )


def _drawing_name(card: dict[str, object]) -> str:
    named = card.get("title") or card.get("word") or card.get("shape")
    return str(named) if named else "no name"


def attachment_lines(row: DictRow) -> tuple[str, ...]:
    """What a message carries (TASK-333), for the email: the page of the
    link shows it."""
    kind = row["attachment"]
    if kind == "photo":
        return ("With a photo: the link below shows it before hiding.",)
    if kind == "video":
        seconds = round((row["duration_ms"] or 0) / 1000)
        if not row["stored"]:
            return (f"With a video of {seconds} s, expired: no longer kept.",)
        return (f"With a video of {seconds} s: the link below shows it before hiding.",)
    if kind == "drawing":
        card = row["drawing_card"]
        km = card["distance_m"] / 1000
        return (
            f"With a drawing: {_drawing_name(card)}, {km:.1f} km;"
            " the link below shows it before hiding.",
        )
    if kind == "post":
        # A pointer to a drawing (TASK-455, ADR-0382): the message holds
        # nothing of it, and the post is reported on its own.
        post_id = row["post_id"]
        which = "deleted since" if post_id is None else f"drawing {post_id}"
        return (f"With a post attached ({which}): the message holds nothing of it.",)
    if kind == "live":
        # A pointer too (TASK-592): a live ends, and is not kept here.
        return (
            f"With a live attached ({row['live_share_id']}): the message holds"
            " nothing of it.",
        )
    if kind == "outing":
        return outing_lines(row)
    return ()


def outing_lines(row: DictRow) -> tuple[str, ...]:
    """The outing of an invitation (TASK-592 part E4): every word of it that
    who invites wrote, as for a group run reported on its own."""
    if row["outing_title"] is None:
        return (f"With an outing attached ({row['group_run_id']}), deleted since.",)
    return (
        f"With an invitation to the outing {row['group_run_id']}",
        f"Title: {row['outing_title']}",
        f"Destination: {row['outing_destination'] or '(none)'}",
        f"Where exactly: {row['outing_note'] or '(none)'}",
        f"Notes: {row['outing_description'] or '(none)'}",
        "Hiding hides the outing too, from everyone but its organiser.",
    )


def _live_video(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    """The video of a live share (TASK-667) and the share's owner, who it is
    reported of."""
    return conn.execute(
        "SELECT v.platform, v.video_id, v.hidden_at, s.activity,"
        " u.username, u.public_id FROM live_share_videos v"
        " JOIN live_shares s ON s.id = v.share_id"
        " JOIN users u ON u.id = s.user_id WHERE v.share_id = %s",
        (target,),
    ).fetchone()


def live_video_lines(row: DictRow) -> tuple[str, ...]:
    """The video of a live share, for the email: its page on its platform,
    built from the id kept (the link that was pasted is not kept)."""
    if row["video_id"] is None:
        return (
            "Video: taken off by its owner since the report.",
            f"On a live share: {row['activity']}",
        )
    video = LiveVideo(row["platform"], row["video_id"])
    return (
        f"Video: {live_video_url(video) or '(none)'}",
        f"Platform: {PLATFORM_NAME[video.platform]}",
        f"On a live share: {row['activity']}",
        "The video is on its platform, not on MuW. «Hide» takes it off the"
        " live for everyone but its owner; the live itself stays.",
    )


def _user(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT u.username, u.bio, u.hidden_at, u.public_id FROM users u"
        " WHERE u.public_id = %s",
        (target,),
    ).fetchone()


def _group_run(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    return conn.execute(
        "SELECT g.title, g.meeting_note, g.description, g.starts_at, g.hidden_at,"
        " u.username, u.public_id FROM group_runs g"
        " JOIN users u ON u.id = g.owner_id WHERE g.id = %s",
        (target,),
    ).fetchone()


def _group(conn: Connection[DictRow], target: UUID) -> DictRow | None:
    """A group (TASK-495) and its admin, who it is reported of."""
    return conn.execute(
        "SELECT g.name, g.description, g.city, g.access, g.hidden_at,"
        " g.join_question,"
        " ph.group_id IS NOT NULL AS has_photo, u.username, u.public_id"
        " FROM groups g JOIN group_members gm ON gm.group_id = g.id"
        " AND gm.role = 'admin' JOIN users u ON u.id = gm.user_id"
        " LEFT JOIN group_photos ph ON ph.group_id = g.id WHERE g.id = %s",
        (target,),
    ).fetchone()


def reported(conn: Connection[DictRow], report_id: UUID) -> Reported | None:
    """The report and its thing; None when either is gone already."""
    report = conn.execute(
        "SELECT r.kind, r.target_id, r.reason, u.username AS reporter,"
        " (SELECT count(*) FROM reports o WHERE o.kind = r.kind"
        " AND o.target_id = r.target_id) AS reports"
        " FROM reports r JOIN users u ON u.id = r.reporter_id WHERE r.id = %s",
        (report_id,),
    ).fetchone()
    if report is None:
        return None
    kind: Kind = report["kind"]
    target: UUID = report["target_id"]
    lines: tuple[str, ...]
    if kind == "drawing":
        row = _drawing(conn, target)
        if row is not None and row["recipe"] is not None:
            lines = recipe_lines(row["recipe"])
        elif row is not None:
            lines = (
                f"Title: {row['title'] or '(none)'}",
                f"Description: {row['description'] or '(none)'}",
            )
    elif kind == "comment":
        row = _comment(conn, target)
        if row is not None:
            lines = (
                f"Comment: {row['text']}",
                f"Under the drawing {row['drawing_id']}",
            )
    elif kind == "group_run":
        row = _group_run(conn, target)
        if row is not None:
            starts_at: datetime = row["starts_at"]
            lines = (
                f"Title: {row['title']}",
                f"Where exactly: {row['meeting_note'] or '(none)'}",
                f"Notes: {row['description'] or '(none)'}",
                f"Starts: {starts_at.astimezone(UTC).strftime('%Y-%m-%d %H:%M UTC')}",
            )
    elif kind == "group":
        row = _group(conn, target)
        if row is not None:
            lines = (
                f"Name: {row['name']}",
                f"Description: {row['description'] or '(none)'}",
                f"City: {row['city']}",
                f"Way in: {row['access']}",
                # The question for who asks to join (TASK-656): «Report» is
                # what catches one that asks for personal details.
                f"Join question: {row['join_question'] or '(none)'}",
                f"Photo: {'yes' if row['has_photo'] else 'none'}",
                "The admin is who it is reported of.",
            )
    elif kind == "outfit_tag":
        row = _outfit_tag(conn, target)
        if row is not None:
            lines = outfit_tag_lines(row)
    elif kind == "gear":
        row = _gear(conn, target)
        if row is not None:
            lines = gear_lines(row)
    elif kind == "message":
        row = _message(conn, target)
        if row is not None:
            lines = (
                f"Message: {row['text'] or '(no text)'}",
                *attachment_lines(row),
                "A private message to who reported it: only this one is here.",
            )
    elif kind == "group_message":
        row = _group_message(conn, target)
        if row is not None:
            lines = (
                f"Message: {row['text'] or '(no text)'}",
                *attachment_lines(row),
                f"In the chat of the group {row['group_name']}: only this message"
                " is here.",
            )
    elif kind == "live_video":
        row = _live_video(conn, target)
        if row is not None:
            lines = live_video_lines(row)
    else:
        row = _user(conn, target)
        if row is not None:
            lines = (f"Name: {row['username']}", f"Bio: {row['bio'] or '(none)'}")
    if row is None:
        return None
    return Reported(
        kind=kind,
        target=target,
        reason=report["reason"],
        reporter=report["reporter"],
        author=row["username"],
        author_id=row["public_id"],
        lines=lines,
        reports=report["reports"],
        hidden=row["hidden_at"] is not None,
    )


@dataclass(frozen=True)
class Email:
    subject: str
    text: str
    html: str


def email_of(report: Reported, hide_url: str, expires: datetime) -> Email:
    """The email to whoever runs MuW, in English."""
    noun = NOUN[report.kind]
    subject = f"MuW report: {noun}, {report.reason}"
    head = f"{report.reporter} reported a {noun} by {report.author} as {report.reason}."
    facts = (
        *report.lines,
        f"Reports on this {noun}: {report.reports}",
        f"Hidden already: {'yes' if report.hidden else 'no'}",
    )
    until = expires.strftime("%Y-%m-%d %H:%M UTC")
    how = (
        f"The link asks before it hides, works once and expires on {until}."
        " Nothing is deleted: the author still sees it, and the page after"
        " hiding can undo it."
    )
    ids = f"{noun.capitalize()} id: {report.target} · author id: {report.author_id}"
    text = "\n".join(
        (head, "", *facts, "", f"Hide it from everyone else: {hide_url}", how, "", ids)
    )
    html = (
        f"<p>{escape(head)}</p>"
        + "".join(f"<p>{escape(line)}</p>" for line in facts)
        + f'<p><a href="{escape(hide_url)}">Hide it from everyone else</a></p>'
        + f"<p>{escape(how)}</p><p><small>{escape(ids)}</small></p>"
    )
    return Email(subject, text, html)


# --- Hiding and showing ---

Outcome = Literal["done", "used", "gone"]


def apply(conn: Connection[DictRow], link: Link, now: datetime) -> Outcome:
    """The link's action, once: "used" when its nonce was, "gone" when the
    thing is no longer there. In the caller's transaction. A message with an
    invitation takes its outing along."""
    used = conn.execute(
        "INSERT INTO report_links_used (nonce, used_at) VALUES (%s, %s)"
        " ON CONFLICT (nonce) DO NOTHING RETURNING nonce",
        (link.nonce, now),
    ).fetchone()
    if used is None:
        return "used"
    table, column = TABLE_OF[link.kind]
    hidden_at = now if link.action == "hide" else None
    if link.kind == "message":
        # Before the message, whose own hour says whether it was this link's
        # pair that hid the outing: one hidden by a report of its own stays so.
        conn.execute(
            "UPDATE group_runs g SET hidden_at = %s FROM messages m"
            " WHERE m.id = %s AND g.id = m.group_run_id"
            " AND g.hidden_at IS NOT DISTINCT FROM m.hidden_at",
            (hidden_at, link.target),
        )
    row = conn.execute(
        f"UPDATE {table} SET hidden_at = %s WHERE {column} = %s RETURNING 1",
        (hidden_at, link.target),
    ).fetchone()
    return "done" if row is not None else "gone"


# --- The emails, outside the requests ---

Run = Callable[[Callable[[], None]], object]


@dataclass
class ReportEmails:
    """Sends the email of each new report; hides and shows from its link."""

    database: Database
    setup: ReportSetup
    now: Callable[[], datetime] = field(default=lambda: datetime.now(UTC))
    # Where the email is sent from: one thread; the tests run it at once.
    run: Run | None = None

    def __post_init__(self) -> None:
        if self.run is None:
            pool = ThreadPoolExecutor(1, thread_name_prefix="report-email")
            self.run = pool.submit

    def notify(self, report_id: UUID) -> None:
        """Called after a new report is written. Never raises."""
        try:
            assert self.run is not None
            self.run(lambda: self.send(report_id))
        except Exception:
            log.exception("report email: not sent")

    def send(self, report_id: UUID) -> bool:
        """The email of the report; False when it was not sent."""
        try:
            with self.database.connect() as conn:
                report = reported(conn, report_id)
            if report is None:
                return False
            link = self.setup.links.new("hide", report.kind, report.target, self.now())
            email = email_of(report, self.setup.links.url(link), link.expires)
            return send_email(
                self.setup.mailer, self.setup.to, email.subject, email.text, email.html
            )
        except Exception:
            log.exception("report email: not sent")
            return False

    def act(self, link: Link) -> Outcome:
        with self.database.connect() as conn:
            return apply(conn, link, self.now())


# --- The pages of the link ---


def _page(title: str, body: str) -> str:
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<meta name="robots" content="noindex">'
        f"<title>{escape(title)}</title>"
        "<style>body{font-family:-apple-system,system-ui,sans-serif;"
        "max-width:32rem;margin:3rem auto;padding:0 1rem;line-height:1.5}"
        "button{font:inherit;padding:.6rem 1.2rem}</style></head>"
        f"<body><h1>{escape(title)}</h1>{body}</body></html>"
    )


def _button(url: str, label: str) -> str:
    return (
        f'<form method="post" action="{escape(url)}">'
        f'<button type="submit">{escape(label)}</button></form>'
    )


def _what(link: Link) -> str:
    return f"the {NOUN[link.kind]} {link.target}"


def ask_page(link: Link, url: str, shown: str = "") -> str:
    """`shown`: the attachment of a message, as shown_html makes it."""
    if link.action == "hide":
        return _page(
            "Hide it?",
            f"<p>{escape(_what(link))} will be hidden from everyone but its"
            " author. Nothing is deleted.</p>" + shown + _button(url, "Hide"),
        )
    return _page(
        "Show it again?",
        f"<p>{escape(_what(link))} will be seen again as before.</p>"
        + shown
        + _button(url, "Show again"),
    )


# The drawing of a message on the page: a line in a square this wide.
DRAWING_SIDE = 240


def drawing_svg(points: list[list[float]]) -> str:
    """The points of a drawing's card as a line, north up, without a map."""
    if len(points) < 2:
        return ""
    lats = [p[0] for p in points]
    lons = [p[1] for p in points]
    middle = math.cos(math.radians((min(lats) + max(lats)) / 2))
    width = max((max(lons) - min(lons)) * middle, 1e-9)
    height = max(max(lats) - min(lats), 1e-9)
    scale = (DRAWING_SIDE - 20) / max(width, height)
    line = " ".join(
        f"{10 + (lon - min(lons)) * middle * scale:.1f},"
        f"{10 + (max(lats) - lat) * scale:.1f}"
        for lat, lon in zip(lats, lons, strict=True)
    )
    return (
        f'<svg width="{DRAWING_SIDE}" height="{DRAWING_SIDE}"'
        f' viewBox="0 0 {DRAWING_SIDE} {DRAWING_SIDE}" role="img"'
        ' aria-label="The drawing">'
        f'<polyline points="{line}" fill="none" stroke="#000" stroke-width="3"'
        ' stroke-linejoin="round" stroke-linecap="round"/></svg>'
    )


def shown_html(row: DictRow | None, token: str) -> str:
    """The attachment of a reported message on the page of its link: the
    photo, the video, the drawing's line, or the outing's words; empty
    without one, and for what is only a pointer."""
    if row is None or row["attachment"] is None:
        return ""
    source = escape(f"{LINK_PATH}?t={token}&part=media")
    if row["attachment"] == "photo":
        return (
            f'<p><img src="{source}" alt="The photo of the message"'
            ' style="max-width:100%;height:auto"></p>'
        )
    if row["attachment"] == "video":
        if not row["stored"]:
            return "<p>The video of the message has expired.</p>"
        return (
            f'<p><video src="{source}" controls playsinline preload="metadata"'
            ' style="max-width:100%"></video></p>'
        )
    if row["attachment"] == "outing":
        return "".join(f"<p>{escape(line)}</p>" for line in outing_lines(row))
    card = row["drawing_card"]
    if card is None:
        # Nothing of a post (TASK-455) or of a live (TASK-592) is in the
        # message: nothing to show.
        return ""
    return (
        f"<p>{escape(_drawing_name(card))},"
        f" {card['distance_m'] / 1000:.1f} km</p>"
        f"<p>{drawing_svg(card['preview'])}</p>"
    )


def done_page(link: Link, undo_url: str) -> str:
    if link.action == "hide":
        return _page(
            "Hidden",
            f"<p>{escape(_what(link))} is hidden from everyone but its author."
            f" The undo below works once, for {LINK_DAYS} days.</p>"
            + _button(undo_url, "Undo"),
        )
    return _page(
        "Shown again",
        f"<p>{escape(_what(link))} is seen again as before.</p>"
        + _button(undo_url, "Hide again"),
    )


def wrong_page(why: str) -> str:
    return _page("This link does nothing", f"<p>{escape(why)}</p>")


WRONG = "It is not a link of a MuW report email."
EXPIRED = f"It is more than {LINK_DAYS} days old. A new report sends a new one."
USED = "It was used already: each link works once."
GONE = "It is no longer there: it was deleted."


# The token of a link, in the address: ?t=…
Token = Annotated[str, Query(max_length=MAX_TOKEN_LENGTH)]
# &part=media: the photo or the video of a reported message (TASK-333).
Part = Annotated[Literal["media"] | None, Query()]
NO_FILE = "The message has no photo or video kept."


def attached(request: Request, link: Link) -> Response:
    """The photo or video of the message of a link, for its page."""
    media: MessageMedia | None = getattr(request.app.state, "message_media", None)
    stored = (
        None
        if media is None or link.kind not in ("message", "group_message")
        else media.of_message(link.target)
    )
    if stored is None:
        return HTMLResponse(wrong_page(NO_FILE), 404, PAGE_HEADERS)
    return FileResponse(stored.path, media_type=stored.media_type, headers=PAGE_HEADERS)


def report_link_routes() -> APIRouter:
    router = APIRouter(tags=["moderation"], include_in_schema=False)

    def checked(request: Request, t: str) -> tuple[ReportEmails, Link] | str:
        emails: ReportEmails | None = getattr(request.app.state, "report_emails", None)
        link = None if emails is None else emails.setup.links.read(t)
        if emails is None or link is None:
            return WRONG
        if link.expires <= emails.now():
            return EXPIRED
        return emails, link

    @router.get(LINK_PATH, response_class=HTMLResponse)
    def ask(request: Request, t: Token, part: Part = None) -> Response:
        found = checked(request, t)
        if isinstance(found, str):
            return HTMLResponse(wrong_page(found), 404, PAGE_HEADERS)
        emails, link = found
        if part is not None:
            return attached(request, link)
        shown = ""
        if link.kind in ("message", "group_message"):
            read = _message if link.kind == "message" else _group_message
            with emails.database.connect() as conn:
                shown = shown_html(read(conn, link.target), t)
        url = emails.setup.links.url(link)
        return HTMLResponse(ask_page(link, url, shown), 200, PAGE_HEADERS)

    # The button of the page: the token in the address is enough.
    @router.post(LINK_PATH, response_class=HTMLResponse)
    def act(request: Request, t: Token) -> HTMLResponse:
        found = checked(request, t)
        if isinstance(found, str):
            return HTMLResponse(wrong_page(found), 404, PAGE_HEADERS)
        emails, link = found
        outcome = emails.act(link)
        if outcome == "used":
            return HTMLResponse(wrong_page(USED), 410, PAGE_HEADERS)
        if outcome == "gone":
            return HTMLResponse(wrong_page(GONE), 404, PAGE_HEADERS)
        other: Action = "show" if link.action == "hide" else "hide"
        undo = emails.setup.links.new(other, link.kind, link.target, emails.now())
        page = done_page(link, emails.setup.links.url(undo))
        return HTMLResponse(page, 200, PAGE_HEADERS)

    return router


def install_report_email(app: FastAPI, emails: ReportEmails | None) -> None:
    """The emails of the reports and the pages of their links. Without an
    email setup (or a database) the reports are kept, nothing is sent, and
    the pages say the link does nothing."""
    app.state.report_emails = emails
    app.include_router(report_link_routes())


def notify_report(request: Request, report_id: UUID) -> None:
    """For moderation.py, after a new report is written; never raises."""
    emails: ReportEmails | None = getattr(request.app.state, "report_emails", None)
    if emails is not None:
        emails.notify(report_id)
