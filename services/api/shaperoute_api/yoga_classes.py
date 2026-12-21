"""Live yoga classes held by teachers: a teacher publishes a class with a
day, a time, its seats and the link to its own video call; the others book
a seat and find the link shortly before the start (TASK-548 part A,
ADR-0432, docs/API.md «Yoga classes»).

These are the free trial classes: no price, no payment, no credit. Nothing
is recorded and no video goes through MuW: the class runs on the teacher's
own video call. No reminder; who booked is told by push when the teacher
cancels a class not started yet, or deletes the account (TASK-574 part B,
ADR-0447).

Who may publish: an account with a row in yoga_teachers, written only by
hand (yoga_teachers.py) after whoever runs MuW checked the teacher's papers
by e-mail. The papers are never kept: only the day they were checked. While
the table is empty nobody publishes, and that is how this is «off»: there is
no switch in the environment. Only a teacher creates, changes or cancels a
class, and only its own: 403 for who is not a teacher, 404 for a class of
another.

The link (`link`) goes out only to who booked and to the teacher, and only
from LINK_BEFORE before the start to the end of the class; never for a
class cancelled. Everywhere else it is null, the teacher's own answers
included: PUT keeps the link saved when it is left out.

A seat: booking a full class answers 409, also when two ask at once (the
class's row is locked while its bookings are counted). Booking twice is
once; «Cancel booking» only frees the seat. The teacher holds the class and
books none of its seats.

Who sees a class: its teacher always; the others unless a block stands
between them and the teacher, or the teacher was hidden (follows.apart_sql):
then 404, as for an id that is not there. The teacher sees of who booked
only the name and the profile picture (follows.PersonBody), never the
e-mail; who is kept apart from the teacher is left out of that list.

Times are instants: read with their offset, kept as timestamptz, answered
in UTC. The time zone is the phone's. «Adults only» is a line of the app:
an account has no date of birth, so nothing is checked here.

Deleting an account deletes its row of teacher, its classes and its
bookings (ON DELETE CASCADE); who booked one of its classes not started
yet is told it is cancelled first (before_account_delete).
"""

from __future__ import annotations

import logging
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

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
    PersonBody,
    _person,
    apart_sql,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.push import Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

MAX_TITLE = 80
MAX_ABOUT = 300
MAX_LINK = 500
# The phone's key of a class (TASK-569, ADR-0445; 0107_client_keys.sql).
CLIENT_KEY_PATTERN = r"^[A-Za-z0-9_-]{8,64}$"
MIN_MINUTES = 15
MAX_MINUTES = 180
MAX_SEATS = 50
# When a class may start, from the moment it is created or moved.
EARLIEST = timedelta(minutes=30)
LATEST = timedelta(days=60)
# The link goes out from this long before the start, to the end.
LINK_BEFORE = timedelta(minutes=15)
# Not over and not cancelled, per teacher: against mistakes.
MAX_UPCOMING = 20
# The list of the classes to come.
LIST_SIZE = 100

Level = Literal["gentle", "moderate", "intense"]
# The languages of the app (apps/mobile/src/i18n/languages.ts).
Language = Literal["en", "de", "it", "es", "fr"]
Status = Literal["upcoming", "live", "over", "cancelled"]

NO_CLASS = "No yoga class with this id."
NOT_A_TEACHER = "Only a yoga teacher approved by MuW publishes classes."
TITLE_WRONG = f"A title is 1 to {MAX_TITLE} characters, on one line."
ABOUT_WRONG = f"The description is {MAX_ABOUT} characters at most."
LINK_WRONG = (
    f"The link to the video call starts with https:// and is {MAX_LINK}"
    " characters at most, without spaces."
)
WHEN_WRONG = "A class starts from 30 minutes to 60 days from now."
TOO_MANY = f"You can have {MAX_UPCOMING} upcoming classes at most."
SEATS_TAKEN = "The seats cannot be fewer than who booked already."
STARTED = "The class has started: it cannot change any more."
CANCELLED = "The class was cancelled."
BOOK_BEFORE = "The class has started: it cannot be booked any more."
FULL = "The class is full."
TEACHER_HOLDS = "The teacher holds the class and books no seat."


# --- In the SQL ---

