"""The safety check-in (TASK-597 part A1, ADR-0463, docs/API.md, «Safety
check-in»): who goes out alone with a live share chooses a back-by time and
up to three contacts; if the activity is not ended in time, or the phone
does not move for STILL_AFTER, the server asks «Are you OK?», and without an
answer in ANSWER_WITHIN it warns the contacts.

The contacts an account keeps: GET, POST, DELETE /me/safety-contacts. A
person on MuW (by public_id, one the account follows or has a conversation
with; never across a block), or an email address typed by hand. An
address that asked never to receive these emails (email_stops) is refused.

PUT /me/live-shares/{id}/checkin arms a check-in on a share of the account
that has a map, POST …/checkin/ok is «I'm OK» (or «+30 min»), DELETE
…/checkin is «I've arrived». The end of the share ends it too.

SafetyRound, every ROUND_EVERY_S in a thread of its own, moves each
check-in on, one state at a time with `UPDATE … WHERE state = …`, so two
rounds at once, or a round after a restart, never ask or warn twice:

- armed → asking: the back-by time passed (`late`), or no point further
  than STILL_RADIUS_M from the last one for STILL_AFTER since the start or
  the last «I'm OK» (`still`; a phone that sends nothing is still too).
  The owner gets the push «safety_check».
- asking → alerted, ANSWER_WITHIN later, while the share has not ended: a
  new token of 128 bits, kept only as its SHA-256, for the contacts' own
  link (`https://getmuw.app/live/#c.<token>`); the contacts of the
  check-in, and only they, keep the share ALERT_LINK_LIFE after the warning
  (part A3b: for everyone else it ends when it would have, its expires_at
  untouched; live_shares.contacts_until_sql). The people on MuW may now open the
  share in the app (live_share_recipients), get it in the chat when the
  conversation is open, and the push «safety_alert»; the email addresses
  get a letter from the mailer, when the server has one (part A2). The
  warning is sent until `alert_sent_at` is written: a round stopped half
  way sends it again RESEND_AFTER later, with a new token; so does one that
  reached nobody, until the last try writes an error in the log.
- alerted → ok: «I'm OK» after a warning; the contacts are told
  («safety_ok»).
- alerted → ended: the owner stopped or finished the share before «I'm
  OK», or ALERT_LINK_LIFE passed since the warning (_warning_over). A share
  that only expired is no end: its contacts keep their window.

«I'm OK» or «I've arrived» after a warning, or the end of the warning,
close the contacts' link: the contacts lose the share (its points go with
the next sweep, if it expired), and the people the warning gave the share
lose it. A check-in
warned once is never armed again on the same share.

GET /live/checkin?t=<token>&after=<seq> is the page the contacts open,
without the API key (access.OPEN_PATHS): the share as GET /live shows it,
and why they were warned. It shows nothing GET /live does not: no contact,
no address, no position but the share's. After «I'm OK» only why and when,
no position; once the share finished, no position either. An unknown
token, an expired one and a share stopped or expired answer the same. The
log never writes a position (ADR-0092) nor an address.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import logging
import math
import secrets
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta
from functools import partial
from typing import Annotated, Any, Literal, Protocol
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from psycopg.rows import DictRow
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from shaperoute_api.access import RateLimiter, refuse
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    MAX_EMAIL_LENGTH,
    USER_COLUMNS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.follows import (
    PersonBody,
    _person,
    apart_sql,
    follows_sql,
    person_columns,
)
from shaperoute_api.live_shares import (
    CONTACTS_WINDOW,
    LIVE_PAGE,
    SHARE_COLUMNS,
    SHARE_ENDED,
    TOKEN_BYTES,
    TOKEN_PATTERN,
    TOO_MANY_VIEWS,
    UNKNOWN_SHARE,
    VIEW_HEADERS,
    LiveShares,
    LiveShareSendBody,
    LiveViewBody,
    _ended,
    _status,
    _view,
    token_hash,
)
from shaperoute_api.notification_list import record_line
from shaperoute_api.push import Language, Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.sports import API_SPORTS

log = logging.getLogger(__name__)

# The switch on the server: off, the routes are not there (404), the round
# does not run, and the contacts' page answers as for an unknown link. On
# only with the user's yes, after the questions of tasks/TASK-597.md for
# part C (does a contact accept once?): until then nobody may warn a person
# who never agreed. The tests turn it on.
SWITCHED_ON = False

# The user's choices of 2026-12-08 (tasks/TASK-597.md, choices 1 and 2).
STILL_AFTER = timedelta(minutes=20)
ANSWER_WITHIN = timedelta(minutes=5)
MAX_CONTACTS = 3
# Within this of the last point, the phone has not moved: a GPS at rest
# wanders by some metres.
STILL_RADIUS_M = 50.0
# «I'm OK» to a late back-by time gives this much more.
SNOOZE = timedelta(minutes=30)
MAX_EXTEND_MIN = 120
ALERT_LINK_LIFE = CONTACTS_WINDOW
MAX_SAVED_CONTACTS = 10
# New addresses an account may add in a day (rows of safety_notices, one
# per address tried, the stopped ones too): each «… added you» and each
# question «did this address stop?» costs one.
NEW_ADDRESSES_PER_DAY = 5
ROUND_EVERY_S = 60.0
# The check-ins one round reads at most: the rest wait for the next.
ROUND_LIMIT = 500
# A warning not marked sent this long after it began is sent again, at
# most this many times in all.
RESEND_AFTER = timedelta(minutes=2)
MAX_ALERT_TRIES = 10
# Arming, per account: the app arms once per activity.
MAX_ARMS_PER_MINUTE = 10
# Adding contacts, per account: the 422 of an address that stopped these
# emails says so (the user's choice of 2026-12-10), so nobody may try many
# addresses to learn which stopped.
MAX_ADDS_PER_HOUR = 20
# «Send the invite again», per account, every tap counted: one that failed
# gives back its slot of the day and the address's.
MAX_INVITES_PER_HOUR = 20
# «No contacts left», told to who is out at most this many times for one
# check-in: a contact who comes and goes does not ring their phone all day.
MAX_ALONE_TELLS = 10
# The points read to find when the phone last moved: half an hour at one
# every 5 s, more than STILL_AFTER.
STILL_POINTS = 400
# The activities whose live share has no map: nothing to send a contact.
# The registry's: the sports saved without a track.
NO_MAP_ACTIVITIES = frozenset(s.activity for s in API_SPORTS if s.trackless)
# The sports of a court or a field: within STILL_RADIUS_M for long, as a
# player is, without being still. Only the back-by time counts for them.
NO_STILL_ACTIVITIES = frozenset(
    {"tennis", "padel", "basketball", "futsal", "football", "golf"}
)
# The back-by time is at least this before the share ends: time to ask and
# to warn while the share is still there.
END_MARGIN = timedelta(minutes=10)
# «Are you OK?» tried this many times without leaving (one a round), then
# asked all the same: the contacts are warned ANSWER_WITHIN later.
MAX_ASK_TRIES = 3
# «… is OK» by email tried this many times (one a round), then logged.
MAX_OK_TRIES = 10
# … one every OK_RETRY_AFTER: ten tries cover about an hour.
OK_RETRY_AFTER = timedelta(minutes=6)
# Warnings one mailbox gets in a day, whoever warns (the user's choice of
# 2026-12-12); «… is OK» after a warning that left is never held back.
MAX_WARNINGS_PER_ADDRESS = 3
# The contacts' link: the page's address, then this, then the token.
ALERT_PREFIX = "c."

UNKNOWN_CONTACT = "No safety contact with this id."
UNKNOWN_PERSON = "Choose someone you follow or you write with."
EMAIL_STOPPED = "This address asked not to receive these emails."
TOO_MANY_CONTACTS = f"At most {MAX_SAVED_CONTACTS} safety contacts."
TOO_MANY_NEW = f"At most {NEW_ADDRESSES_PER_DAY} new email addresses a day."
NO_CHECKIN = "This live share has no safety check-in."
NO_MAP = "A safety check-in needs a live share with a map."
BAD_BACK_BY = (
    "The back-by time is after now and at least 10 minutes before the live"
    " share ends."
)
NO_PUSH = "Turn on notifications: «Are you OK?» comes before your contacts are warned."
NO_EMAILS = "Safety contacts by email are not available yet."
CONTACT_PENDING = "This contact has not accepted yet: choose another one."
UNKNOWN_REQUEST = "No safety request with this id."
CONTACT_STOPPED = "This contact asked not to receive MuW emails: choose another one."
CONTACT_LEFT = "This person is no longer your safety contact: choose another one."
NOT_WAITING = "Only an email contact that has not accepted yet can be invited again."
# One answer for every invite refused for now, whatever the reason: that the
# address was written to today would say that others chose it.
INVITE_LATER = "This invite cannot be sent again now: try again tomorrow."
NOT_INVITED = "The invite did not leave: try again."
ALREADY_ALERTED = "Your contacts were already warned for this live share."
TOO_MANY_ARMS = "Too many check-ins armed: wait a minute."
TOO_MANY_ADDS = "Too many safety contacts added: try again later."
ONE_OF_THE_TWO = "Give either a person's public_id or an email address."

CheckinState = Literal["armed", "asking", "alerted", "ok", "ended"]
Reason = Literal["late", "still"]


# Gmail's domains, one mailbox, whose dots in the local part mean nothing
# (decided by the agent on the user's delegation, ADR-0463, review of
# #2302): only for the key, never for the address written to.
GMAIL_DOMAINS = ("gmail.com", "googlemail.com")


def email_key(email: str) -> str:
    """The mailbox of an address: in lower case and without a «+tag»,
    since anna+1@… and anna@… reach the same one; at Gmail, without the
    dots of the local part either."""
    local, _, domain = email.strip().lower().partition("@")
    local = local.split("+", 1)[0]
    if domain in GMAIL_DOMAINS:
        return f"{local.replace('.', '')}@gmail.com"
    return f"{local}@{domain}"


def email_hash(email: str) -> bytes:
    """As email_stops keeps an address: the SHA-256 of its mailbox."""
    return hashlib.sha256(email_key(email).encode()).digest()


def email_key_sql(column: str) -> str:
    """email_key in SQL, of the column `column`."""
    plain = f"regexp_replace(lower({column}), '\\+[^@]*@', '@')"
    return (
        f"(CASE WHEN split_part({plain}, '@', 2) IN ('gmail.com', 'googlemail.com')"
        f" THEN replace(split_part({plain}, '@', 1), '.', '') || '@gmail.com'"
        f" ELSE {plain} END)"
    )


def email_hash_sql(column: str) -> str:
    """email_hash in SQL, of the column `column`."""
    return f"sha256(convert_to({email_key_sql(column)}, 'UTF8'))"


def stopped_sql(column: str) -> str:
    """Whether the address in `column` asked not to get these emails."""
    return (
        f"({column} IS NOT NULL AND EXISTS (SELECT 1 FROM email_stops e"
        f" WHERE e.email_hash = {email_hash_sql(column)}))"
    )


# Plain addresses only: letters, digits and . _ % + - before the @, a
# domain of ASCII labels after it (G1 of the review of #2265: no lookalike
# spellings of one mailbox).
SAFETY_EMAIL_PATTERN = (
    r"^[a-z0-9._%-][a-z0-9._%+-]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?"
    r"(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$"
)


# --- The bodies ---


class SafetyContactRequestBody(BaseModel):
    """POST /me/safety-contacts: fixtures/safety-contact-request.json. One
    of the two."""

    model_config = ConfigDict(extra="forbid")

    public_id: UUID | None = None
    email: str | None = Field(
        default=None, max_length=MAX_EMAIL_LENGTH, pattern=SAFETY_EMAIL_PATTERN
    )

    @model_validator(mode="before")
    @classmethod
    def plain_email(cls, value: Any) -> Any:
        if isinstance(value, dict) and isinstance(value.get("email"), str):
            return {**value, "email": value["email"].strip().lower()}
        return value

    @model_validator(mode="after")
    def one_of_the_two(self) -> SafetyContactRequestBody:
        if (self.public_id is None) == (self.email is None):
            raise ValueError(ONE_OF_THE_TWO)
        return self


ContactState = Literal["ok", "pending", "stopped", "left"]
# What became of an invite sent again.
InviteOutcome = Literal["sent", "too_soon", "failed"]


class SafetyContactBody(BaseModel):
    """A contact the account keeps: `person` for someone on MuW, `email`
    otherwise. Only its owner ever reads it."""

    id: str
    person: PersonBody | None = None
    email: str | None = None
    state: ContactState = "ok"
    """`pending`: not accepted yet (part A4); `stopped`: the address asked
    not to get MuW's emails since it was saved. Neither can be chosen (the
    user's choices of 2026-12-12)."""


