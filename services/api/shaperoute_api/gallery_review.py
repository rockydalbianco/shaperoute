"""A word, a photo or a hand drawing enters the public gallery only once the
person who runs MuW lets it in (TASK-596 part B, ADR-0462, docs/API.md,
«Gallery»; the user's choice of 2026-12-08).

The gallery's build (gallery_build.py) marks such a drawing `waiting` and
sends one email to SHAPEROUTE_REPORTS_TO with its line, what it draws, the
sport and the distance, and two links: «Show in the gallery» and «Keep it
out». Nothing else of the drawing or of its owner.

A link is signed with SHAPEROUTE_EMAIL_SECRET under its own prefix
(«gallery-review:»), so it is never read as a report's link and a report's
is never read as one of these. It says one decision, one drawing and when it
expires (expiry_of: LINK_DAYS + 1 days after the start of its day).
Opening it (GET) only shows the line and a button: a mail reader or a
scanner that opens links changes nothing. The button (POST) writes the
decision; doing it twice writes the same, so there is nothing to
spend. «Keep it out» always wins: a «Show» link does nothing once the
drawing is kept out (by its email's other link, or by gallery_build --hide
after a «Report»), so an old email never lets a drawing back in. The page
after «Show» has «Keep it out», to change one's mind. A token that is not
one of ours, an expired one, and one of a drawing deleted, no longer asked
about or kept out all get the same page, which says nothing of the drawing.

Each email goes with an Idempotency-Key of its drawing and day: two rounds
at once, or a round after an email that went but was not marked, do not
send it twice the same day.

The setup is the reports' own (report_email.ReportSetup): off without its
four variables, and then nothing is sent and every link does nothing.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from html import escape
from typing import Annotated, Literal, get_args
from uuid import UUID

from fastapi import APIRouter, FastAPI, Query, Request
from fastapi.responses import HTMLResponse
from psycopg import Connection
from psycopg.rows import DictRow

from shaperoute_api.activities import turn_kept
from shaperoute_api.db import Database
from shaperoute_api.drawings import WITH_RUN_SQL, _line
from shaperoute_api.gallery import CATALOG_SQL
from shaperoute_api.gallery_page import (
    PICTURE,
    SPORTS,
    Drawing,
    card_of,
    clean_word,
)
from shaperoute_api.report_email import ReportSetup
from shaperoute_api.resend_email import Email

log = logging.getLogger(__name__)

REVIEW_PATH = "/gallery-review"
LINK_DAYS = 7
TAG_HEX = 32
MAX_TOKEN_LENGTH = 120
PAGE_HEADERS = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}

Decision = Literal["show", "keep_out"]


def expiry_of(now: datetime) -> datetime:
    """When the links of an email made at `now` stop working: midnight UTC
    LINK_DAYS + 1 days after that day's start, so at least LINK_DAYS days,
    and the same for the whole day: an email sent again that day is the
    same, byte for byte (its Idempotency-Key)."""
    day = now.astimezone(UTC).date()
    return datetime(day.year, day.month, day.day, tzinfo=UTC) + timedelta(
        days=LINK_DAYS + 1
    )


DECISIONS: tuple[Decision, ...] = get_args(Decision)
BUTTON: dict[Decision, str] = {"show": "Show in the gallery", "keep_out": "Keep it out"}
DONE: dict[Decision, str] = {
    "show": "It will be in the gallery from its next build, within 10 minutes.",
    "keep_out": "It stays out of the gallery.",
}
NOTHING = (
    "This link does nothing: it is not one of ours, it expired, or the drawing is gone."
)

# The drawing an email is about: one the build found to ask about.
DRAWING_SQL = (
    "SELECT d.id, r.word, r.shape, r.activity, coalesce(r.distance_m, 0)"
    " AS distance_m, r.route_rotation_deg,"
    " ST_AsGeoJSON(ST_Force2D(d.track), 15) AS track"
    f" FROM {WITH_RUN_SQL} WHERE d.id = %s"
)
# The drawing a link is about, only while it is asked about or decided;
# «Show» never once it is kept out.
SHOWN_SQL: dict[Decision, str] = {
    "show": f"{DRAWING_SQL} AND d.gallery_review IN ('waiting', 'shown')",
    "keep_out": f"{DRAWING_SQL} AND d.gallery_review IS NOT NULL",
}
# What each decision may change: «Show» only a drawing not kept out.
DECIDE_SQL: dict[Decision, str] = {
    "show": "UPDATE drawings SET gallery_review = 'shown'"
    " WHERE id = %s AND gallery_review IN ('waiting', 'shown') RETURNING id",
    "keep_out": "UPDATE drawings SET gallery_review = 'kept_out'"
    " WHERE id = %s AND gallery_review IS NOT NULL RETURNING id",
}
# Marked `waiting` once its email went: a build that stops half way, or an
# email that does not go, leaves it unmarked, and the next build asks again.
MARK_SQL = (
    "UPDATE drawings d SET gallery_review = 'waiting' FROM runs r"
    " WHERE d.id = %s AND r.id = d.run_id AND d.gallery_review IS NULL"
    f" AND NOT coalesce({CATALOG_SQL}, false)"
)


@dataclass(frozen=True)
class ReviewLink:
    decision: Decision
    target: UUID
    expires: datetime


@dataclass(frozen=True)
class ReviewLinks:
    """Made and checked with the reports' secret, under another prefix."""

    secret: bytes = field(repr=False)
    base_url: str

    def _tag(self, payload: str) -> str:
        message = b"gallery-review:" + payload.encode()
        return hmac.new(self.secret, message, hashlib.sha256).hexdigest()[:TAG_HEX]

    def new(self, decision: Decision, target: UUID, now: datetime) -> ReviewLink:
        return ReviewLink(decision, target, expiry_of(now))

    def token(self, link: ReviewLink) -> str:
        payload = ".".join(
            (link.decision, link.target.hex, str(int(link.expires.timestamp())))
        )
        return f"{payload}.{self._tag(payload)}"

    def url(self, link: ReviewLink) -> str:
        return f"{self.base_url}{REVIEW_PATH}?t={self.token(link)}"

    def read(self, token: str) -> ReviewLink | None:
        """The link of a token, expired or not; None when not one of ours."""
        if len(token) > MAX_TOKEN_LENGTH:
            return None
        parts = token.split(".")
        if len(parts) != 4:
            return None
        decision, target, expires, tag = parts
        payload = token[: -len(tag) - 1]
        expected = self._tag(payload).encode()
        if len(tag) != TAG_HEX or not hmac.compare_digest(tag.encode(), expected):
            return None
        if decision not in DECISIONS or not expires.isdigit():
            return None
        try:
            return ReviewLink(
                decision,  # type: ignore[arg-type]  (checked just above)
                UUID(hex=target),
                datetime.fromtimestamp(int(expires), UTC),
            )
        except (ValueError, OverflowError, OSError):
            return None