# The account %(viewer)s sees the class `c`.
SEEN = f"(c.teacher_id = %(viewer)s OR NOT {apart_sql('%(viewer)s', 'c.teacher_id')})"
# Not over at %(now)s.
NOT_OVER = "c.starts_at + make_interval(mins => c.minutes) > %(now)s"


# The teacher's picture as follows.person_columns reads it (TASK-556,
# ADR-0440).
def select_sql(photo_urls: bool) -> str:
    return (
        "SELECT c.id, c.teacher_id, c.title, c.about, c.starts_at, c.minutes,"
        " c.level, c.language, c.seats, c.link, c.cancelled_at,"
        f" {person_columns(photo_urls)}, t.about AS teacher_about,"
        " (SELECT count(*) FROM yoga_class_bookings b WHERE b.class_id = c.id)"
        " AS booked,"
        " EXISTS (SELECT 1 FROM yoga_class_bookings mine WHERE mine.class_id = c.id"
        " AND mine.user_id = %(viewer)s) AS i_booked"
        " FROM yoga_classes c JOIN users u ON u.id = c.teacher_id"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        " LEFT JOIN yoga_teachers t ON t.user_id = c.teacher_id"
    )


# --- The bodies ---


class YogaClassRequestBody(BaseModel):
    """POST /yoga-classes: a class as its teacher writes it."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(description=f"1 to {MAX_TITLE} characters, on one line.")
    about: str | None = Field(
        default=None, description=f"{MAX_ABOUT} characters at most."
    )
    starts_at: AwareDatetime = Field(
        description="From 30 minutes to 60 days from now, with its offset."
    )
    minutes: int = Field(ge=MIN_MINUTES, le=MAX_MINUTES)
    level: Level
    language: Language = Field(description="The language spoken in the class.")
    seats: int = Field(ge=1, le=MAX_SEATS, description="1 for a class for one.")
    link: str = Field(
        description="The teacher's own video call: https:// only,"
        f" {MAX_LINK} characters at most."
    )
    client_key: str | None = Field(
        default=None,
        pattern=CLIENT_KEY_PATTERN,
        description=(
            "The phone's key of this class (TASK-569, ADR-0445): sent again"
            " with a try after a timeout, it gives back the class made the"
            " first time. 8 to 64 letters, digits, - or _; left out, every"
            " POST is a new class, as before."
        ),
    )


class YogaClassChangeBody(BaseModel):
    """PUT /yoga-classes/{id}: all of the class, before the start. A
    description left out is taken away; a link left out stays as saved."""

    model_config = ConfigDict(extra="forbid")

    title: str
    about: str | None = None
    starts_at: AwareDatetime = Field(
        description="When changed, from 30 minutes to 60 days from now."
    )
    minutes: int = Field(ge=MIN_MINUTES, le=MAX_MINUTES)
    level: Level
    language: Language
    seats: int = Field(
        ge=1, le=MAX_SEATS, description="Never fewer than who booked already."
    )
    link: str | None = Field(
        default=None, description="Left out, the link saved stays."
    )


class YogaTeacherBody(PersonBody):
    """The teacher of a class: name, picture and two lines."""

    about: str | None


class YogaClassBody(BaseModel):
    """A class, in the list and alone."""

    id: UUID
    title: str
    about: str | None
    starts_at: datetime
    """In UTC: the app shows it in the phone's time zone."""
    minutes: int
    level: Level
    language: Language
    seats: int
    booked: int
    seats_left: int
    status: Status
    """`upcoming` until the start, `live` to the end, then `over`;
    `cancelled` whenever it was cancelled."""
    teacher: YogaTeacherBody
    i_booked: bool
    mine: bool
    """Who asks is its teacher."""
    link_opens_at: datetime
    """LINK_BEFORE before the start, in UTC."""
    link: str | None
    """Only for who booked and for the teacher, from `link_opens_at` to the
    end of a class not cancelled; null otherwise."""


class YogaClassesBody(BaseModel):
    """GET /yoga-classes: the classes to come, the nearest in time first."""

    classes: list[YogaClassBody]


class MyYogaClassesBody(BaseModel):
    """GET /me/yoga-classes: for «Today» and for the teacher's own list."""

    booked: list[YogaClassBody]
    """Booked and not over, a cancelled one included: who booked learns it
    there."""
    teaching: list[YogaClassBody]
    """Held by who asks, not over and not cancelled."""