class SafetyCheckinContactBody(SafetyContactBody):
    """A contact of a check-in: its place in it, and whether the warning
    left for it, a push to a phone or the letter."""

    told: bool = False


class SafetyContactsBody(BaseModel):
    """GET /me/safety-contacts: fixtures/safety-contacts.json."""

    contacts: list[SafetyContactBody]


class SafetyCheckinRequestBody(BaseModel):
    """PUT /me/live-shares/{id}/checkin: fixtures/safety-checkin-request.json."""

    model_config = ConfigDict(extra="forbid")

    back_by: AwareDatetime
    utc_offset_min: int = Field(ge=-840, le=840)
    """The phone's, now: the times in the texts are in its hours."""
    language: Language
    """The app's, for the letters to the contacts by email."""
    contacts: list[UUID] = Field(min_length=1, max_length=MAX_CONTACTS)
    """Ids of the account's safety contacts."""


class SafetyOkRequestBody(BaseModel):
    """POST /me/live-shares/{id}/checkin/ok: «I'm OK», with «+30 min» as
    `extend_min`, asked already or not."""

    model_config = ConfigDict(extra="forbid")

    extend_min: int = Field(default=0, ge=0, le=MAX_EXTEND_MIN)


class SafetyCheckinBody(BaseModel):
    """A check-in as its owner sees it: fixtures/safety-checkin.json. Its
    `contacts` are the copies made when it was armed: their `id` is their
    place, "1" to "3", not a saved contact's."""

    state: CheckinState
    back_by: datetime
    reason: Reason | None
    """Why «Are you OK?» was asked, while asking or alerted."""
    asked_at: datetime | None
    alerted_at: datetime | None
    contacts: list[SafetyCheckinContactBody]


class SafetyAlertBody(BaseModel):
    """Why the contacts were warned, as the page tells it."""

    username: str
    reason: Reason
    back_by: datetime
    still_since: datetime | None
    """For `still`: since when the phone has not moved."""
    alerted_at: datetime
    ok_at: datetime | None
    """When the owner said «I'm OK»: the page says so."""
    ok_by: Literal["ok", "arrived"] | None = None
    """What ended it: «I'm OK», or «I've arrived», which has its own words."""


class SafetyLiveViewBody(BaseModel):
    """GET /live/checkin: fixtures/safety-live-view.json. For a token
    unknown or expired, `live` has only `status` and `alert` is null."""

    live: LiveViewBody
    alert: SafetyAlertBody | None


# --- What goes to the contacts by email (part A2) ---


@dataclass(frozen=True)
class SafetyLetter:
    """A letter to the contacts by email: `alert` when they are warned,
    `ok` when the owner said «I'm OK». Times are already in the owner's
    hours ("18:30"); `url` is the contacts' link, for `alert`."""

    kind: Literal["alert", "ok"]
    share_id: UUID
    owner_id: int
    username: str
    activity: str
    language: str
    reason: Reason
    time: str
    url: str | None
    emails: tuple[str, ...]
    # For `alert`: the time of the last point, in the owner's hours.
    last: str = ""
    # For `ok`: «I've arrived» rather than «I'm OK».
    arrived: bool = False


class SafetyMailer(Protocol):
    """What sends the emails (safety_email.py, part A2); the address is
    never logged."""

    def invite(self, owner_id: int, email: str, contact_id: str) -> InviteOutcome:
        """The same email again, with a new «Accept» link: whether it left."""

    def added(self, owner_id: int, email: str, contact_id: str) -> None:
        """The one email to an address just saved as a contact, with its
        link to accept (part A4): returns at once, never raises."""

    def warn(
        self, letter: SafetyLetter, on_taken: Callable[[str], None] | None = None
    ) -> tuple[str, ...]:
        """The letter to the contacts by email, sent before it returns: the
        addresses that took it, each told to `on_taken` as soon as it did
        (the round sends it again to the others)."""


# The purpose of the contacts' links in the HMAC: the links «Don't send me
# these emails» use the same secret with another (safety_email.py), and one
# never stands for the other.
ALERT_PURPOSE = b"safety-alert-link"


def alert_token(secret: bytes, share_id: UUID, alerted_at: datetime) -> str:
    """The contacts' link of one warning: 128 bits of an HMAC of the share
    and of the warning's time, as many characters as a live share's token."""
    message = (
        ALERT_PURPOSE + b":" + share_id.bytes + b":" + alerted_at.isoformat().encode()
    )
    digest = hmac.new(secret, message, hashlib.sha256).digest()[:TOKEN_BYTES]
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


# --- On a plane, in metres ---