@dataclass(frozen=True)
class ReviewEmail:
    subject: str
    text: str
    html: str


def _what(row: DictRow) -> str:
    """Only letters and digits of the word (clean_word): no line break, no
    link of its own in the email."""
    word = clean_word(row["word"])
    return f"the word «{word}»" if word else "a photo or a hand drawing"


def _line_svg(row: DictRow) -> str:
    """The line as the gallery would show it: cut, upright, no coordinate."""
    card = card_of(
        Drawing(
            drawing_id=row["id"],
            username="",
            shape=row["shape"],
            word=row["word"],
            activity=row["activity"],
            distance_m=row["distance_m"],
            rotation_deg=turn_kept(row["route_rotation_deg"]),
            track=_line(row["track"]),
        )
    )
    if card is None:
        return "<p>(The line is too short for the gallery once its ends are cut.)</p>"
    return (
        '<svg width="240" height="240" viewBox="0 0 100 100" role="img"'
        ' aria-label="The drawing">'
        f'<path d="{card.path}" fill="none" stroke="#000" stroke-width="2"'
        ' stroke-linejoin="round" stroke-linecap="round"/></svg>'
    )


def _facts(row: DictRow) -> str:
    sport = SPORTS.get(row["activity"] or "")
    km = f"{row['distance_m'] / 1000:.1f} km"
    return f"{sport} · {km}" if sport else km


def email_of(
    row: DictRow, show_url: str, keep_url: str, expires: datetime
) -> ReviewEmail:
    what = _what(row)
    # The last day they work: at `expires` (a midnight) they no longer do.
    until = (expires - timedelta(seconds=1)).strftime("%Y-%m-%d")
    text = (
        f"A drawing waits to enter the public gallery: {what}, {_facts(row)}.\n\n"
        f"Show in the gallery: {show_url}\n"
        f"Keep it out: {keep_url}\n\n"
        f"Until it is let in it stays out. The links work until {until}."
    )
    html = (
        f"<p>A drawing waits to enter the public gallery: {escape(what)},"
        f" {escape(_facts(row))}.</p>"
        f"<p>{_line_svg(row)}</p>"
        f'<p><a href="{escape(show_url)}">{escape(BUTTON["show"])}</a> · '
        f'<a href="{escape(keep_url)}">{escape(BUTTON["keep_out"])}</a></p>'
        f"<p>Until it is let in it stays out. The links work until {until}.</p>"
    )
    return ReviewEmail(f"Gallery: {PICTURE.lower()} to look at", text, html)