class YogaTeacherMeBody(BaseModel):
    """GET /me/yoga-teacher: whether who asks may publish classes."""

    teacher: bool
    about: str | None


class YogaClassBookingsBody(BaseModel):
    """GET /yoga-classes/{id}/bookings, for its teacher: of who booked, the
    name and the profile picture; never the e-mail."""

    people: list[PersonBody]
    total: int


# --- Without the database ---


def _text(value: str | None, most: int, wrong: str, *, lines: bool) -> str | None:
    """A text as kept: without spaces at either end, None when empty; 422
    with `wrong` past `most` or with a control character, comment_rejected
    when the filter of the negative comments refuses it."""
    text = (value or "").strip()
    if not text:
        return None
    allowed = "\n" if lines else ""
    if len(text) > most or any(
        unicodedata.category(c) == "Cc" and c not in allowed for c in text
    ):
        raise AccountError(422, "invalid_request", wrong)
    reason = check_comment(text)
    if reason is not None:
        raise CommentRejected(reason)
    return text


def checked_title(title: str) -> str:
    text = _text(title, MAX_TITLE, TITLE_WRONG, lines=False)
    if text is None:
        raise AccountError(422, "invalid_request", TITLE_WRONG)
    return text


def checked_about(about: str | None) -> str | None:
    return _text(about, MAX_ABOUT, ABOUT_WRONG, lines=True)


def checked_link(link: str) -> str:
    """The link as kept: https:// in lower case, with a host, no space and
    no control character, MAX_LINK at most; or 422."""
    text = link.strip()
    try:
        host = urlsplit(text).hostname
    except ValueError:
        host = None
    if (
        not text.startswith("https://")
        or not host
        or len(text) > MAX_LINK
        or any(c.isspace() or unicodedata.category(c) == "Cc" for c in text)
    ):
        raise AccountError(422, "invalid_request", LINK_WRONG)
    return text


def check_when(starts_at: datetime, now: datetime) -> None:
    if not now + EARLIEST <= starts_at <= now + LATEST:
        raise AccountError(422, "invalid_request", WHEN_WRONG)


def ends_at(row: DictRow) -> datetime:
    starts_at: datetime = row["starts_at"]
    return starts_at + timedelta(minutes=row["minutes"])


def status_of(row: DictRow, now: datetime) -> Status:
    if row["cancelled_at"] is not None:
        return "cancelled"
    if now >= ends_at(row):
        return "over"
    if now >= row["starts_at"]:
        return "live"
    return "upcoming"


def link_for(row: DictRow, viewer_id: int, now: datetime) -> str | None:
    """The link of the video call, when `viewer_id` may read it now: who
    booked and the teacher, from LINK_BEFORE before the start to the end of
    a class not cancelled."""
    allowed = row["teacher_id"] == viewer_id or row["i_booked"]
    opened = row["starts_at"] - LINK_BEFORE <= now < ends_at(row)
    if allowed and opened and row["cancelled_at"] is None:
        link: str = row["link"]
        return link
    return None


def _body(row: DictRow, viewer_id: int, now: datetime) -> YogaClassBody:
    starts_at: datetime = row["starts_at"].astimezone(UTC)
    person = _person(row)
    return YogaClassBody(
        id=row["id"],
        title=row["title"],
        about=row["about"],
        starts_at=starts_at,
        minutes=row["minutes"],
        level=row["level"],
        language=row["language"],
        seats=row["seats"],
        booked=row["booked"],
        seats_left=max(0, row["seats"] - row["booked"]),
        status=status_of(row, now),
        teacher=YogaTeacherBody(
            public_id=person.public_id,
            username=person.username,
            photo=person.photo,
            photo_url=person.photo_url,
            about=row["teacher_about"],
        ),
        i_booked=row["i_booked"],
        mine=row["teacher_id"] == viewer_id,
        link_opens_at=starts_at - LINK_BEFORE,
        link=link_for(row, viewer_id, now),
    )


# --- In the database ---