def distance_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Between two (lat, lon), over the sphere."""
    lat_a, lon_a, lat_b, lon_b = map(math.radians, (*a, *b))
    h = (
        math.sin((lat_b - lat_a) / 2) ** 2
        + math.cos(lat_a) * math.cos(lat_b) * math.sin((lon_b - lon_a) / 2) ** 2
    )
    return 2 * 6_371_000.0 * math.asin(min(1.0, math.sqrt(h)))


def still_since(points: list[DictRow], start: datetime) -> datetime:
    """Since when the phone has been within STILL_RADIUS_M of its last
    point: the time of the first point of that last stretch. `points` are
    the latest, newest first, with `lat`, `lon`, `at`. No point at all: the
    start. All of them near: the oldest read, as far back as is known."""
    if not points:
        return start
    last = (points[0]["lat"], points[0]["lon"])
    since: datetime = points[0]["at"]
    for point in points:
        if distance_m(last, (point["lat"], point["lon"])) > STILL_RADIUS_M:
            return since
        since = point["at"]
    return since


def clock_text(at: datetime, offset_min: int) -> str:
    """«18:30»: `at` in the hours of a phone `offset_min` from UTC."""
    local = at + timedelta(minutes=offset_min)
    return f"{local.hour:02d}:{local.minute:02d}"


# --- In the SQL ---

CHECKIN_FIELDS = (
    "share_id",
    "back_by",
    "utc_offset_min",
    "language",
    "state",
    "reason",
    "quiet_from",
    "still_since",
    "asked_at",
    "alerted_at",
    "ok_at",
    "ok_by",
)
CHECKIN_COLUMNS = ", ".join(f"c.{name}" for name in CHECKIN_FIELDS)
CHECKIN_RETURNING = ", ".join(CHECKIN_FIELDS)

# The other people an account may keep as a contact: not kept apart, and
# followed by it or in a conversation with it (tasks/TASK-597.md).
RELATED_SQL = (
    "NOT "
    + apart_sql("%(me)s", "u.id")
    + " AND ("
    + follows_sql("%(me)s", "u.id")
    + " OR EXISTS (SELECT 1 FROM conversations conv"
    " WHERE conv.low_id = least(%(me)s::bigint, u.id)"
    " AND conv.high_id = greatest(%(me)s::bigint, u.id)))"
)

CONTACT_SQL = (
    "SELECT sc.id, sc.email, sc.contact_user_id, sc.created_at,"
    " sc.accepted_at, sc.declined_at,"
    f" {stopped_sql('sc.email')} AS stopped,"
    f" {person_columns(True)}"
    " FROM safety_contacts sc"
    " LEFT JOIN users u ON u.id = sc.contact_user_id"
    " LEFT JOIN profile_photos p ON p.user_id = u.id"
)


def _contact(row: DictRow) -> SafetyContactBody:
    """A saved contact. A person who declined reads as pending, as one who
    has not answered: nothing tells the owner. One who accepted and then
    stopped being a contact reads as left (the user's choice of
    2026-12-25): nobody counts on who will not be warned."""
    state: ContactState = "ok"
    if row["accepted_at"] is None:
        state = "pending"
    elif row["declined_at"] is not None:
        state = "left"
    if row["contact_user_id"] is None:
        if row["stopped"]:
            state = "stopped"
        return SafetyContactBody(id=str(row["id"]), email=row["email"], state=state)
    return SafetyContactBody(id=str(row["id"]), person=_person(row), state=state)


class SafetyRequestBody(BaseModel):
    """Someone who asked the account to be their safety contact."""

    id: str
    person: PersonBody
    asked_at: datetime


class SafetyRequestsBody(BaseModel):
    """GET /me/safety-requests: fixtures/safety-requests.json. `requests`
    wait for an answer; `accepted` are the people the account is a safety
    contact of, until it declines."""

    requests: list[SafetyRequestBody]
    accepted: list[SafetyRequestBody]


@dataclass
class SafetyCheckins:
    """The safety check-ins, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    pusher: Callable[[], Pusher | None] = lambda: None
    mailer: Callable[[], SafetyMailer | None] = lambda: None
    # The secret of the contacts' links, with the emails on (part A2).
    link_secret: Callable[[], bytes | None] = lambda: None

    # --- The contacts ---

    def contacts(self, owner_id: int) -> SafetyContactsBody:
        with self.database.connect() as conn:
            rows = conn.execute(
                CONTACT_SQL + " WHERE sc.owner_id = %(me)s AND sc.removed_at IS NULL"
                " AND (sc.contact_user_id IS NULL OR NOT "
                + apart_sql("%(me)s", "u.id")
                + ") ORDER BY sc.created_at, sc.id",
                {"me": owner_id},
            ).fetchall()
        return SafetyContactsBody(contacts=[_contact(row) for row in rows])

    def add(
        self, owner_id: int, body: SafetyContactRequestBody
    ) -> tuple[SafetyContactBody, bool]:
        """The contact, and whether it is new: saved twice, saved once. A
        person who left may be asked again, once for each yes; one who
        declined never is, and the owner sees them waiting as anybody. 404
        for a person who is not one of the account's people, 422 for an
        address that stopped these emails or past MAX_SAVED_CONTACTS, 429
        past NEW_ADDRESSES_PER_DAY. For an address, the room is checked
        first and a slot of the day is taken before the stop is: each try
        costs one, so the stops cannot be read address after address."""
        now = self.now()
        with self.database.connect() as conn:
            # One account's contacts change one request at a time. Not FOR
            # UPDATE: two people who add each other would wait for each other,
            # each new row checking the other's account.
            _lock_account(conn, owner_id)
            person_id: int | None = None
            stopped = False
            asks = True
            key = "request"
            if body.public_id is not None:
                person = conn.execute(
                    f"SELECT u.id FROM users u WHERE u.public_id = %(public)s"
                    f" AND u.id <> %(me)s AND {RELATED_SQL}",
                    {"public": body.public_id, "me": owner_id},
                ).fetchone()
                if person is None:
                    raise HTTPException(404, UNKNOWN_PERSON)
                person_id = person["id"]
                found = conn.execute(
                    "SELECT id, accepted_at, declined_at, removed_at"
                    " FROM safety_contacts"
                    " WHERE owner_id = %s AND contact_user_id = %s FOR UPDATE",
                    (owner_id, person_id),
                ).fetchone()
            else:
                assert body.email is not None
                if self.mailer() is None:
                    # The letters could not leave: not saved, so nobody
                    # counts on an address that would never be written to.
                    raise AccountError(422, "invalid_request", NO_EMAILS)
                # One mailbox, one contact: anna@… and anna+run@… are one.
                found = conn.execute(
                    "SELECT id FROM safety_contacts WHERE owner_id = %s"
                    f" AND email IS NOT NULL AND {email_hash_sql('email')} = %s"
                    " ORDER BY created_at, id LIMIT 1",
                    (owner_id, email_hash(body.email)),
                ).fetchone()
                if found is None and self._address_refused(conn, owner_id, body, now):
                    stopped = True
            if found is None and not stopped:
                _room(conn, owner_id)
                found = conn.execute(
                    "INSERT INTO safety_contacts"
                    " (owner_id, contact_user_id, email, created_at)"
                    " VALUES (%s, %s, %s, %s) RETURNING id",
                    (
                        owner_id,
                        person_id,
                        body.email,
                        now,
                    ),
                ).fetchone()
                new = True
            elif person_id is not None and found["removed_at"] is not None:
                # Declined, then removed by the owner: back in the list,
                # answered as a new one, and nobody is asked. With a new id,
                # as a new one has: the same id again would tell the no.
                _room(conn, owner_id)
                found = conn.execute(
                    "UPDATE safety_contacts SET removed_at = NULL, created_at = %s,"
                    " id = gen_random_uuid() WHERE id = %s RETURNING id",
                    (now, found["id"]),
                ).fetchone()
                new, asks = True, False
            elif (
                person_id is not None
                and found["accepted_at"] is not None
                and found["declined_at"] is not None
            ):
                # Left: asked again, as if for the first time.
                conn.execute(
                    "UPDATE safety_contacts SET accepted_at = NULL,"
                    " declined_at = NULL, created_at = %s WHERE id = %s",
                    (now, found["id"]),
                )
                new = True
                # One ring for each yes given and taken back: with the first
                # request's key they would hear nothing the same day.
                key = f"request|{found['accepted_at'].isoformat()}"
            else:
                new = False
            row = (
                None
                if found is None
                else conn.execute(
                    CONTACT_SQL + " WHERE sc.id = %s", (found["id"],)
                ).fetchone()
            )
        # After the commit: the slot of the day stays taken.
        if stopped:
            raise AccountError(422, "invalid_request", EMAIL_STOPPED)
        assert row is not None
        mailer = self.mailer()
        if new and body.email is not None and mailer is not None:
            mailer.added(owner_id, body.email, str(row["id"]))
        if new and asks and person_id is not None:
            # «… asks you to be a safety contact»: in the bell too. One key
            # for the pair, not the row's: removing and adding again (a new
            # row) neither rings again within the pusher's day nor adds a
            # second line to the bell (review of #2361, a). After the
            # answer, all of it: the time it takes would tell who is asked
            # from who declined before.
            pusher = self.pusher()
            if pusher is not None:
                pusher.notify_all(
                    [PushEvent("safety_request", owner_id, person_id, key=key)]
                )
        return _contact(row), new

    def _address_refused(
        self, conn: Any, owner_id: int, body: SafetyContactRequestBody, now: datetime
    ) -> bool:
        """For a new address: 422 without room, 429 past the day's slots;
        else a slot taken (safety_notices), and whether the address stopped
        these emails."""
        assert body.email is not None
        _room(conn, owner_id)
        _take_slot(conn, owner_id, now)
        stopped = conn.execute(
            "SELECT 1 FROM email_stops WHERE email_hash = %s",
            (email_hash(body.email),),
        ).fetchone()
        return stopped is not None

    def remove(self, owner_id: int, contact_id: str) -> None:
        """Gone from the list. A check-in under way keeps its copy, but
        warns only who still is a contact who said yes (part A4: the copy
        never stands for a yes); who it warned already loses the share now
        and still gets its «… is OK». The link of an address warned works
        until the warning's own end: it is one for all of them."""
        wanted = _uuid(contact_id, UNKNOWN_CONTACT)
        with self.database.connect() as conn:
            contact = conn.execute(
                "SELECT contact_user_id FROM safety_contacts WHERE id = %s"
                " AND owner_id = %s AND removed_at IS NULL",
                (wanted, owner_id),
            ).fetchone()
            if contact is None:
                raise HTTPException(404, UNKNOWN_CONTACT)
            shares = _lock_shares(conn, owner_id, contact["contact_user_id"])
            row = conn.execute(
                "SELECT accepted_at, declined_at FROM safety_contacts"
                " WHERE id = %s AND removed_at IS NULL FOR UPDATE",
                (wanted,),
            ).fetchone()
            if row is None:
                raise HTTPException(404, UNKNOWN_CONTACT)
            if row["declined_at"] is not None and row["accepted_at"] is None:
                # Who declined is not asked again: the row stays, unseen.
                conn.execute(
                    "UPDATE safety_contacts SET removed_at = %s WHERE id = %s",
                    (self.now(), wanted),
                )
            else:
                conn.execute("DELETE FROM safety_contacts WHERE id = %s", (wanted,))
            for share_id in shares:
                _take_back(conn, share_id, left_only=True)

    def invite(self, owner_id: int, contact_id: str) -> None:
        """«Send the invite again»: the «… added you» email to an address
        that has not accepted, its link being good for some days only. Each
        costs a slot of the day, as a new address does, given back if the
        email did not leave; 429 past them, or when the address was written
        to enough today, with the same words (INVITE_LATER)."""
        wanted = _uuid(contact_id, UNKNOWN_CONTACT)
        now = self.now()
        mailer = self.mailer()
        with self.database.connect() as conn:
            _lock_account(conn, owner_id)
            row = conn.execute(
                f"SELECT sc.email, sc.accepted_at, {stopped_sql('sc.email')} AS stopped"
                " FROM safety_contacts sc WHERE sc.id = %s AND sc.owner_id = %s"
                " AND sc.removed_at IS NULL",
                (wanted, owner_id),
            ).fetchone()
            if row is None:
                raise HTTPException(404, UNKNOWN_CONTACT)
            if row["email"] is None or row["accepted_at"] is not None:
                raise AccountError(422, "invalid_request", NOT_WAITING)
            if row["stopped"]:
                raise AccountError(422, "invalid_request", EMAIL_STOPPED)
            if mailer is None:
                raise AccountError(422, "invalid_request", NO_EMAILS)
            _take_slot(conn, owner_id, now, INVITE_LATER)
        outcome = mailer.invite(owner_id, row["email"], str(wanted))
        if outcome == "sent":
            return
        with self.database.connect() as conn:
            _give_slot_back(conn, owner_id, now)
        if outcome == "too_soon":
            raise AccountError(429, "too_many_requests", INVITE_LATER, 3600)
        raise HTTPException(502, NOT_INVITED)

    # --- The requests, as the contact sees them ---

    def requests(self, me: int) -> SafetyRequestsBody:
        """Who asked the account to be their safety contact, waiting for an
        answer or answered yes; nobody kept apart."""
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT sc.id AS request_id, sc.created_at AS asked_at,"
                f" sc.accepted_at, {person_columns(True)}"
                " FROM safety_contacts sc JOIN users u ON u.id = sc.owner_id"
                " LEFT JOIN profile_photos p ON p.user_id = u.id"
                " WHERE sc.contact_user_id = %(me)s AND sc.declined_at IS NULL"
                f" AND NOT {apart_sql('%(me)s', 'u.id')}"
                " ORDER BY sc.created_at, sc.id",
                {"me": me},
            ).fetchall()
        waiting: list[SafetyRequestBody] = []
        accepted: list[SafetyRequestBody] = []
        for r in rows:
            (waiting if r["accepted_at"] is None else accepted).append(
                SafetyRequestBody(
                    id=str(r["request_id"]), person=_person(r), asked_at=r["asked_at"]
                )
            )
        return SafetyRequestsBody(requests=waiting, accepted=accepted)

    def answer(self, me: int, request_id: str, accept: bool) -> None:
        """«Accept» or «Decline»: the same answer again is the same. A
        «Decline» after a yes is «Stop being a contact» (the user's choice
        of 2026-12-25): who was warned loses the share at once. An «Accept»
        after a no, or a request not the account's, 404. No push and no
        line of the bell tells the owner."""
        wanted = _uuid(request_id, UNKNOWN_REQUEST)
        now = self.now()
        with self.database.connect() as conn:
            asked = conn.execute(
                "SELECT owner_id FROM safety_contacts"
                " WHERE id = %s AND contact_user_id = %s",
                (wanted, me),
            ).fetchone()
            if asked is None:
                raise HTTPException(404, UNKNOWN_REQUEST)
            shares = [] if accept else _lock_shares(conn, asked["owner_id"], me)
            row = conn.execute(
                "SELECT accepted_at, declined_at FROM safety_contacts"
                " WHERE id = %s FOR UPDATE",
                (wanted,),
            ).fetchone()
            if row is None or (accept and row["declined_at"] is not None):
                raise HTTPException(404, UNKNOWN_REQUEST)
            column = "accepted_at" if accept else "declined_at"
            if row[column] is not None:
                return
            conn.execute(
                f"UPDATE safety_contacts SET {column} = %s WHERE id = %s",
                (now, wanted),
            )
            for share_id in shares:
                _take_back(conn, share_id, left_only=True)

    # --- The check-in, from the app ---

    def arm(
        self, owner_id: int, share_id: str, body: SafetyCheckinRequestBody
    ) -> SafetyCheckinBody:
        """Armed, or armed again with a new time and contacts; 409 once the
        contacts were warned, 410 for a share that ended, 422 for a share
        with no map or a time out of the share's life."""
        now = self.now()
        with self.database.connect() as conn:
            share = _owned(conn, owner_id, share_id)
            if _ended(share, now):
                raise HTTPException(410, SHARE_ENDED)
            if (
                share["pool_length_m"] is not None
                or share["activity"] in NO_MAP_ACTIVITIES
            ):
                raise AccountError(422, "invalid_request", NO_MAP)
            if not now < body.back_by <= share["expires_at"] - END_MARGIN:
                raise AccountError(422, "invalid_request", BAD_BACK_BY)
            # «Are you OK?» is a push: without one, the contacts would be
            # warned without asking first (the user's choice of 2026-12-12).
            reachable = conn.execute(
                "SELECT u.notify_push AND EXISTS (SELECT 1 FROM push_tokens t"
                " WHERE t.user_id = u.id) AS ok FROM users u WHERE u.id = %s",
                (owner_id,),
            ).fetchone()
            if reachable is None or not reachable["ok"]:
                raise AccountError(422, "invalid_request", NO_PUSH)
            wanted = list(dict.fromkeys(body.contacts))
            chosen = conn.execute(
                "SELECT sc.id, sc.contact_user_id, sc.email, sc.accepted_at,"
                " sc.declined_at,"
                f" {stopped_sql('sc.email')} AS stopped FROM safety_contacts sc"
                " LEFT JOIN users u ON u.id = sc.contact_user_id"
                " WHERE sc.owner_id = %(me)s AND sc.id = ANY(%(ids)s)"
                " AND sc.removed_at IS NULL"
                " AND (sc.contact_user_id IS NULL OR NOT "
                + apart_sql("%(me)s", "u.id")
                + ")",
                {"me": owner_id, "ids": wanted},
            ).fetchall()
            if len(chosen) != len(wanted):
                raise HTTPException(404, UNKNOWN_CONTACT)
            if any(row["stopped"] for row in chosen):
                raise AccountError(422, "invalid_request", CONTACT_STOPPED)
            # Never a contact who did not say yes (the user's choice of
            # 2026-12-12).
            if any(row["accepted_at"] is None for row in chosen):
                raise AccountError(422, "invalid_request", CONTACT_PENDING)
            if any(row["declined_at"] is not None for row in chosen):
                raise AccountError(422, "invalid_request", CONTACT_LEFT)
            # The emails turned off since the address was saved: it would
            # never be written to (as in add).
            if self.mailer() is None and any(row["email"] for row in chosen):
                raise AccountError(422, "invalid_request", NO_EMAILS)
            before = conn.execute(
                "SELECT alerted_at FROM safety_checkins WHERE share_id = %s"
                " FOR UPDATE",
                (share["id"],),
            ).fetchone()
            # Warned once, never again on this share: the warning's link and
            # its push are one per share.
            if before is not None and before["alerted_at"] is not None:
                raise HTTPException(409, ALREADY_ALERTED)
            conn.execute(
                "INSERT INTO safety_checkins (share_id, back_by, utc_offset_min,"
                " language, state, reason, quiet_from, still_since, asked_at,"
                " armed_at, updated_at)"
                " VALUES (%s, %s, %s, %s, 'armed', NULL, %s, NULL, NULL, %s, %s)"
                " ON CONFLICT (share_id) DO UPDATE SET back_by = EXCLUDED.back_by,"
                " utc_offset_min = EXCLUDED.utc_offset_min,"
                " language = EXCLUDED.language, state = 'armed', reason = NULL,"
                " quiet_from = EXCLUDED.quiet_from, still_since = NULL,"
                " asked_at = NULL, ask_tries = 0, alone_told_at = NULL,"
                " updated_at = EXCLUDED.updated_at",
                (
                    share["id"],
                    body.back_by,
                    body.utc_offset_min,
                    body.language,
                    now,
                    now,
                    now,
                ),
            )
            conn.execute(
                "DELETE FROM safety_checkin_contacts WHERE share_id = %s",
                (share["id"],),
            )
            by_id = {row["id"]: row for row in chosen}
            # One mailbox once, even if saved twice before part A3.
            mailboxes: set[str] = set()
            kept: list[UUID] = []
            for contact in wanted:
                address = by_id[contact]["email"]
                if address is not None:
                    if email_key(address) in mailboxes:
                        continue
                    mailboxes.add(email_key(address))
                kept.append(contact)
            wanted = kept
            with conn.cursor() as cur:
                cur.executemany(
                    "INSERT INTO safety_checkin_contacts"
                    " (share_id, n, contact_user_id, email) VALUES (%s, %s, %s, %s)",
                    [
                        (
                            share["id"],
                            n,
                            by_id[contact]["contact_user_id"],
                            by_id[contact]["email"],
                        )
                        for n, contact in enumerate(wanted, start=1)
                    ],
                )
            return _checkin(conn, share["id"])

    def checkin(self, owner_id: int, share_id: str) -> SafetyCheckinBody:
        with self.database.connect() as conn:
            share = _owned(conn, owner_id, share_id)
            return _checkin(conn, share["id"])

    def ok(
        self, owner_id: int, share_id: str, body: SafetyOkRequestBody
    ) -> SafetyCheckinBody:
        """«I'm OK». Before a warning, asked or not: `extend_min` more, the
        stillness counted from now, and a back-by time already passed becomes
        SNOOZE from now (_back_by_after): who has just answered is not asked
        again at once, nor warned about. After a warning: the contacts are
        told. Before a warning with the share already expired: the check-in
        ends."""
        now = self.now()
        told: DictRow | None = None
        with self.database.connect() as conn:
            share = _owned(conn, owner_id, share_id)
            row = _checkin_row(conn, share["id"], lock=True)
            state: CheckinState = row["state"]
            if state in ("armed", "asking") and _status(share, now) == "expired":
                # Past the share's end there is nothing left to extend: the
                # check-in ends, no question again, no warning, and the
                # points kept for one (live_shares.CHECKIN_GRACE) go now
                # (second review of #2398).
                conn.execute(
                    "UPDATE safety_checkins SET state = 'ended', closed_at = %s,"
                    " updated_at = %s WHERE share_id = %s",
                    (now, now, share["id"]),
                )
                conn.execute(
                    "DELETE FROM live_share_points WHERE share_id = %s",
                    (share["id"],),
                )
                conn.execute(
                    "UPDATE live_shares SET stats = NULL WHERE id = %s",
                    (share["id"],),
                )
            elif state in ("armed", "asking"):
                conn.execute(
                    "UPDATE safety_checkins SET state = 'armed', reason = NULL,"
                    " asked_at = NULL, still_since = NULL, quiet_from = %s,"
                    " ask_tries = 0, back_by = %s, updated_at = %s"
                    " WHERE share_id = %s",
                    (
                        now,
                        _back_by_after(
                            row["back_by"], body.extend_min, now, share["expires_at"]
                        ),
                        now,
                        share["id"],
                    ),
                )
            elif state == "alerted":
                told = conn.execute(
                    "UPDATE safety_checkins SET state = 'ok', ok_at = %s,"
                    " ok_by = 'ok', updated_at = %s"
                    " WHERE share_id = %s AND state = 'alerted'"
                    f" RETURNING {CHECKIN_RETURNING}",
                    (now, now, share["id"]),
                ).fetchone()
                _close(conn, share["id"], now)
            elif _late_all_clear(row, now):
                # Warned, then ended by the round: the contacts are still
                # told (the user's choice of 2026-12-12).
                told = conn.execute(
                    "UPDATE safety_checkins SET ok_at = %s, ok_by = 'ok'"
                    " WHERE share_id = %s"
                    f" AND ok_at IS NULL RETURNING {CHECKIN_RETURNING}",
                    (now, share["id"]),
                ).fetchone()
            people = self._ok_lines(conn, owner_id, told, now)
            body_now = _checkin(conn, share["id"])
        self._tell_ok(people, now)
        return body_now

    def arrived(self, owner_id: int, share_id: str) -> None:
        """«I've arrived»: the check-in ends. After a warning, the contacts
        are told first, as with «I'm OK». Arrived twice, arrived once."""
        now = self.now()
        told: DictRow | None = None
        with self.database.connect() as conn:
            share = _owned(conn, owner_id, share_id)
            row = _checkin_row(conn, share["id"], lock=True)
            if row["state"] == "alerted" or _late_all_clear(row, now):
                told = conn.execute(
                    "UPDATE safety_checkins SET ok_at = %s, ok_by = 'arrived'"
                    " WHERE share_id = %s"
                    f" AND ok_at IS NULL RETURNING {CHECKIN_RETURNING}",
                    (now, share["id"]),
                ).fetchone()
            if row["alerted_at"] is not None:
                _close(conn, share["id"], now)
            conn.execute(
                "UPDATE safety_checkins SET state = 'ended', updated_at = %s"
                " WHERE share_id = %s AND state <> 'ended'",
                (now, share["id"]),
            )
            people = self._ok_lines(conn, owner_id, told, now)
        self._tell_ok(people, now)

    # --- The contacts' page ---

    def view(self, token: str, after: int) -> SafetyLiveViewBody:
        """The share as GET /live shows it, and why the contacts were
        warned. After «I'm OK», only why and when, no position; for a share
        finished, no position either; for one stopped or expired, and
        ALERT_LINK_LIFE after the warning, only a status."""
        now = self.now()
        nothing = SafetyLiveViewBody(live=LiveViewBody(status="expired"), alert=None)
        if not TOKEN_PATTERN.match(token):
            return nothing
        with self.database.connect() as conn:
            row = conn.execute(
                f"SELECT {CHECKIN_COLUMNS}, c.closed_at, u.username"
                " FROM safety_checkins c"
                " JOIN live_shares s ON s.id = c.share_id"
                " JOIN users u ON u.id = s.user_id"
                " WHERE c.alert_token_hash = %s",
                (token_hash(token),),
            ).fetchone()
            if row is None or now >= row["alerted_at"] + ALERT_LINK_LIFE:
                return nothing
            share = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE id = %s",
                (row["share_id"],),
            ).fetchone()
            assert share is not None
            # The contacts' window, while the link is open: an expiry
            # before its end is not one for them.
            until = (
                row["alerted_at"] + ALERT_LINK_LIFE
                if row["closed_at"] is None
                else None
            )
            status = _status(share, now, until)
            if row["ok_at"] is not None:
                live = LiveViewBody(status="stopped")
            elif status in ("stopped", "expired"):
                return nothing
            elif status == "finished":
                live = LiveViewBody(status="finished", finished_at=share["finished_at"])
            else:
                live = _view(conn, share, now, after, heart=True, until=until)
        return SafetyLiveViewBody(
            live=live,
            alert=SafetyAlertBody(
                username=row["username"],
                reason=row["reason"],
                back_by=row["back_by"],
                still_since=row["still_since"],
                alerted_at=row["alerted_at"],
                ok_at=row["ok_at"],
                ok_by=None if row["ok_at"] is None else row["ok_by"],
            ),
        )

    # --- The round ---

    def round(self) -> int:
        """Every check-in watched, one step on where its time has come: how
        many moved. Each step is its own transaction."""
        now = self.now()
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT {CHECKIN_COLUMNS}, c.alert_sent_at, c.alert_tries,"
                " c.updated_at, c.ask_tries, c.alone_told_at, c.alone_tells,"
                " s.user_id, s.activity, s.created_at,"
                " s.expires_at, s.finished_at, s.stopped_at, s.paused"
                " FROM safety_checkins c JOIN live_shares s ON s.id = c.share_id"
                " WHERE c.state IN ('armed', 'asking', 'alerted')"
                " ORDER BY c.back_by, c.share_id LIMIT %s",
                (ROUND_LIMIT,),
            ).fetchall()
            conn.execute(
                "DELETE FROM safety_notices WHERE sent_at <= %s",
                (now - timedelta(days=1),),
            )
            oks = conn.execute(
                f"SELECT {CHECKIN_COLUMNS}, c.ok_tries, s.user_id, s.activity"
                " FROM safety_checkins c JOIN live_shares s ON s.id = c.share_id"
                " WHERE c.ok_at IS NOT NULL AND c.ok_mailed_at IS NULL"
                " AND c.ok_tries < %s AND c.ok_at > %s"
                " AND (c.ok_tried_at IS NULL OR c.ok_tried_at <= %s)"
                # Still to be told: an address the warning was written to, or
                # a phone it rang, once the first push had its time
                # (_tell_ok).
                " AND EXISTS (SELECT 1 FROM safety_checkin_contacts cc"
                " WHERE cc.share_id = c.share_id AND cc.told_at IS NOT NULL"
                " AND cc.ok_told_at IS NULL"
                " AND (cc.email IS NOT NULL OR c.ok_at <= %s))"
                " ORDER BY c.ok_at LIMIT %s",
                (
                    MAX_OK_TRIES,
                    now - ALERT_LINK_LIFE,
                    now - OK_RETRY_AFTER,
                    now - RESEND_AFTER,
                    ROUND_LIMIT,
                ),
            ).fetchall()
        moved = 0
        for row in rows:
            try:
                if self._step(row, now):
                    moved += 1
            except Exception:
                log.exception("safety check-ins: a step failed")
        for row in oks:
            try:
                if self._mail_ok(row, now):
                    moved += 1
            except Exception:
                log.exception("safety check-ins: an «is OK» failed")
        return moved

    def _step(self, row: DictRow, now: datetime) -> bool:
        if row["state"] == "alerted":
            if _warning_over(row, row["alerted_at"], now):
                return self._end_warned(row, now)
            if (
                row["alert_sent_at"] is None
                and row["alert_tries"] < MAX_ALERT_TRIES
                and now - row["updated_at"] >= RESEND_AFTER
            ):
                return self._send_alert(row["share_id"], now, row["updated_at"])
            return False
        if _ended(row, now) and not _late_and_expired(row, now):
            return self._move(row, "ended", now)
        try:
            self._tell_alone(row, now)
        except Exception:
            # Tried again at the next round: never in the way of the question.
            log.exception("safety check-ins: «no contacts left» was not told")
        if row["state"] == "armed":
            return self._ask(row, now)
        if now - row["asked_at"] >= ANSWER_WITHIN:
            return self._alert(row, now)
        return False

    def _end_warned(self, row: DictRow, now: datetime) -> bool:
        """The warning of a check-in is over (_warning_over): its link is
        closed."""
        with self.database.connect() as conn:
            conn.execute(
                "SELECT 1 FROM live_shares WHERE id = %s FOR UPDATE",
                (row["share_id"],),
            )
            changed = conn.execute(
                "UPDATE safety_checkins SET state = 'ended', updated_at = %s"
                " WHERE share_id = %s AND state = 'alerted'",
                (now, row["share_id"]),
            ).rowcount
            if changed > 0:
                _close(conn, row["share_id"], now)
        return changed > 0

    def _somebody_to_warn(self, conn: Any, row: Any, now: datetime) -> bool:
        """Whether a warning sent now would leave for somebody: the same
        people and addresses as _send_alert, and as there only a phone or a
        letter counts, not a line in the bell."""
        people = _people_to_tell(conn, row, still=True)
        return any(person["phone"] for person in people) or (
            self.mailer() is not None
            and bool(_emails_to_tell(conn, row["share_id"], told=False, now=now))
        )

    def _tell_alone(self, row: DictRow, now: datetime) -> None:
        """Who is out, told once that nobody is left to warn (the user's
        choice of 2026-12-25): a line in their bell with the mark, then one
        push. Never who left nor why. Not when they took every contact out
        themselves, nor once the contacts were warned. Somebody to warn again
        clears the mark: left alone a second time, told a second time."""
        with self.database.connect() as conn:
            somebody = self._somebody_to_warn(conn, row, now)
            if somebody and row["alone_told_at"] is not None:
                conn.execute(
                    "UPDATE safety_checkins SET alone_told_at = NULL"
                    " WHERE share_id = %s",
                    (row["share_id"],),
                )
        if (
            somebody
            or row["alone_told_at"] is not None
            or row["alone_tells"] >= MAX_ALONE_TELLS
        ):
            return
        event = PushEvent(
            "safety_no_contacts",
            row["user_id"],
            row["user_id"],
            live_share_id=row["share_id"],
            key=str(row["share_id"]),
        )
        with self.database.connect() as conn:
            # The share first, as everywhere; then all read again under it.
            share = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE id = %s FOR UPDATE",
                (row["share_id"],),
            ).fetchone()
            open_still = conn.execute(
                "SELECT back_by FROM safety_checkins WHERE share_id = %s"
                " AND state IN ('armed', 'asking') AND alone_told_at IS NULL"
                " FOR UPDATE",
                (row["share_id"],),
            ).fetchone()
            if (
                share is None
                or open_still is None
                or (
                    _ended(share, now)
                    and not _late_and_expired({**share, **open_still}, now)
                )
                or self._somebody_to_warn(conn, row, now)
                or _all_taken_out(conn, row)
            ):
                return
            record_line(conn, event, now)
            conn.execute(
                "UPDATE safety_checkins SET alone_told_at = %s,"
                " alone_tells = alone_tells + 1 WHERE share_id = %s",
                (now, row["share_id"]),
            )
        self._deliver(event, tell=False)

    def _move(self, row: DictRow, state: CheckinState, now: datetime) -> bool:
        with self.database.connect() as conn:
            changed = conn.execute(
                "UPDATE safety_checkins SET state = %s, updated_at = %s"
                " WHERE share_id = %s AND state = %s",
                (state, now, row["share_id"], row["state"]),
            ).rowcount
        return changed > 0

    def _ask(self, row: DictRow, now: datetime) -> bool:
        reason: Reason | None = None
        since: datetime | None = None
        if now >= row["back_by"]:
            reason = "late"
        elif row["activity"] not in NO_STILL_ACTIVITIES:
            with self.database.connect() as conn:
                points = conn.execute(
                    "SELECT lat, lon, at FROM live_share_points WHERE share_id = %s"
                    " ORDER BY id DESC LIMIT %s",
                    (row["share_id"], STILL_POINTS),
                ).fetchall()
            since = max(still_since(points, row["created_at"]), row["quiet_from"])
            if now - since >= STILL_AFTER:
                reason = "still"
        if reason is None:
            return False
        return self._ask_now(row, reason, since, now)

    def _ask_now(
        self, row: DictRow, reason: Reason, since: datetime | None, now: datetime
    ) -> bool:
        """armed → asking, and «Are you OK?» sent now. If it did not leave
        (no phone, Expo not answering), back to armed: the next round asks
        again, and the ANSWER_WITHIN counts from when it left. After
        MAX_ASK_TRIES, asked all the same: a phone that cannot be reached
        is one more reason to warn."""
        with self.database.connect() as conn:
            changed = conn.execute(
                "UPDATE safety_checkins SET state = 'asking', reason = %s,"
                " still_since = %s, asked_at = %s, updated_at = %s,"
                " ask_tries = ask_tries + 1"
                " WHERE share_id = %s AND state = 'armed'"
                # Not if «I'm OK» or «+30 min» came since the round read it.
                " AND back_by = %s AND quiet_from = %s",
                (
                    reason,
                    since if reason == "still" else None,
                    now,
                    now,
                    row["share_id"],
                    row["back_by"],
                    row["quiet_from"],
                ),
            ).rowcount
        if changed == 0:
            return False
        asked = self._ask_left(
            PushEvent(
                "safety_check",
                row["user_id"],
                row["user_id"],
                live_share_id=row["share_id"],
                key=f"{row['share_id']}|{now.isoformat()}",
                reason=reason,
                time=clock_text(row["back_by"], row["utc_offset_min"]),
            )
        )
        if asked:
            return True
        if row["ask_tries"] + 1 >= MAX_ASK_TRIES:
            log.warning(
                "safety check-ins: «Are you OK?» did not leave after %d tries"
                " (share %s): asked all the same",
                MAX_ASK_TRIES,
                row["share_id"],
            )
            return True
        with self.database.connect() as conn:
            conn.execute(
                "UPDATE safety_checkins SET state = 'armed', reason = NULL,"
                " still_since = NULL, asked_at = NULL, updated_at = %s"
                " WHERE share_id = %s AND state = 'asking' AND asked_at = %s",
                (now, row["share_id"], now),
            )
        return True

    def _ask_left(self, event: PushEvent) -> bool:
        """Whether «Are you OK?» left for a phone of the owner."""
        return self._deliver(event)

    def _alert(self, row: DictRow, now: datetime) -> bool:
        """asking → alerted, then the warning is sent. The share is locked
        first, as «I'm OK», «I've arrived» and arming lock it: no warning
        for a share that ended since the round read it."""
        with self.database.connect() as conn:
            share = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE id = %s FOR UPDATE",
                (row["share_id"],),
            ).fetchone()
            if share is None:
                return False
            if _ended(share, now) and not _late_and_expired(
                {**share, "back_by": row["back_by"]}, now
            ):
                return (
                    conn.execute(
                        "UPDATE safety_checkins SET state = 'ended', updated_at = %s"
                        " WHERE share_id = %s AND state = 'asking'",
                        (now, row["share_id"]),
                    ).rowcount
                    > 0
                )
            changed = conn.execute(
                "UPDATE safety_checkins SET state = 'alerted', alerted_at = %s,"
                " share_expires_at = %s, updated_at = %s"
                " WHERE share_id = %s AND state = 'asking' AND asked_at = %s",
                (now, share["expires_at"], now, row["share_id"], row["asked_at"]),
            ).rowcount
            if changed == 0:
                return False
            # The share's end is untouched (part A3b): the contacts keep it
            # ALERT_LINK_LIFE from now, the sweep keeps its points for them.
        return self._send_alert(row["share_id"], now, now)

    def _send_alert(self, share_id: UUID, now: datetime, seen: datetime) -> bool:
        """The warning of an alerted check-in, to its contacts: a new link,
        the chat, the pushes, the letter. Each part is marked once it left
        (the chat, each person's push, the letter), the whole at the end
        (`alert_sent_at`): a round stopped half way, or a part that failed,
        sends the rest again RESEND_AFTER later, at most MAX_ALERT_TRIES
        times. A warning that reached nobody (every contact left, blocked or
        stopped meanwhile) is not sent either: the tries go on, for who may
        come back, and the last writes an error in the log. «I'm OK», «I've
        arrived» or the end of the share meanwhile stops it: the state is
        read again before each push and the letter.

        The token of the contacts' link travels only in the letter. With
        the emails on, it is an HMAC of the share and of the warning's time
        (alert_token): the same on every try, so a letter that left before
        a crash keeps a working link. Without them (no secret), a new one
        each try until the letter left, then the same: nobody has an old
        one, the chat and the pushes carry none.

        A try is taken with the `updated_at` the caller saw (`seen`): two
        processes of the API at once (a deploy) never both send it."""
        with self.database.connect() as conn:
            # The share first, as everywhere.
            share = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE id = %s FOR UPDATE",
                (share_id,),
            ).fetchone()
            row = conn.execute(
                "UPDATE safety_checkins c SET alert_tries = c.alert_tries + 1,"
                " updated_at = %s,"
                # As at the warning, kept from the first try: the letter is
                # the same on every one, as Resend wants for one key, even
                # if older points come in between.
                " alert_last_at = coalesce(c.alert_last_at, (SELECT max(p.at)"
                " FROM live_share_points p WHERE p.share_id = c.share_id"
                " AND p.at <= c.alerted_at))"
                " FROM live_shares s WHERE s.id = c.share_id AND c.share_id = %s"
                " AND c.state = 'alerted' AND c.alert_sent_at IS NULL"
                " AND c.alert_tries < %s AND c.updated_at = %s"
                f" RETURNING {CHECKIN_COLUMNS}, c.alert_chat_at, c.alert_mailed_at,"
                " c.alert_tries, c.alert_last_at,"
                " s.user_id, s.activity",
                (now, share_id, MAX_ALERT_TRIES, seen),
            ).fetchone()
            if row is None or share is None:
                return False
            if _warning_over(share, row["alerted_at"], now):
                # Stopped or finished since the round read it: nobody is
                # told, the next round closes it.
                return True
            secret = self.link_secret()
            token = (
                secrets.token_urlsafe(TOKEN_BYTES)
                if secret is None
                else alert_token(secret, share_id, row["alerted_at"])
            )
            conn.execute(
                "UPDATE safety_checkins SET alert_token_hash = %s"
                " WHERE share_id = %s AND (alert_mailed_at IS NULL OR %s)",
                (token_hash(token), share_id, secret is not None),
            )
            # Not who left since a first try told them: a chat written again
            # would give them the share back.
            people = _people_to_tell(conn, row, still=True)
            # At each try: who is a contact again since the last one gets the
            # share with the push.
            _give_share(conn, share_id, people, now)
            time = _reason_time(row)
            # The line in each one's bell, once however many the tries, with
            # its mark and under the share's lock: an «I'm OK» comes before,
            # and nobody is told, or after, and finds whom to tell (_ok_lines).
            rung = True
            for person in people:
                if person["bell_at"] is None and not _ring(
                    conn, _alert_event(row, person["id"], time), now, mark=True
                ):
                    rung = False
            owner = conn.execute(
                f"SELECT {USER_COLUMNS} FROM users WHERE id = %s", (row["user_id"],)
            ).fetchone()
        assert owner is not None
        user = UserBody.model_validate(owner)
        sent = rung
        # Part A3b: an expired share goes in no chat (it would read
        # «expired» there); the push and the letter carry the warning, and
        # `alert_chat_at` stays empty: it says a chat was written.
        if people and row["alert_chat_at"] is None and not self._expired(share_id, now):
            # In the chat too, where the conversation is open: skipped
            # where not, as «Send in MuW» skips. Marked before it is
            # written; taken back if it fails.
            with self.database.connect() as conn:
                conn.execute(
                    "UPDATE safety_checkins SET alert_chat_at = %s"
                    " WHERE share_id = %s",
                    (now, share_id),
                )
            try:
                LiveShares(self.database, self.now).send(
                    user,
                    str(share_id),
                    LiveShareSendBody(to=[p["public_id"] for p in people]),
                )
            except Exception:
                log.exception("safety check-ins: the chat was not written")
                sent = False
                with self.database.connect() as conn:
                    conn.execute(
                        "UPDATE safety_checkins SET alert_chat_at = NULL"
                        " WHERE share_id = %s",
                        (share_id,),
                    )
        if not self._still_warned(share_id, now):
            return True
        for person in people:
            if person["told_at"] is not None:
                continue
            # Expo may take seconds for each person: «I'm OK» may come
            # between two.
            if not self._still_warned(share_id, now):
                return True
            told = self._deliver(
                _alert_event(row, person["id"], time),
                # The bell has its line already.
                tell=False,
                lost=partial(self._not_reached, share_id, person["id"]),
            )
            if not told:
                sent = False
                continue
            self._mark(share_id, person["id"], "told_at", now)
        if row["alert_mailed_at"] is None:
            if not self._still_warned(share_id, now):
                return True
            # Read now, not at the start: an address may have stopped
            # these emails while the pushes left. Those already written to
            # are not again.
            with self.database.connect() as conn:
                emails = _emails_to_tell(conn, share_id, told=False, now=now)
                capped = _over_the_cap(conn, share_id, now)
            if capped:
                log.warning(
                    "safety check-ins: %d address(es) over the day's warnings"
                    " (share %s)",
                    capped,
                    share_id,
                )
            last_at = row["alert_last_at"]

            def told_one(address: str) -> None:
                # As soon as Resend took it: a round stopped half way does
                # not write to it again.
                with self.database.connect() as conn:
                    conn.execute(
                        "UPDATE safety_checkin_contacts SET told_at = %s"
                        " WHERE share_id = %s AND email = %s",
                        (now, share_id, address),
                    )

            mailed = self._mail(
                SafetyLetter(
                    kind="alert",
                    share_id=share_id,
                    owner_id=row["user_id"],
                    username=user.username,
                    activity=row["activity"],
                    language=row["language"],
                    reason=row["reason"],
                    time=time,
                    url=f"{LIVE_PAGE}{ALERT_PREFIX}{token}",
                    emails=emails,
                    last=(
                        time
                        if last_at is None
                        else clock_text(last_at, row["utc_offset_min"])
                    ),
                ),
                told_one,
            )
            if not mailed.done:
                sent = False
            elif emails:
                # Nobody to write to is no letter: read again at the next
                # try, if there is one.
                with self.database.connect() as conn:
                    conn.execute(
                        "UPDATE safety_checkins SET alert_mailed_at = %s"
                        " WHERE share_id = %s",
                        (now, share_id),
                    )
        if not (sent and self._all_sent(share_id, [p["id"] for p in people], now)):
            if row["alert_tries"] >= MAX_ALERT_TRIES:
                _log_not_left(share_id)
            else:
                log.warning("safety check-ins: a warning is sent again later")
        return True

    def _mark(
        self,
        share_id: UUID,
        person_id: int,
        column: Literal["told_at", "ok_told_at"],
        now: datetime,
    ) -> None:
        """What was just done for a person of the check-in."""
        with self.database.connect() as conn:
            conn.execute(
                f"UPDATE safety_checkin_contacts SET {column} = %s"
                " WHERE share_id = %s AND contact_user_id = %s",
                (now, share_id, person_id),
            )

    def _all_sent(self, share_id: UUID, people: list[int], now: datetime) -> bool:
        """The warning marked as sent, whole: only if it left for one contact
        at least, and nobody of `people` was found not reached while this try
        was under way (_not_reached, from the pusher's thread: it takes the
        same row first)."""
        with self.database.connect() as conn:
            conn.execute(
                "SELECT 1 FROM safety_checkins WHERE share_id = %s FOR UPDATE",
                (share_id,),
            )
            sent = conn.execute(
                "UPDATE safety_checkins c SET alert_sent_at = %(now)s"
                " WHERE c.share_id = %(share)s"
                " AND EXISTS (SELECT 1 FROM safety_checkin_contacts cc"
                " WHERE cc.share_id = c.share_id AND cc.told_at IS NOT NULL)"
                " AND NOT EXISTS (SELECT 1 FROM safety_checkin_contacts cc"
                " WHERE cc.share_id = c.share_id AND cc.told_at IS NULL"
                " AND cc.contact_user_id = ANY(%(people)s))",
                {"now": now, "share": share_id, "people": people},
            ).rowcount
        return sent > 0

    def _not_reached(self, share_id: UUID, person_id: int) -> None:
        """The receipts give an error for every phone the warning left for
        (Pusher.deliver): the person is to be told again, and the tries left
        go on. Nothing once the warning is over. With no try left, the error
        of a warning that did not leave."""
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT alert_tries FROM safety_checkins"
                " WHERE share_id = %s AND state = 'alerted' FOR UPDATE",
                (share_id,),
            ).fetchone()
            if row is None:
                return
            conn.execute(
                "UPDATE safety_checkin_contacts SET told_at = NULL"
                " WHERE share_id = %s AND contact_user_id = %s",
                (share_id, person_id),
            )
            conn.execute(
                "UPDATE safety_checkins SET alert_sent_at = NULL WHERE share_id = %s",
                (share_id,),
            )
        if row["alert_tries"] >= MAX_ALERT_TRIES:
            _log_not_left(share_id)

    def _expired(self, share_id: UUID, now: datetime) -> bool:
        """Whether the share's own end has passed (the contacts' window
        aside)."""
        with self.database.connect() as conn:
            share = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE id = %s",
                (share_id,),
            ).fetchone()
        return share is not None and _status(share, now) == "expired"

    def _still_warned(self, share_id: UUID, now: datetime) -> bool:
        """Whether the check-in is still `alerted` and its share has not
        ended. If «I'm OK» or «I've arrived» came meanwhile, the chat may
        have given the share back to the people the warning added: taken
        back again, and no push nor letter follows. A share ended is closed
        by the next round (_end_warned); one that only expired is not."""
        with self.database.connect() as conn:
            share = conn.execute(
                f"SELECT {SHARE_COLUMNS} FROM live_shares WHERE id = %s FOR UPDATE",
                (share_id,),
            ).fetchone()
            row = conn.execute(
                "SELECT state, alerted_at FROM safety_checkins"
                " WHERE share_id = %s FOR UPDATE",
                (share_id,),
            ).fetchone()
            if share is None or row is None:
                return False
            if row["state"] == "alerted":
                # A contact removed, or who left, while the chat was written.
                _take_back(conn, share_id, left_only=True)
                return not _warning_over(share, row["alerted_at"], now)
            _take_back(conn, share_id)
        return False

    def _ok_lines(
        self, conn: Any, owner_id: int, told: DictRow | None, now: datetime
    ) -> list[PushEvent]:
        """«… is OK» in the bell of the contacts of a check-in that warned
        them, in the transaction of «I'm OK»: a contact without a phone has no
        other word of it, and a restart must not lose it. Only those the
        warning reached, by its push or its line in the bell: no «… is OK» for
        a warning they never had. `told` is the check-in just answered, None
        for one that warned nobody. The events, for their pushes (_tell_ok)."""
        if told is None:
            return []
        row = {**told, "user_id": owner_id}
        events = [
            _ok_event(row, person["id"])
            for person in _people_to_tell(conn, row)
            if person["told_at"] is not None or person["bell_at"] is not None
        ]
        for event in events:
            _ring(conn, event, now)
        return events

    def _tell_ok(self, events: list[PushEvent], now: datetime) -> None:
        """The pushes of «… is OK», at once, in the pusher's thread: the
        answer does not wait for Expo. One that did not leave for a phone the
        warning rang is the round's, as the letter is (_mail_ok)."""
        pusher = self.pusher()
        if pusher is None or not events:
            return

        def push() -> None:
            for event in events:
                # The thread may be late, and the round have done it by now.
                if not self._ok_told(event):
                    self._push_ok(event, now)

        pusher.soon(push)

    def _ok_told(self, event: PushEvent) -> bool:
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT ok_told_at FROM safety_checkin_contacts"
                " WHERE share_id = %s AND contact_user_id = %s",
                (event.live_share_id, event.recipient_id),
            ).fetchone()
        return row is not None and row["ok_told_at"] is not None

    def _push_ok(self, event: PushEvent, now: datetime) -> bool:
        """«… is OK» to one person's phones, marked when it left for one. The
        bell has its line already (_ok_lines)."""
        left = self._deliver(event, tell=False)
        if left:
            assert event.live_share_id is not None
            self._mark(event.live_share_id, event.recipient_id, "ok_told_at", now)
        return left

    def _mail_ok(self, row: DictRow, now: datetime) -> bool:
        """«… is OK» from the round, within ALERT_LINK_LIFE of «I'm OK»: by
        email to the addresses the warning was written to, and by push to the
        people whose phone it rang and whom _tell_ok's push did not leave for.
        A try is taken with the `ok_tries` the round read (one process sends
        it); each is marked as it leaves, the whole once all did
        (`ok_mailed_at`), else tried again OK_RETRY_AFTER later, at most
        MAX_OK_TRIES times."""
        share_id: UUID = row["share_id"]
        with self.database.connect() as conn:
            took = conn.execute(
                "UPDATE safety_checkins SET ok_tries = ok_tries + 1,"
                " ok_tried_at = %s"
                " WHERE share_id = %s AND ok_mailed_at IS NULL AND ok_tries = %s"
                " AND ok_tries < %s RETURNING ok_tries",
                (now, share_id, row["ok_tries"], MAX_OK_TRIES),
            ).fetchone()
            if took is None:
                return False
            emails = _emails_to_tell(conn, share_id, told=True)
            people = [
                p["id"]
                for p in _people_to_tell(conn, row)
                if p["told_at"] is not None and p["ok_told_at"] is None
            ]
            owner = conn.execute(
                "SELECT username FROM users WHERE id = %s", (row["user_id"],)
            ).fetchone()
        if owner is None:
            return False

        def told_one(address: str) -> None:
            with self.database.connect() as conn:
                conn.execute(
                    "UPDATE safety_checkin_contacts SET ok_told_at = %s"
                    " WHERE share_id = %s AND email = %s",
                    (now, share_id, address),
                )

        done = self._mail(
            SafetyLetter(
                kind="ok",
                share_id=share_id,
                owner_id=row["user_id"],
                username=owner["username"],
                activity=row["activity"],
                language=row["language"],
                reason=row["reason"] or "late",
                time=clock_text(row["ok_at"], row["utc_offset_min"]),
                url=None,
                emails=emails,
                arrived=row["ok_by"] == "arrived",
            ),
            told_one,
        ).done
        # The first push may still be under way.
        early = now < row["ok_at"] + RESEND_AFTER
        for person_id in people:
            if early or not self._push_ok(_ok_event(row, person_id), now):
                done = False
        if not done:
            if took["ok_tries"] >= MAX_OK_TRIES:
                log.error(
                    "safety check-ins: an «is OK» did not leave after %d tries"
                    " (share %s)",
                    MAX_OK_TRIES,
                    share_id,
                )
            return True
        with self.database.connect() as conn:
            conn.execute(
                "UPDATE safety_checkins SET ok_mailed_at = %s"
                " WHERE share_id = %s AND ok_mailed_at IS NULL",
                (now, share_id),
            )
        return True

    def _deliver(
        self,
        event: PushEvent,
        tell: bool = True,
        lost: Callable[[], None] | None = None,
    ) -> bool:
        """A push that must not be lost, sent now: whether it left for a
        phone at least (Pusher.deliver, `tell` and `lost` too). No pusher (a
        tool, a test), nothing to check."""
        pusher = self.pusher()
        return pusher is None or pusher.deliver(event, tell=tell, lost=lost)

    def _mail(
        self, letter: SafetyLetter, on_taken: Callable[[str], None] | None = None
    ) -> Mailed:
        """The letter: the addresses that took it, and whether all did. No
        address: nothing to send, done. No mailer (the emails turned off
        since): not done while there is an address."""
        mailer = self.mailer()
        if mailer is None or not letter.emails:
            return Mailed((), not letter.emails)
        try:
            taken = mailer.warn(letter, on_taken)
        except Exception:
            log.exception("safety check-ins: the letter was not sent")
            return Mailed((), False)
        return Mailed(taken, set(taken) >= set(letter.emails))