@dataclass
class GalleryReviews:
    """Asks about the drawings that wait, and writes the decision."""

    database: Database
    setup: ReportSetup
    now: Callable[[], datetime] = field(default=lambda: datetime.now(UTC))

    @property
    def links(self) -> ReviewLinks:
        return ReviewLinks(self.setup.links.secret, self.setup.links.base_url)

    def shown(self, conn: Connection[DictRow], link: ReviewLink) -> DictRow | None:
        return conn.execute(SHOWN_SQL[link.decision], (link.target,)).fetchone()

    def ask(self, drawing_id: UUID) -> bool:
        """The email about one drawing, then the drawing marked `waiting`;
        False when not sent. Never raises."""
        try:
            with self.database.connect() as conn:
                row = conn.execute(DRAWING_SQL, (drawing_id,)).fetchone()
            if row is None:
                return False
            now = self.now()
            show = self.links.new("show", drawing_id, now)
            keep = self.links.new("keep_out", drawing_id, now)
            email = email_of(
                row, self.links.url(show), self.links.url(keep), show.expires
            )
            # As send_email, with the key: whether Resend took it. The same
            # day sends the same bytes (expiry_of), so a second send of an
            # email that went but was not marked gets Resend's first answer,
            # not a 409.
            sent = (
                self.setup.mailer.deliver(
                    Email(
                        self.setup.to,
                        email.subject,
                        email.text,
                        email.html,
                        idempotency_key=(
                            f"gallery-review:{drawing_id}:{now.astimezone(UTC).date()}"
                        ),
                    )
                )
                is not None
            )
            if sent:
                with self.database.connect() as conn:
                    conn.execute(MARK_SQL, (drawing_id,))
            return sent
        except Exception:
            log.exception("gallery review email: not sent")
            return False

    def decide(self, link: ReviewLink) -> bool:
        """The decision written; False when the drawing is gone, or kept
        out for a «Show». Twice writes the same."""
        with self.database.connect() as conn:
            row = conn.execute(DECIDE_SQL[link.decision], (link.target,)).fetchone()
        return row is not None


# --- The pages of the links ---


def _page(title: str, body: str) -> str:
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<meta name="robots" content="noindex, nofollow, noarchive">'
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


def nothing_page() -> str:
    return _page("This link does nothing", f"<p>{escape(NOTHING)}</p>")


def ask_page(row: DictRow, link: ReviewLink, url: str) -> str:
    return _page(
        f"{BUTTON[link.decision]}?",
        f"<p>{escape(_what(row))}, {escape(_facts(row))}.</p>"
        f"<p>{_line_svg(row)}</p>" + _button(url, BUTTON[link.decision]),
    )


def done_page(link: ReviewLink, other_url: str | None) -> str:
    """After «Show», «Keep it out» to change one's mind; after «Keep it
    out», nothing: it stays out."""
    again = "" if other_url is None else _button(other_url, BUTTON["keep_out"])
    return _page("Done", f"<p>{escape(DONE[link.decision])}</p>" + again)


Token = Annotated[str, Query(max_length=MAX_TOKEN_LENGTH)]


def _checked(request: Request, t: str) -> tuple[GalleryReviews, ReviewLink] | None:
    reviews: GalleryReviews | None = getattr(request.app.state, "gallery_reviews", None)
    if reviews is None:
        return None
    link = reviews.links.read(t)
    if link is None or link.expires <= reviews.now():
        return None
    return reviews, link


def _nothing() -> HTMLResponse:
    return HTMLResponse(nothing_page(), 404, PAGE_HEADERS)


def gallery_review_routes() -> APIRouter:
    router = APIRouter(tags=["gallery"], include_in_schema=False)

    @router.get(REVIEW_PATH, response_class=HTMLResponse)
    def ask(request: Request, t: Token) -> HTMLResponse:
        found = _checked(request, t)
        if found is None:
            return _nothing()
        reviews, link = found
        with reviews.database.connect() as conn:
            row = reviews.shown(conn, link)
        if row is None:
            return _nothing()
        page = ask_page(row, link, reviews.links.url(link))
        return HTMLResponse(page, 200, PAGE_HEADERS)

    # The button of the page: the token in the address is enough.
    @router.post(REVIEW_PATH, response_class=HTMLResponse)
    def act(request: Request, t: Token) -> HTMLResponse:
        found = _checked(request, t)
        if found is None:
            return _nothing()
        reviews, link = found
        if not reviews.decide(link):
            return _nothing()
        # After «Show», «Keep it out» until the same day: a link once had
        # does not become one that works for ever.
        other_url = None
        if link.decision == "show":
            again = ReviewLink("keep_out", link.target, link.expires)
            other_url = reviews.links.url(again)
        return HTMLResponse(done_page(link, other_url), 200, PAGE_HEADERS)

    return router


def install_gallery_review(app: FastAPI, reviews: GalleryReviews | None) -> None:
    """The pages of the review links. Without the email setup (or a
    database) every link does nothing."""
    app.state.gallery_reviews = reviews
    app.include_router(gallery_review_routes())