@dataclass
class YogaClasses:
    """The classes and who booked them, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    # The app of the request says follows.READS_PHOTO_URLS: the pictures go
    # as addresses only, and no JPEG is read (ADR-0440).
    photo_urls: bool = False
    # Who tells who booked of a class cancelled; none without push.
    pusher_of: PusherOf = field(default=lambda: None)

    @property
    def _select(self) -> str:
        return select_sql(self.photo_urls)

    # --- Reading ---

    def _seen(
        self, conn: Connection[DictRow], viewer_id: int, class_id: UUID
    ) -> DictRow:
        row = conn.execute(
            f"{self._select} WHERE c.id = %(id)s AND {SEEN}",
            {"id": class_id, "viewer": viewer_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_CLASS)
        return row

    def get(self, viewer_id: int, class_id: UUID) -> YogaClassBody:
        with self.database.connect() as conn:
            return _body(self._seen(conn, viewer_id, class_id), viewer_id, self.now())

    def upcoming(self, viewer_id: int) -> YogaClassesBody:
        """The classes not over and not cancelled that `viewer_id` sees, the
        nearest in time first, LIST_SIZE at most."""
        now = self.now()
        with self.database.connect() as conn:
            rows = conn.execute(
                f"{self._select} WHERE c.cancelled_at IS NULL AND {NOT_OVER} AND {SEEN}"
                " ORDER BY c.starts_at, c.id LIMIT %(limit)s",
                {"viewer": viewer_id, "now": now, "limit": LIST_SIZE},
            ).fetchall()
        return YogaClassesBody(classes=[_body(row, viewer_id, now) for row in rows])

    def mine(self, user_id: int) -> MyYogaClassesBody:
        now = self.now()
        values = {"viewer": user_id, "now": now}
        with self.database.connect() as conn:
            booked = conn.execute(
                f"{self._select} WHERE {NOT_OVER} AND {SEEN} AND EXISTS"
                " (SELECT 1 FROM yoga_class_bookings own WHERE own.class_id = c.id"
                " AND own.user_id = %(viewer)s) ORDER BY c.starts_at, c.id",
                values,
            ).fetchall()
            teaching = conn.execute(
                f"{self._select} WHERE c.teacher_id = %(viewer)s"
                f" AND c.cancelled_at IS NULL AND {NOT_OVER}"
                " ORDER BY c.starts_at, c.id",
                values,
            ).fetchall()
        return MyYogaClassesBody(
            booked=[_body(row, user_id, now) for row in booked],
            teaching=[_body(row, user_id, now) for row in teaching],
        )

    def teacher(self, user_id: int) -> YogaTeacherMeBody:
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT about FROM yoga_teachers WHERE user_id = %s", (user_id,)
            ).fetchone()
        return YogaTeacherMeBody(
            teacher=row is not None, about=None if row is None else row["about"]
        )

    def bookings(self, user_id: int, class_id: UUID) -> YogaClassBookingsBody:
        """Who booked a class of `user_id`, in the order they did: name and
        picture only. 404 for a class of another."""
        with self.database.connect() as conn:
            own = conn.execute(
                "SELECT 1 FROM yoga_classes WHERE id = %s AND teacher_id = %s",
                (class_id, user_id),
            ).fetchone()
            if own is None:
                raise AccountError(404, "http_error", NO_CLASS)
            rows = conn.execute(
                f"SELECT {person_columns(self.photo_urls)} FROM yoga_class_bookings b"
                " JOIN users u ON u.id = b.user_id"
                " LEFT JOIN profile_photos p ON p.user_id = u.id"
                " WHERE b.class_id = %(id)s"
                f" AND NOT {apart_sql('%(viewer)s', 'b.user_id')}"
                " ORDER BY b.created_at, b.user_id",
                {"id": class_id, "viewer": user_id},
            ).fetchall()
        people = [_person(row) for row in rows]
        return YogaClassBookingsBody(people=people, total=len(people))

    # --- Writing, the teacher ---

    @staticmethod
    def _teacher_locked(conn: Connection[DictRow], user_id: int) -> None:
        """403 unless `user_id` is a teacher. Its row is locked: one
        teacher's classes are written one at a time."""
        row = conn.execute(
            "SELECT 1 FROM yoga_teachers WHERE user_id = %s FOR UPDATE", (user_id,)
        ).fetchone()
        if row is None:
            raise AccountError(403, "http_error", NOT_A_TEACHER)

    def _own_before_start(
        self, conn: Connection[DictRow], user_id: int, class_id: UUID
    ) -> DictRow | None:
        """The teacher's own class, locked. None once cancelled. 404 for a
        class of another, 422 once started."""
        row = conn.execute(
            "SELECT id, starts_at, link, cancelled_at FROM yoga_classes"
            " WHERE id = %s AND teacher_id = %s FOR UPDATE",
            (class_id, user_id),
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_CLASS)
        if row["cancelled_at"] is not None:
            return None
        if self.now() >= row["starts_at"]:
            raise AccountError(422, "invalid_request", STARTED)
        return row

    def create(self, user_id: int, body: YogaClassRequestBody) -> YogaClassBody:
        """A class of the teacher `user_id`. With a `client_key` it sent
        already, the class made then, as it is now (TASK-569): the teacher's
        row is locked, so the same key twice at once makes one class."""
        title, about = checked_title(body.title), checked_about(body.about)
        link = checked_link(body.link)
        now = self.now()
        try:
            with self.database.connect() as conn:
                self._teacher_locked(conn, user_id)
                if body.client_key is not None:
                    before = conn.execute(
                        "SELECT id FROM yoga_classes"
                        " WHERE teacher_id = %s AND client_key = %s",
                        (user_id, body.client_key),
                    ).fetchone()
                    if before is not None:
                        return _body(
                            self._seen(conn, user_id, before["id"]), user_id, now
                        )
                check_when(body.starts_at, now)
                count = conn.execute(
                    "SELECT count(*) AS n FROM yoga_classes c"
                    " WHERE c.teacher_id = %(user)s AND c.cancelled_at IS NULL"
                    f" AND {NOT_OVER}",
                    {"user": user_id, "now": now},
                ).fetchone()
                assert count is not None
                if count["n"] >= MAX_UPCOMING:
                    raise AccountError(422, "invalid_request", TOO_MANY)
                made = conn.execute(
                    "INSERT INTO yoga_classes (teacher_id, title, about, starts_at,"
                    " minutes, level, language, seats, link, created_at, updated_at,"
                    " client_key)"
                    " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                    " RETURNING id",
                    (
                        user_id,
                        title,
                        about,
                        body.starts_at,
                        body.minutes,
                        body.level,
                        body.language,
                        body.seats,
                        link,
                        now,
                        now,
                        body.client_key,
                    ),
                ).fetchone()
                assert made is not None
                return _body(self._seen(conn, user_id, made["id"]), user_id, now)
        except pg_errors.ForeignKeyViolation:
            # The account was deleted while it was creating.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN) from None

    def change(
        self, user_id: int, class_id: UUID, body: YogaClassChangeBody
    ) -> YogaClassBody:
        """All of the class, before the start; the seats never fewer than
        who booked already."""
        title, about = checked_title(body.title), checked_about(body.about)
        link = None if body.link is None else checked_link(body.link)
        now = self.now()
        with self.database.connect() as conn:
            self._teacher_locked(conn, user_id)
            before = self._own_before_start(conn, user_id, class_id)
            if before is None:
                raise AccountError(422, "invalid_request", CANCELLED)
            if body.starts_at != before["starts_at"]:
                check_when(body.starts_at, now)
            booked = conn.execute(
                "SELECT count(*) AS n FROM yoga_class_bookings WHERE class_id = %s",
                (class_id,),
            ).fetchone()
            assert booked is not None
            if body.seats < booked["n"]:
                raise AccountError(422, "invalid_request", SEATS_TAKEN)
            conn.execute(
                "UPDATE yoga_classes SET title = %s, about = %s, starts_at = %s,"
                " minutes = %s, level = %s, language = %s, seats = %s, link = %s,"
                " updated_at = %s WHERE id = %s",
                (
                    title,
                    about,
                    body.starts_at,
                    body.minutes,
                    body.level,
                    body.language,
                    body.seats,
                    before["link"] if link is None else link,
                    now,
                    class_id,
                ),
            )
            return _body(self._seen(conn, user_id, class_id), user_id, now)

    def cancel(self, user_id: int, class_id: UUID) -> None:
        """Cancelled before the start by its teacher, and who booked told
        (TASK-574 part B); cancelled already, it stays so and nobody is told
        again."""
        with self.database.connect() as conn:
            self._teacher_locked(conn, user_id)
            if self._own_before_start(conn, user_id, class_id) is None:
                return
            row = conn.execute(
                "UPDATE yoga_classes SET cancelled_at = %s WHERE id = %s"
                " RETURNING id, title",
                (self.now(), class_id),
            ).fetchone()
            assert row is not None
            told = _told(conn, user_id, row)
        pusher = self.pusher_of()
        if pusher is not None:
            # After the write, outside the request (Pusher.notify_all).
            pusher.notify_all(told)

    def before_account_delete(self, user_id: int) -> None:
        """Who booked a class of the account not started yet is told it is
        cancelled, before the rows go with the account. Each push reads the
        teacher's name here, while the account is still there; only the
        sending waits for the push thread. Never raises: the account is
        deleted all the same."""
        try:
            pusher = self.pusher_of()
            if pusher is None:
                return
            with self.database.connect() as conn:
                rows = conn.execute(
                    "SELECT id, title FROM yoga_classes WHERE teacher_id = %s"
                    " AND cancelled_at IS NULL AND starts_at > %s"
                    " ORDER BY starts_at, id",
                    (user_id, self.now()),
                ).fetchall()
                told = [event for row in rows for event in _told(conn, user_id, row)]
            for event in told:
                pusher.notify(event)
        except Exception:
            log.exception("yoga classes: who booked was not told of an account deleted")

    # --- Writing, who books ---

    def book(self, user_id: int, class_id: UUID) -> None:
        """A seat booked: twice is once. 409 when the class is full: its row
        is locked while the bookings are counted, so two at once for the
        last seat get one seat."""
        try:
            with self.database.connect() as conn:
                row = conn.execute(
                    "SELECT c.teacher_id, c.starts_at, c.seats, c.cancelled_at"
                    f" FROM yoga_classes c WHERE c.id = %(id)s AND {SEEN}"
                    " FOR UPDATE OF c",
                    {"id": class_id, "viewer": user_id},
                ).fetchone()
                if row is None:
                    raise AccountError(404, "http_error", NO_CLASS)
                if row["teacher_id"] == user_id:
                    raise AccountError(422, "invalid_request", TEACHER_HOLDS)
                if row["cancelled_at"] is not None:
                    raise AccountError(422, "invalid_request", CANCELLED)
                if self.now() >= row["starts_at"]:
                    raise AccountError(422, "invalid_request", BOOK_BEFORE)
                taken = conn.execute(
                    "SELECT count(*) AS n,"
                    " count(*) FILTER (WHERE user_id = %s) AS own"
                    " FROM yoga_class_bookings WHERE class_id = %s",
                    (user_id, class_id),
                ).fetchone()
                assert taken is not None
                if taken["own"]:
                    return
                if taken["n"] >= row["seats"]:
                    raise AccountError(409, "http_error", FULL)
                conn.execute(
                    "INSERT INTO yoga_class_bookings (class_id, user_id, created_at)"
                    " VALUES (%s, %s, %s)",
                    (class_id, user_id, self.now()),
                )
        except pg_errors.ForeignKeyViolation:
            # The class, or the account, was deleted meanwhile.
            raise AccountError(404, "http_error", NO_CLASS) from None

    def unbook(self, user_id: int, class_id: UUID) -> None:
        """«Cancel booking»: the seat is free again; not booked is done
        already."""
        with self.database.connect() as conn:
            self._seen(conn, user_id, class_id)
            conn.execute(
                "DELETE FROM yoga_class_bookings WHERE class_id = %s AND user_id = %s",
                (class_id, user_id),
            )