@dataclass(frozen=True)
class Mailed:
    """What a letter did: the addresses Resend took, and whether all did
    (an address stopped meanwhile is skipped by the mailer: not done, and
    left out of the next try by _emails_to_tell)."""

    taken: tuple[str, ...]
    done: bool


def _warning_over(share: Any, alerted_at: datetime, now: datetime) -> bool:
    """The end of a warning: its owner stopped or finished the share, or
    ALERT_LINK_LIFE passed since it. A share that only expired is no end
    (part A3b): the others lost it at its expires_at, its contacts keep it."""
    return (
        share["stopped_at"] is not None
        or share["finished_at"] is not None
        or now >= alerted_at + ALERT_LINK_LIFE
    )


def _late_and_expired(row: Any, now: datetime) -> bool:
    """A share that expired (neither stopped nor finished by its owner)
    with the back-by time passed: as late as any, not an end. One finished
    after its end (_status says «expired» first) is an end: who arrived is
    not asked «Are you OK?» (review of #2398's delta, A)."""
    return (
        _status(row, now) == "expired"
        and row["finished_at"] is None
        and now >= row["back_by"]
    )


def _alert_event(row: DictRow, person_id: int, time: str) -> PushEvent:
    """The warning, to one contact on MuW."""
    return PushEvent(
        "safety_alert",
        row["user_id"],
        person_id,
        live_share_id=row["share_id"],
        key=str(row["share_id"]),
        reason=row["reason"],
        time=time,
    )


def _ok_event(row: DictRow, person_id: int) -> PushEvent:
    """«… is OK», to one contact on MuW."""
    return PushEvent(
        "safety_ok",
        row["user_id"],
        person_id,
        live_share_id=row["share_id"],
        key=str(row["share_id"]),
        # «I've arrived» has a text of its own.
        reason="arrived" if row["ok_by"] == "arrived" else None,
        time=clock_text(row["ok_at"], row["utc_offset_min"]),
    )


def _ring(conn: Any, event: PushEvent, now: datetime, mark: bool = False) -> bool:
    """The line of `event` in its contact's bell, with `mark` marked with it
    (`bell_at`), in the caller's transaction. One that fails is undone alone,
    and False: neither a warning nor an «I'm OK» waits for the bell."""
    try:
        with conn.transaction():
            record_line(conn, event, now)
            if mark:
                conn.execute(
                    "UPDATE safety_checkin_contacts SET bell_at = %s"
                    " WHERE share_id = %s AND contact_user_id = %s",
                    (now, event.live_share_id, event.recipient_id),
                )
    except Exception:
        log.exception("safety check-ins: %s is not in a bell", event.kind)
        return False
    return True


def _back_by_after(
    back_by: datetime, extend_min: int, now: datetime, end: datetime
) -> datetime:
    """The back-by time after «I'm OK» or «+30 min»: `extend_min` later; if
    that has passed too, SNOOZE from now; never past the share's end."""
    later = back_by + timedelta(minutes=extend_min)
    return min(later if later > now else now + SNOOZE, end)