PusherOf = Callable[[], Pusher | None]


def _told(conn: Connection[DictRow], teacher_id: int, row: DictRow) -> list[PushEvent]:
    """The push of a class cancelled to each who booked it and is not kept
    apart from the teacher (follows.apart_sql)."""
    booked = conn.execute(
        "SELECT b.user_id FROM yoga_class_bookings b"
        " WHERE b.class_id = %(id)s AND b.user_id <> %(teacher)s"
        f" AND NOT {apart_sql('b.user_id', '%(teacher)s::bigint')}"
        " ORDER BY b.created_at, b.user_id",
        {"id": row["id"], "teacher": teacher_id},
    ).fetchall()
    return [
        PushEvent(
            "yoga_class_cancelled",
            teacher_id,
            int(one["user_id"]),
            text=row["title"],
            key=str(row["id"]),
            yoga_class_id=row["id"],
        )
        for one in booked
    ]


def _pusher_of(app: FastAPI) -> PusherOf:
    def pusher() -> Pusher | None:
        found: Pusher | None = getattr(app.state, "pusher", None)
        return found

    return pusher


# --- The endpoints ---


def yoga_classes_of(
    request: Request,
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> YogaClasses:
    """In the database of the accounts, on the same clock, with what the app
    of the request reads of the pictures."""
    return YogaClasses(
        accounts.database,
        accounts.now,
        reads_photo_urls(request),
        _pusher_of(request.app),
    )


Them = Annotated[YogaClasses, Depends(yoga_classes_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}
TEACHER_ONLY: dict[int | str, dict[str, Any]] = {403: {"model": ErrorBody}}
TEACHER_OWN: dict[int | str, dict[str, Any]] = {**TEACHER_ONLY, **NOT_FOUND}


def yoga_class_routes() -> APIRouter:
    router = APIRouter(tags=["yoga classes"], responses=ACCOUNT_ERRORS)

    @router.get("/yoga-classes")
    def upcoming(classes: Them, user: Me) -> YogaClassesBody:
        return classes.upcoming(user.id)

    @router.post("/yoga-classes", status_code=201, responses=TEACHER_ONLY)
    def create(body: YogaClassRequestBody, classes: Them, user: Me) -> YogaClassBody:
        return classes.create(user.id, body)

    @router.get("/yoga-classes/{class_id}", responses=NOT_FOUND)
    def get(class_id: UUID, classes: Them, user: Me) -> YogaClassBody:
        return classes.get(user.id, class_id)

    @router.put("/yoga-classes/{class_id}", responses=TEACHER_OWN)
    def change(
        class_id: UUID, body: YogaClassChangeBody, classes: Them, user: Me
    ) -> YogaClassBody:
        return classes.change(user.id, class_id, body)

    @router.delete("/yoga-classes/{class_id}", status_code=204, responses=TEACHER_OWN)
    def cancel(class_id: UUID, classes: Them, user: Me) -> Response:
        classes.cancel(user.id, class_id)
        return Response(status_code=204)

    @router.put(
        "/yoga-classes/{class_id}/booking", status_code=204, responses=NOT_FOUND
    )
    def book(class_id: UUID, classes: Them, user: Me) -> Response:
        classes.book(user.id, class_id)
        return Response(status_code=204)

    @router.delete(
        "/yoga-classes/{class_id}/booking", status_code=204, responses=NOT_FOUND
    )
    def unbook(class_id: UUID, classes: Them, user: Me) -> Response:
        classes.unbook(user.id, class_id)
        return Response(status_code=204)

    @router.get("/yoga-classes/{class_id}/bookings", responses=NOT_FOUND)
    def bookings(class_id: UUID, classes: Them, user: Me) -> YogaClassBookingsBody:
        return classes.bookings(user.id, class_id)

    @router.get("/me/yoga-classes")
    def mine(classes: Them, user: Me) -> MyYogaClassesBody:
        return classes.mine(user.id)

    @router.get("/me/yoga-teacher")
    def teacher(classes: Them, user: Me) -> YogaTeacherMeBody:
        return classes.teacher(user.id)

    return router


def install_yoga_classes(app: FastAPI) -> None:
    """The yoga classes of the teachers; after install_accounts. Without a
    database the endpoints answer 503. An account deleted takes its classes
    and bookings (ON DELETE CASCADE), after who booked one not started yet
    is told (before_account_delete); the pusher is read when it is needed,
    so install_push may come before or after."""
    accounts: Accounts | None = getattr(app.state, "accounts", None)
    if accounts is not None:
        classes = YogaClasses(accounts.database, accounts.now, False, _pusher_of(app))
        app.state.before_account_delete.append(classes.before_account_delete)
    app.include_router(yoga_class_routes())