def _late_all_clear(row: DictRow, now: datetime) -> bool:
    """A check-in warned, then ended by the round before «I'm OK» or
    «I've arrived», within ALERT_LINK_LIFE of the warning: the contacts are
    still told."""
    return (
        row["state"] == "ended"
        and row["alerted_at"] is not None
        and row["ok_at"] is None
        and now < row["alerted_at"] + ALERT_LINK_LIFE
    )


def _reason_time(row: DictRow) -> str:
    """The time the warning names: the back-by time, or since when the
    phone has not moved."""
    at = row["still_since"] if row["reason"] == "still" else row["back_by"]
    return clock_text(at or row["back_by"], row["utc_offset_min"])


def _still_sql(owner: str, person: str) -> str:
    """Whether `person` (an account's id, in SQL) is a contact of `owner`
    who said yes, now."""
    return (
        f"EXISTS (SELECT 1 FROM safety_contacts sc WHERE sc.owner_id = {owner}"
        f" AND sc.contact_user_id = {person}"
        " AND sc.accepted_at IS NOT NULL AND sc.declined_at IS NULL)"
    )


def _lock_account(conn: Any, user_id: int) -> None:
    conn.execute("SELECT 1 FROM users WHERE id = %s FOR NO KEY UPDATE", (user_id,))


def _room(conn: Any, owner_id: int) -> None:
    """422 with MAX_SAVED_CONTACTS in the list already, as the list shows
    them (contacts): a place taken by nobody one sees would tell of a block."""
    kept = conn.execute(
        "SELECT count(*) AS n FROM safety_contacts sc WHERE sc.owner_id = %(me)s"
        " AND sc.removed_at IS NULL AND (sc.contact_user_id IS NULL OR NOT "
        + apart_sql("%(me)s", "sc.contact_user_id")
        + ")",
        {"me": owner_id},
    ).fetchone()
    assert kept is not None
    if kept["n"] >= MAX_SAVED_CONTACTS:
        raise AccountError(422, "invalid_request", TOO_MANY_CONTACTS)


def _take_slot(
    conn: Any, owner_id: int, now: datetime, refusal: str = TOO_MANY_NEW
) -> None:
    """One of the day's NEW_ADDRESSES_PER_DAY emails of the account, or 429
    with `refusal`. The caller holds the account's row."""
    today = conn.execute(
        "SELECT count(*) AS n FROM safety_notices"
        " WHERE owner_id = %s AND sent_at > %s",
        (owner_id, now - timedelta(days=1)),
    ).fetchone()
    assert today is not None
    if today["n"] >= NEW_ADDRESSES_PER_DAY:
        raise AccountError(429, "too_many_requests", refusal, 3600)
    conn.execute(
        "INSERT INTO safety_notices (owner_id, sent_at) VALUES (%s, %s)",
        (owner_id, now),
    )


def _give_slot_back(conn: Any, owner_id: int, now: datetime) -> None:
    """The slot taken at `now`, free again: one, if two were."""
    conn.execute(
        "DELETE FROM safety_notices WHERE ctid = (SELECT ctid FROM safety_notices"
        " WHERE owner_id = %s AND sent_at = %s LIMIT 1)",
        (owner_id, now),
    )


def _lock_shares(conn: Any, owner_id: int, person_id: int | None) -> list[UUID]:
    """The owner's shares whose check-in has this person among its contacts,
    locked: before the contact's row, as the round takes them (_send_alert),
    so a warning that is starting either misses who left or is seen here."""
    if person_id is None:
        return []
    rows = conn.execute(
        "SELECT s.id FROM live_shares s"
        " JOIN safety_checkin_contacts cc ON cc.share_id = s.id"
        " WHERE s.user_id = %s AND cc.contact_user_id = %s"
        " ORDER BY s.id FOR UPDATE OF s",
        (owner_id, person_id),
    ).fetchall()
    return [row["id"] for row in rows]


def _people_to_tell(conn: Any, row: Any, still: bool = False) -> list[DictRow]:
    """The check-in's contacts on MuW, not kept apart from its owner now:
    who said yes and keeps it, or was already warned (its «… is OK» goes,
    whatever, as by email; review of #2361, 4), a push having left for them
    or only the line in their bell. With `still`, only the first: who the
    share may be given to."""
    keeps = _still_sql("%(owner)s", "u.id")
    people: list[DictRow] = conn.execute(
        "SELECT u.id, u.public_id, cc.told_at, cc.bell_at, cc.ok_told_at,"
        # Whether a push can leave for them (Pusher.messages).
        " u.notify_push AND EXISTS (SELECT 1 FROM push_tokens pt"
        " WHERE pt.user_id = u.id) AS phone"
        " FROM safety_checkin_contacts cc"
        " JOIN users u ON u.id = cc.contact_user_id"
        " WHERE cc.share_id = %(share)s"
        # A pending one is never warned, whatever a copy says.
        + (
            f" AND {keeps}"
            if still
            else " AND (cc.told_at IS NOT NULL OR cc.bell_at IS NOT NULL"
            f" OR {keeps})"
        )
        + f" AND NOT {apart_sql('%(owner)s', 'u.id')}"
        " ORDER BY cc.n",
        {"share": row["share_id"], "owner": row["user_id"]},
    ).fetchall()
    return people


def _all_taken_out(conn: Any, row: Any) -> bool:
    """Whether the owner took out every contact of the check-in: removed from
    the list, or blocked. A contact whose account is gone has no copy left:
    with none at all, nobody was taken out."""
    copies = conn.execute(
        "SELECT NOT EXISTS (SELECT 1 FROM safety_contacts sc"
        " WHERE sc.owner_id = %(owner)s AND sc.removed_at IS NULL"
        " AND CASE WHEN cc.email IS NULL"
        " THEN sc.contact_user_id = cc.contact_user_id"
        f" ELSE sc.email IS NOT NULL AND {email_hash_sql('sc.email')}"
        f" = {email_hash_sql('cc.email')} END)"
        " OR EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = %(owner)s"
        " AND b.blocked_id = cc.contact_user_id) AS taken_out"
        " FROM safety_checkin_contacts cc WHERE cc.share_id = %(share)s",
        {"owner": row["user_id"], "share": row["share_id"]},
    ).fetchall()
    return bool(copies) and all(copy["taken_out"] for copy in copies)


def _give_share(
    conn: Any, share_id: UUID, people: list[DictRow], now: datetime
) -> None:
    """The share, to the people of a warning who do not have it yet, marked
    as given by it: taken back when the link closes. The caller holds the
    share's lock."""
    for person in people:
        added = conn.execute(
            "INSERT INTO live_share_recipients (share_id, user_id, sent_at)"
            " VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
            (share_id, person["id"], now),
        ).rowcount
        if added > 0:
            conn.execute(
                "UPDATE safety_checkin_contacts SET recipient_added = true"
                " WHERE share_id = %s AND contact_user_id = %s",
                (share_id, person["id"]),
            )


def _log_not_left(share_id: UUID) -> None:
    log.error(
        "safety check-ins: a warning did not leave after %d tries (share %s)",
        MAX_ALERT_TRIES,
        share_id,
    )


def _emails_to_tell(
    conn: Any,
    share_id: UUID,
    told: bool | None = None,
    now: datetime | None = None,
) -> tuple[str, ...]:
    """The check-in's contacts by email, but those that stopped them; with
    `told`, only those the warning was (True: and «… is OK» not yet) or was
    not yet (False) written to."""
    which = {
        None: "",
        True: " AND cc.told_at IS NOT NULL AND cc.ok_told_at IS NULL",
        False: " AND cc.told_at IS NULL",
    }
    # Before a warning: an address that said yes, and not over the day's
    # warnings. «… is OK» goes to those the warning reached, whatever.
    accepted = (
        ""
        if told
        else " AND EXISTS (SELECT 1 FROM safety_contacts sc"
        " JOIN live_shares s ON s.user_id = sc.owner_id WHERE s.id = cc.share_id"
        f" AND sc.email IS NOT NULL AND {email_hash_sql('sc.email')}"
        f" = {email_hash_sql('cc.email')} AND sc.accepted_at IS NOT NULL)"
    )
    capped = "" if told is not False or now is None else f" AND NOT {_OVER_THE_CAP}"
    rows = conn.execute(
        "SELECT cc.email FROM safety_checkin_contacts cc"
        " WHERE cc.share_id = %(share)s AND cc.email IS NOT NULL"
        f" AND NOT {stopped_sql('cc.email')}{which[told]}{accepted}{capped}"
        " ORDER BY cc.n",
        {"share": share_id, "day": None if now is None else now - timedelta(days=1)},
    ).fetchall()
    return tuple(r["email"] for r in rows)


# The mailbox of `cc.email` already warned MAX_WARNINGS_PER_ADDRESS times in
# the last day, by any check-in.
_OVER_THE_CAP = (
    f"((SELECT count(*) FROM safety_checkin_contacts o WHERE o.email IS NOT NULL"
    f" AND o.told_at > %(day)s"
    f" AND {email_hash_sql('o.email')} = {email_hash_sql('cc.email')})"
    f" >= {MAX_WARNINGS_PER_ADDRESS})"
)


def _over_the_cap(conn: Any, share_id: UUID, now: datetime) -> int:
    """How many addresses of the check-in were left out of the warning for
    the day's cap (for the log: never which)."""
    row = conn.execute(
        "SELECT count(*) AS n FROM safety_checkin_contacts cc"
        " WHERE cc.share_id = %(share)s AND cc.email IS NOT NULL"
        f" AND cc.told_at IS NULL AND {_OVER_THE_CAP}",
        {"share": share_id, "day": now - timedelta(days=1)},
    ).fetchone()
    return int(row["n"]) if row else 0


def _close(conn: Any, share_id: UUID, now: datetime) -> None:
    """The contacts' link of a warned check-in, closed: the contacts' window
    ends (live_shares.contacts_until_sql), and the people the warning gave
    the share lose it. Closed twice, closed once. The caller holds the
    share's lock."""
    row = conn.execute(
        "UPDATE safety_checkins SET closed_at = %s WHERE share_id = %s"
        " AND alerted_at IS NOT NULL AND closed_at IS NULL RETURNING share_id",
        (now, share_id),
    ).fetchone()
    if row is None:
        return
    _take_back(conn, share_id)


def _take_back(conn: Any, share_id: UUID, left_only: bool = False) -> None:
    """The share, taken back from the people only the warning gave it to;
    with `left_only`, from those of them who are contacts no more. The
    caller holds the share's lock."""
    left = f" AND NOT {_still_sql('s.user_id', 'cc.contact_user_id')}"
    conn.execute(
        "DELETE FROM live_share_recipients r"
        " USING safety_checkin_contacts cc, live_shares s"
        " WHERE cc.share_id = %s AND cc.recipient_added AND s.id = cc.share_id"
        " AND r.share_id = cc.share_id AND r.user_id = cc.contact_user_id"
        + (left if left_only else ""),
        (share_id,),
    )


def _uuid(value: str, missing: str) -> UUID:
    try:
        return UUID(value)
    except ValueError:
        raise HTTPException(404, missing) from None


def _owned(conn: Any, owner_id: int, share_id: str) -> DictRow:
    wanted = _uuid(share_id, UNKNOWN_SHARE)
    row: DictRow | None = conn.execute(
        f"SELECT {SHARE_COLUMNS} FROM live_shares"
        " WHERE id = %s AND user_id = %s FOR UPDATE",
        (wanted, owner_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, UNKNOWN_SHARE)
    return row


def _checkin_row(conn: Any, share_id: UUID, lock: bool = False) -> DictRow:
    row: DictRow | None = conn.execute(
        f"SELECT {CHECKIN_COLUMNS} FROM safety_checkins c WHERE c.share_id = %s"
        + (" FOR UPDATE" if lock else ""),
        (share_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(404, NO_CHECKIN)
    return row


# Whether a check-in's copy `cc`, on the share `s`, still is a contact who
# said yes: the person, or the mailbox (as _emails_to_tell asks it).
_CHOSEN_STILL_SQL = (
    "(CASE WHEN cc.email IS NULL THEN "
    + _still_sql("s.user_id", "cc.contact_user_id")
    + " ELSE EXISTS (SELECT 1 FROM safety_contacts sc"
    " WHERE sc.owner_id = s.user_id AND sc.email IS NOT NULL"
    f" AND {email_hash_sql('sc.email')} = {email_hash_sql('cc.email')}"
    " AND sc.accepted_at IS NOT NULL) END)"
)


def _checkin(conn: Any, share_id: UUID) -> SafetyCheckinBody:
    row = _checkin_row(conn, share_id)
    contacts = conn.execute(
        "SELECT cc.n AS id, cc.email, cc.contact_user_id, cc.told_at,"
        f" {stopped_sql('cc.email')} AS stopped,"
        f" {_CHOSEN_STILL_SQL} AS still,"
        f" {person_columns(True)}"
        " FROM safety_checkin_contacts cc"
        " JOIN live_shares s ON s.id = cc.share_id"
        " LEFT JOIN users u ON u.id = cc.contact_user_id"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        " WHERE cc.share_id = %s"
        " AND (cc.contact_user_id IS NULL OR NOT "
        + apart_sql("s.user_id", "u.id")
        + ") ORDER BY cc.n",
        (share_id,),
    ).fetchall()
    return SafetyCheckinBody(
        state=row["state"],
        back_by=row["back_by"],
        reason=row["reason"],
        asked_at=row["asked_at"],
        alerted_at=row["alerted_at"],
        contacts=[_chosen(c) for c in contacts],
    )


def _chosen(row: DictRow) -> SafetyCheckinContactBody:
    """A contact of a check-in, as its owner sees it: one who is a contact
    no more will not be warned."""
    address = row["contact_user_id"] is None
    state: ContactState = "ok"
    if address and row["stopped"]:
        state = "stopped"
    elif not row["still"]:
        state = "left"
    return SafetyCheckinContactBody(
        id=str(row["id"]),
        person=None if address else _person(row),
        email=row["email"],
        state=state,
        told=row["told_at"] is not None,
    )


class SafetyRound:
    """`round` every ROUND_EVERY_S, in a thread of its own, while the app
    serves: started and stopped around its lifespan, so it never runs on a
    database already closed."""

    def __init__(
        self, checkins: SafetyCheckins, every_s: float = ROUND_EVERY_S
    ) -> None:
        self.checkins = checkins
        self.every_s = every_s
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run, name="safety-checkins", daemon=True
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
                moved = self.checkins.round()
                if moved:
                    log.info("safety check-ins: %d moved on", moved)
            except Exception:
                log.exception("safety check-ins: the round failed")


# --- The endpoints ---


def _checkins_for(app: Any, accounts: Accounts) -> SafetyCheckins:
    """On the accounts' database and clock; the pusher and the mailer read
    from the app when needed, as install_push and part A2 set them."""
    return SafetyCheckins(
        accounts.database,
        accounts.now,
        pusher=lambda: getattr(app.state, "pusher", None),
        mailer=lambda: getattr(app.state, "safety_mailer", None),
        link_secret=lambda: getattr(app.state, "safety_link_secret", None),
    )


def safety_checkins_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> SafetyCheckins:
    return _checkins_for(request.app, accounts)


Checkins = Annotated[SafetyCheckins, Depends(safety_checkins_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}
SHARE_ERRORS: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorBody},
    409: {"model": ErrorBody},
    410: {"model": ErrorBody},
}


def safety_checkin_routes() -> APIRouter:
    router = APIRouter(tags=["live"], responses=ACCOUNT_ERRORS)
    # Per account, as the comments: one person, one limit.
    arms = RateLimiter(MAX_ARMS_PER_MINUTE)
    adds = RateLimiter(MAX_ADDS_PER_HOUR, 3600.0)
    invites = RateLimiter(MAX_INVITES_PER_HOUR, 3600.0)

    @router.get("/me/safety-contacts")
    def safety_contacts(checkins: Checkins, user: Me) -> SafetyContactsBody:
        return checkins.contacts(user.id)

    @router.post(
        "/me/safety-contacts",
        status_code=201,
        response_model=SafetyContactBody,
        responses=NOT_FOUND,
    )
    def add_safety_contact(
        body: SafetyContactRequestBody, checkins: Checkins, user: Me, response: Response
    ) -> Any:
        wait = adds.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(429, "too_many_requests", TOO_MANY_ADDS, math.ceil(wait))
        contact, new = checkins.add(user.id, body)
        if not new:
            response.status_code = 200
        return contact

    @router.delete(
        "/me/safety-contacts/{contact_id}", status_code=204, responses=NOT_FOUND
    )
    def remove_safety_contact(
        contact_id: str, checkins: Checkins, user: Me
    ) -> Response:
        checkins.remove(user.id, contact_id)
        return Response(status_code=204)

    @router.post(
        "/me/safety-contacts/{contact_id}/invite",
        status_code=204,
        responses={**NOT_FOUND, 502: {"model": ErrorBody}},
    )
    def invite_safety_contact(
        contact_id: str, checkins: Checkins, user: Me
    ) -> Response:
        wait = invites.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(429, "too_many_requests", INVITE_LATER, math.ceil(wait))
        checkins.invite(user.id, contact_id)
        return Response(status_code=204)

    @router.get("/me/safety-requests")
    def safety_requests(checkins: Checkins, user: Me) -> SafetyRequestsBody:
        return checkins.requests(user.id)

    @router.post(
        "/me/safety-requests/{request_id}/accept", status_code=204, responses=NOT_FOUND
    )
    def accept_safety_request(
        request_id: str, checkins: Checkins, user: Me
    ) -> Response:
        checkins.answer(user.id, request_id, accept=True)
        return Response(status_code=204)

    @router.post(
        "/me/safety-requests/{request_id}/decline", status_code=204, responses=NOT_FOUND
    )
    def decline_safety_request(
        request_id: str, checkins: Checkins, user: Me
    ) -> Response:
        checkins.answer(user.id, request_id, accept=False)
        return Response(status_code=204)

    @router.put("/me/live-shares/{share_id}/checkin", responses=SHARE_ERRORS)
    def arm_checkin(
        share_id: str, body: SafetyCheckinRequestBody, checkins: Checkins, user: Me
    ) -> SafetyCheckinBody:
        wait = arms.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(429, "too_many_requests", TOO_MANY_ARMS, math.ceil(wait))
        return checkins.arm(user.id, share_id, body)

    @router.get("/me/live-shares/{share_id}/checkin", responses=NOT_FOUND)
    def get_checkin(share_id: str, checkins: Checkins, user: Me) -> SafetyCheckinBody:
        return checkins.checkin(user.id, share_id)

    @router.post("/me/live-shares/{share_id}/checkin/ok", responses=NOT_FOUND)
    def checkin_ok(
        share_id: str, body: SafetyOkRequestBody, checkins: Checkins, user: Me
    ) -> SafetyCheckinBody:
        return checkins.ok(user.id, share_id, body)

    @router.delete(
        "/me/live-shares/{share_id}/checkin", status_code=204, responses=NOT_FOUND
    )
    def checkin_arrived(share_id: str, checkins: Checkins, user: Me) -> Response:
        checkins.arrived(user.id, share_id)
        return Response(status_code=204)

    @router.get(
        "/live/checkin",
        response_model=SafetyLiveViewBody,
        responses={429: {"model": ErrorBody}},
    )
    def view_checkin(
        request: Request,
        response: Response,
        checkins: Checkins,
        t: Annotated[str, Query(max_length=64)],
        after: Annotated[int, Query(ge=0)] = 0,
    ) -> Any:
        # The same limiter as GET /live, one count per token.
        limiter: RateLimiter = request.app.state.live_view_limiter
        wait = limiter.wait_s("checkin:" + token_hash(t).hex())
        if wait > 0:
            return refuse(
                429,
                "too_many_requests",
                TOO_MANY_VIEWS,
                **VIEW_HEADERS,
                **{"Retry-After": str(math.ceil(wait))},
            )
        response.headers.update(VIEW_HEADERS)
        return checkins.view(t, after)

    return router


def switched_off_routes() -> APIRouter:
    """With SWITCHED_ON off: only the contacts' page, as for an unknown
    link."""
    router = APIRouter(tags=["live"])

    @router.get("/live/checkin", response_model=SafetyLiveViewBody)
    def view_checkin_off(response: Response) -> SafetyLiveViewBody:
        response.headers.update(VIEW_HEADERS)
        return SafetyLiveViewBody(live=LiveViewBody(status="expired"), alert=None)

    return router


def install_safety_checkins(app: FastAPI) -> None:
    """After install_live_shares (its limiter) and install_push. Without a
    database the endpoints answer 503, as the others of the accounts, and
    there is no round. With one, the round runs only while the app serves.
    No mailer until part A2 sets app.state.safety_mailer. With SWITCHED_ON
    off, only switched_off_routes."""
    if not hasattr(app.state, "safety_mailer"):
        app.state.safety_mailer = None
    if not SWITCHED_ON:
        app.include_router(switched_off_routes())
        return
    accounts: Accounts | None = app.state.accounts
    if accounts is not None:
        safety_round = SafetyRound(_checkins_for(app, accounts))
        app.state.safety_round = safety_round
        _around_lifespan(app, safety_round)
    app.include_router(safety_checkin_routes())


def _around_lifespan(app: FastAPI, safety_round: SafetyRound) -> None:
    inner = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(app_: FastAPI) -> AsyncIterator[Any]:
        async with inner(app_) as state:
            safety_round.start()
            try:
                yield state
            finally:
                safety_round.stop()

    app.router.lifespan_context = lifespan
