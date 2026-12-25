"""Group runs: a member publishes a route with a day, a time and where
exactly to meet at its start; the others say «I'm going» and run the shape
together, as in a run club (TASK-309, ADR-0269, docs/EVENTI.md, docs/API.md
«Group runs»).

The route is a favorite's (favorites.FavoriteRequestBody), copied whole:
it never changes after the creation, and its first point is the meeting
point. The organiser changes the title, the time, «Where exactly» and the
notes, or cancels, until the start; «I'm going» and «Not going» hold until
the group run is over, OVER_AFTER the start. The organiser goes always and
has no row in group_run_going.

Who sees a group run (seen_sql): its organiser always; the others when it
is not hidden (from a report's email, TASK-291), no block stands between
them and the organiser (follows.apart_sql, both ways, a hidden member
included) and it is for everyone, or they follow the organiser with the
request accepted. Who does not see it gets 404, as for an id that is not
there. Who goes counts for who asks (counted_sql) while it still sees the
group run and is not kept apart from who asks: a block, in either way,
takes a member out of the list and the number, and out of the pushes.

Three pushes (push.py): the reminder an hour before, once, found by
GroupRunClock every CHECK_EVERY_S with an UPDATE on reminded_at IS NULL,
so two processes never send it twice; a change of time or place, which
also opens the reminder again; the cancellation, and the deletion of the
organiser's account before the start. Nobody is told when someone says
«I'm going»: the organiser sees it on the page (EVENTI.md §6.4). None of
them goes to the daily email (notice_email.EMAIL_KINDS).

Deleting an account deletes its group runs and its answers (ON DELETE
CASCADE).

A group run of an activity the app does not read, as its header X-MuW-Reads
says (reads.py, TASK-387), is left out of the lists and not found alone.

The outings of a group (TASK-495 part C, ADR-0402, docs/GRUPPI.md §6) are
group runs with the group beside them (group_id). Any member creates one;
it is for the members only («group») or, in a public group, for everyone;
never for «followers». An outing may have no route (GroupOutingRequestBody):
alpinism and the sports recorded without one have a meeting point picked on
the map, a day, a time and a written «Destination». Who sees an outing: its
organiser; the others when it is not hidden, no block stands between them
and the organiser nor the group's admin, and they are in the group, or it
is for everyone and the group is public and not hidden. A new outing tells
the members (push group_outing_new), not its organiser nor who muted the
group. The admin and the co-admins cancel the outings of the others; who
leaves the group or is taken out has its upcoming outings there cancelled
(cancel_outings_of, called by groups.py). An app of before TASK-495 C2 does
not read an outing without a route nor one for the members only: the lists
leave them out unless the app asks with `outings=true`.
"""

from __future__ import annotations

import logging
import threading
import unicodedata
from collections.abc import AsyncIterator, Callable, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass, field, replace
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal, get_args
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Query, Request, Response
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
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
from shaperoute_api.activities import (
    EPOCH,
    MICROSECOND,
    TRACKLESS_ACTIVITIES,
    RunActivity,
)
from shaperoute_api.answer_lines import short_line, short_point
from shaperoute_api.comment_filter import check_comment
from shaperoute_api.comments import CommentRejected
from shaperoute_api.db import Database
from shaperoute_api.favorites import FavoriteRequestBody, _points, _wkt
from shaperoute_api.feed import HALF_A_POINT, NEAR_M
from shaperoute_api.follows import (
    MAX_PAGE_SIZE,
    NO_PROFILE,
    PAGE_SIZE,
    PeoplePageBody,
    PersonBody,
    _account,
    _apart,
    _person,
    apart_sql,
    follows_sql,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.push import Kind, Pusher, PushEvent
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.recommended import preview
from shaperoute_api.schemas import ErrorBody, Stretch, Walk

log = logging.getLogger(__name__)

MAX_TITLE = 60
MAX_MEETING_NOTE = 80
MAX_DESCRIPTION = 500
MAX_DESTINATION = 80
# The sports of an outing without a route: those recorded outdoors, not the
# gym nor the stretching (TASK-495 part C).
OUTING_SPORTS: tuple[str, ...] = tuple(
    sport for sport in get_args(RunActivity) if sport not in TRACKLESS_ACTIVITIES
)
# When a group run may start, from the moment it is created or moved.
EARLIEST = timedelta(minutes=30)
LATEST = timedelta(days=60)
# Over this long after its start: out of the Feed's row, no «I'm going».
OVER_AFTER = timedelta(hours=3)
# Not over and not cancelled, per account: against spam.
MAX_UPCOMING = 10
# The Feed's row, and the past group runs of a profile.
ROW_SIZE = 20
PAST_SIZE = 20
# Who goes: the first ones on a card, and on the page.
FACES = 3
FIRST_PEOPLE = PAGE_SIZE
# The reminder: this long before the start, looked for this often.
REMIND_BEFORE = timedelta(hours=1)
CHECK_EVERY_S = 5 * 60
# Where a page of who goes ended: 0 for the organiser, 1 for the others,
# when they said «I'm going» in microseconds, and the member's public id.
CURSOR_PATTERN = r"^[01]-\d{1,17}-[0-9a-f]{32}$"

Visibility = Literal["everyone", "followers", "group"]
OutingVisibility = Literal["group", "everyone"]
Status = Literal["upcoming", "started", "over", "cancelled"]
MyInvite = Literal["waiting", "not_going"]
LatLon = tuple[float, float]

NO_GROUP_RUN = "No group run with this id."
TITLE_WRONG = f"A title is 1 to {MAX_TITLE} characters, on one line."
NOTE_WRONG = f"«Where exactly» is one line of {MAX_MEETING_NOTE} characters at most."
DESCRIPTION_WRONG = f"The notes are {MAX_DESCRIPTION} characters at most."
WHEN_WRONG = "A group run starts from 30 minutes to 60 days from now."
TOO_MANY = f"You can have {MAX_UPCOMING} upcoming group runs at most."
STARTED = "The group run has started: it cannot change any more."
OVER = "The group run is over."
CANCELLED = "The group run was cancelled."
ORGANISER_GOES = "The organiser always goes."
# As groups.NO_GROUP: who is not in the group does not learn it is there.
NO_GROUP = "No group with this id."
DESTINATION_WRONG = (
    f"«Destination» is one line of {MAX_DESTINATION} characters at most."
)
SPORT_WRONG = "An outing without a route is of one of the app's sports, done outdoors."
GROUP_NEEDED = "Only an outing of a group is for its members."
EVERYONE_PUBLIC = (
    "An outing of a group is for its members, or for everyone in a public group."
)
# What an app of before TASK-495 C2 reads (outings=false): a route, for
# everyone or the followers.
OLD_APP_SQL = "(g.line IS NOT NULL AND g.visibility <> 'group')"


# An upcoming outing of `group_runs` counted in MAX_UPCOMING: all but the
# dates of a repeating outing still running, which count as their series
# (TASK-610, group_run_series.MAX_SERIES_OF_ACCOUNT). A date of a series
# stopped counts again, or stopping a series would make room for more.
def counted_upcoming_sql(alias: str = "group_runs") -> str:
    """The outings of `alias` counted in MAX_UPCOMING: the outings alone,
    and the dates of a series stopped (TASK-610); a running series' dates
    are not, HORIZON of them at most."""
    return (
        f"({alias}.series_id IS NULL OR EXISTS (SELECT 1 FROM group_run_series"
        f" s_counted WHERE s_counted.id = {alias}.series_id"
        " AND s_counted.stopped_at IS NOT NULL))"
    )


# --- In the SQL ---


def group_member_sql(viewer: str, group: str = "g.group_id") -> str:
    """An SQL condition: `viewer` is in the group `group` (a column). As
    groups.member_sql, which this module cannot import (groups.py imports
    this one)."""
    return (
        "EXISTS (SELECT 1 FROM group_members gm_run"
        f" WHERE gm_run.group_id = {group} AND gm_run.user_id = {viewer})"
    )


def _group_admin_sql(group: str = "g.group_id") -> str:
    """The users.id of the admin of the group `group`, as groups.admin_sql."""
    return (
        "(SELECT gm_run_admin.user_id FROM group_members gm_run_admin"
        f" WHERE gm_run_admin.group_id = {group} AND gm_run_admin.role = 'admin')"
    )


def invited_sql(viewer: str) -> str:
    """An SQL condition: `viewer` was invited to the group run `g`
    (outing_invites.py, TASK-592 part E4)."""
    return (
        "EXISTS (SELECT 1 FROM group_run_invites gi_run"
        f" WHERE gi_run.group_run_id = g.id AND gi_run.user_id = {viewer})"
    )


def declined_sql(viewer: str) -> str:
    """An SQL condition: `viewer` was invited to the group run `g` and said
    «Not going» (0136). For the Feed's row alone: `viewer` still sees it."""
    return (
        "EXISTS (SELECT 1 FROM group_run_invites gi_no"
        f" WHERE gi_no.group_run_id = g.id AND gi_no.user_id = {viewer}"
        " AND gi_no.declined_at IS NOT NULL)"
    )


def seen_sql(viewer: str) -> str:
    """An SQL condition: the account `viewer` sees the group run `g`.
    `viewer` is a column or a placeholder holding a users.id. A group run
    without a group as in EVENTI.md, and for who was invited to it with
    «Invite», follower or not (TASK-592 part E4); an outing of a group as
    GRUPPI.md §6: its members, or everyone in a public group not hidden, and nobody kept
    apart from the group's admin."""
    public_group = (
        "EXISTS (SELECT 1 FROM groups gr_run WHERE gr_run.id = g.group_id"
        " AND gr_run.access = 'public' AND gr_run.hidden_at IS NULL)"
    )
    return (
        f"(g.owner_id = {viewer}::bigint OR (g.hidden_at IS NULL"
        f" AND NOT {apart_sql(viewer, 'g.owner_id')}"
        " AND ((g.group_id IS NULL AND (g.visibility = 'everyone'"
        f" OR {follows_sql(viewer, 'g.owner_id')} OR {invited_sql(viewer)}))"
        " OR (g.group_id IS NOT NULL"
        f" AND NOT {apart_sql(viewer, _group_admin_sql())}"
        f" AND ({group_member_sql(viewer)}"
        f" OR (g.visibility = 'everyone' AND {public_group}))))))"
    )


def counted_sql(viewer: str) -> str:
    """An SQL condition: the answer `gg` of the group run `g` counts for
    `viewer`: its member still sees the group run and is not kept apart
    from `viewer`."""
    return f"({seen_sql('gg.user_id')} AND NOT {apart_sql(viewer, 'gg.user_id')})"


# Who goes, as `viewer` sees them: the organiser first (rank 0), then the
# others in the order they said «I'm going».
# Their pictures as follows.person_columns reads them: the JPEG only for an
# app without READS_PHOTO_URLS (TASK-556, ADR-0440).
def people_sql(photo_urls: bool) -> str:
    columns = person_columns(photo_urls)
    return (
        "SELECT 0 AS rank, g.id AS group_run_id, g.created_at AS at,"
        f" {columns} FROM group_runs g JOIN users u ON u.id = g.owner_id"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        " WHERE g.id = ANY(%(ids)s)"
        " UNION ALL"
        f" SELECT 1, g.id, gg.created_at, {columns}"
        " FROM group_run_going gg JOIN group_runs g ON g.id = gg.group_run_id"
        " JOIN users u ON u.id = gg.user_id"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        " WHERE g.id = ANY(%(ids)s) AND gg.user_id <> g.owner_id"
        f" AND {counted_sql('%(viewer)s')}"
    )


# The viewer is the organiser, or the admin or a co-admin of the group of
# an outing: who cancels it before the start (GroupRuns.cancel). In the
# query of the detail only, not in those of the lists.
CANCELS = (
    "(g.owner_id = %(viewer)s OR (g.group_id IS NOT NULL AND EXISTS"
    " (SELECT 1 FROM group_members gm_may WHERE gm_may.group_id = g.group_id"
    " AND gm_may.user_id = %(viewer)s AND gm_may.role IN ('admin', 'coadmin'))))"
)

# What COLUMNS reads from: the outing, and the rule of its series in the
# same query (TASK-610): never a query per outing.
FROM_RUNS = (
    "FROM group_runs g"
    " LEFT JOIN group_run_series g_series ON g_series.id = g.series_id"
)

COLUMNS = (
    "g.id, g.owner_id, g.title, g.starts_at, g.meeting_note, g.description,"
    " g.visibility, g.activity, g.city, g.shape, g.word, g.style, g.distance_m,"
    " g.route_m, g.similarity, g.walks, g.on_foot, g.rotation_deg, g.created_at,"
    " g.cancelled_at, ST_AsGeoJSON(g.line, 15) AS line,"
    " ST_Y(g.start::geometry) AS start_lat, ST_X(g.start::geometry) AS start_lon,"
    " g.group_id, g.destination, g.series_id, g.series_n,"
    " g_series.every_weeks AS series_every_weeks,"
    " (SELECT gr.name FROM groups gr WHERE gr.id = g.group_id) AS group_name,"
    " (g.owner_id = %(viewer)s OR EXISTS (SELECT 1 FROM group_run_going mine"
    " WHERE mine.group_run_id = g.id AND mine.user_id = %(viewer)s)) AS i_am_going"
)


# --- The bodies ---


class GroupRunRequestBody(FavoriteRequestBody):
    """POST /group-runs: the route as a favorite keeps it, and when and
    where to meet: packages/shared-types/fixtures/group-run-request.json."""

    model_config = ConfigDict(extra="forbid")

    # A favorite's title is optional; a group run's is not.
    title: str = Field(description=f"1 to {MAX_TITLE} characters, on one line.")
    starts_at: AwareDatetime = Field(
        description="From 30 minutes to 60 days from now, with its offset."
    )
    meeting_note: str | None = Field(
        default=None,
        description=f"«Where exactly», one line of {MAX_MEETING_NOTE} at most.",
    )
    description: str | None = Field(
        default=None, description=f"{MAX_DESCRIPTION} characters at most."
    )
    visibility: Visibility
    group_id: UUID | None = Field(
        default=None,
        description="An outing of this group, created by one of its members"
        " (TASK-495 part C): then `group` or, in a public group, `everyone`.",
    )


class GroupOutingRequestBody(BaseModel):
    """POST /group-runs, an outing of a group without a route (TASK-495
    part C, GRUPPI.md §6): where to meet, picked on the map, when, and where
    it goes: packages/shared-types/fixtures/group-outing-request.json."""

    model_config = ConfigDict(extra="forbid")

    group_id: UUID
    activity: str = Field(description="One of the sports recorded outdoors.")
    meeting_point: tuple[
        Annotated[float, Field(ge=-90, le=90)], Annotated[float, Field(ge=-180, le=180)]
    ] = Field(description="(lat, lon), the meeting point picked on the map.")
    destination: str = Field(description=f"One line of {MAX_DESTINATION} at most.")
    title: str = Field(description=f"1 to {MAX_TITLE} characters, on one line.")
    starts_at: AwareDatetime = Field(
        description="From 30 minutes to 60 days from now, with its offset."
    )
    meeting_note: str | None = Field(
        default=None,
        description=f"«Where exactly», one line of {MAX_MEETING_NOTE} at most.",
    )
    description: str | None = Field(
        default=None, description=f"{MAX_DESCRIPTION} characters at most."
    )
    visibility: OutingVisibility


class GroupRunChangeBody(BaseModel):
    """PUT /group-runs/{id}: what the organiser may change, all of it, before
    the start: packages/shared-types/fixtures/group-run-change.json. A note
    or a description left out is taken away."""

    model_config = ConfigDict(extra="forbid")

    title: str
    starts_at: AwareDatetime = Field(
        description="When changed, from 30 minutes to 60 days from now."
    )
    meeting_note: str | None = None
    description: str | None = None
    destination: str | None = Field(
        default=None,
        description="An outing without a route only, and needed there when it"
        " is of a group.",
    )


class GroupRunBody(BaseModel):
    """A group run on a card: the Feed's row, a profile:
    packages/shared-types/fixtures/group-runs.json."""

    id: UUID
    title: str
    starts_at: datetime
    meeting_note: str | None
    visibility: Visibility
    status: Status
    """`upcoming` until the start, `started` for the next three hours,
    then `over`; `cancelled` whenever the organiser cancelled it."""
    organiser: PersonBody
    going: int
    """How many go, the organiser included, as who asks sees them."""
    faces: list[PersonBody]
    """The first FACES of them, the organiser first."""
    i_am_going: bool
    """Whether who asks goes; always for the organiser."""
    activity: str
    city: str
    shape: str | None
    word: str | None
    style: str | None
    distance_m: int | None
    """Null for an outing without a route; so are `route_m` and
    `similarity`."""
    route_m: int | None
    similarity: float | None
    start: LatLon
    """The meeting point: the first point of the route, or the point picked
    on the map for an outing without one."""
    preview: list[LatLon]
    """Empty for an outing without a route."""
    rotation_deg: float | None
    created_at: datetime
    # With defaults, so the examples of before TASK-495 C still are bodies;
    # always in the answer.
    group_id: UUID | None = None
    """The group of an outing (TASK-495 part C); null for a group run."""
    group_name: str | None = None
    destination: str | None = None
    """«Destination», for an outing without a route only; "" for one of
    «Invite» (TASK-592 part E4) that says none, which the apps of before
    could not read as null."""
    series_id: UUID | None = None
    """The repeating outing this is a date of (TASK-610,
    GET /group-run-series/{id}); null for an outing alone."""
    series_n: int | None = None
    """Its number in the series, 0 for the first date."""
    series_every_weeks: Literal[1, 2] | None = None
    """Its series' rhythm, every week or every 2 weeks, for «Every Tuesday ·
    19:00» on the cards (the day and time are those of `starts_at`); null
    for an outing alone."""


class GroupRunDetailBody(GroupRunBody):
    """GET /group-runs/{id}: the group run whole, with the route to show on
    the map and the first who go: fixtures/group-run.json."""

    description: str | None
    points: list[LatLon]
    """Empty for an outing without a route."""
    walks: list[Walk]
    on_foot: list[Stretch]
    people: list[PersonBody]
    """The first FIRST_PEOPLE who go, the organiser first."""
    next: str | None
    """The `cursor` of GET /group-runs/{id}/going for the others; null when
    `people` holds them all."""
    may_cancel: bool = False
    """Who asks may cancel it now: its organiser, or the admin or a co-admin
    of the group of an outing, before the start, not cancelled already
    (TASK-543, ADR-0429). Absent from an API of before."""
    my_invite: MyInvite | None = None
    """Of who was invited with «Invite» and asks: `waiting` until it answers,
    `not_going` once it said so; null when it goes, and for everyone else,
    who is not told of an invitation (TASK-592 part E4c). Absent from an API
    of before."""


class GroupRunsBody(BaseModel):
    """GET /group-runs: the Feed's row, the nearest in time first."""

    group_runs: list[GroupRunBody]


class ProfileGroupRunsBody(BaseModel):
    """GET /users/{public_id}/group-runs: fixtures/profile-group-runs.json;
    GET /groups/{id}/outings, the outings of a group:
    fixtures/group-outings.json."""

    upcoming: list[GroupRunBody]
    """Not over and not cancelled, the nearest in time first."""
    past: list[GroupRunBody]
    """The last PAST_SIZE over, the latest first."""


# --- Without the database ---


def _text(
    value: str | None, most: int, wrong: str, *, needed: bool, lines: bool = False
) -> str | None:
    """A text as kept: without spaces at either end, None when empty; or
    422 with `wrong`, and comment_rejected when the filter of TASK-213
    refuses it."""
    text = (value or "").strip()
    if not text:
        if needed:
            raise AccountError(422, "invalid_request", wrong)
        return None
    allowed = "\n" if lines else ""
    if len(text) > most or any(
        unicodedata.category(c) == "Cc" and c not in allowed for c in text
    ):
        raise AccountError(422, "invalid_request", wrong)
    return text


@dataclass(frozen=True)
class Texts:
    title: str
    meeting_note: str | None
    description: str | None


def checked_texts(
    title: str, meeting_note: str | None, description: str | None
) -> Texts:
    """The three texts as kept, each within its limits (EVENTI.md §3) and
    passed by the filter of the negative comments."""
    texts = Texts(
        title=_text(title, MAX_TITLE, TITLE_WRONG, needed=True) or "",
        meeting_note=_text(meeting_note, MAX_MEETING_NOTE, NOTE_WRONG, needed=False),
        description=_text(
            description, MAX_DESCRIPTION, DESCRIPTION_WRONG, needed=False, lines=True
        ),
    )
    for text in (texts.title, texts.meeting_note, texts.description):
        reason = None if text is None else check_comment(text)
        if reason is not None:
            raise CommentRejected(reason)
    return texts


def checked_destination(destination: str | None, needed: bool = True) -> str | None:
    """«Destination» as kept: one line within MAX_DESTINATION, passed by the
    filter of the negative comments; None for none, when not `needed`."""
    text = _text(destination, MAX_DESTINATION, DESTINATION_WRONG, needed=needed)
    if text is None:
        return None
    reason = check_comment(text)
    if reason is not None:
        raise CommentRejected(reason)
    return text


def check_visibility(group_id: UUID | None, visibility: str) -> None:
    """«group» needs a group; a group's outing is never for «followers»
    (GRUPPI.md §6). Whether the group is public is read with it."""
    if group_id is None and visibility == "group":
        raise AccountError(422, "invalid_request", GROUP_NEEDED)
    if group_id is not None and visibility == "followers":
        raise AccountError(422, "invalid_request", EVERYONE_PUBLIC)


def check_when(starts_at: datetime, now: datetime) -> None:
    if not now + EARLIEST <= starts_at <= now + LATEST:
        raise AccountError(422, "invalid_request", WHEN_WRONG)


def status_of(row: DictRow, now: datetime) -> Status:
    starts_at: datetime = row["starts_at"]
    if row["cancelled_at"] is not None:
        return "cancelled"
    if now >= starts_at + OVER_AFTER:
        return "over"
    if now >= starts_at:
        return "started"
    return "upcoming"


def _cursor(row: DictRow) -> str:
    at: datetime = row["at"]
    public_id: UUID = row["public_id"]
    return f"{row['rank']}-{(at - EPOCH) // MICROSECOND}-{public_id.hex}"


def _after_cursor(cursor: str) -> tuple[int, datetime, UUID]:
    rank, micros, public_id = cursor.split("-")
    return int(rank), EPOCH + int(micros) * MICROSECOND, UUID(public_id)


# --- In the database ---


@dataclass(frozen=True)
class _Told:
    """A push to be sent once the transaction is over."""

    kind: Kind
    actor_id: int
    recipients: tuple[int, ...]
    group_run_id: UUID
    title: str
    key: str
    # The group of a new outing (group_outing_new), named in its text.
    group_name: str | None = None


def _goers(conn: Connection[DictRow], group_run_id: UUID) -> tuple[int, ...]:
    """Who goes and still sees the group run, the organiser left out."""
    rows = conn.execute(
        "SELECT gg.user_id FROM group_run_going gg"
        " JOIN group_runs g ON g.id = gg.group_run_id"
        " WHERE g.id = %(id)s AND gg.user_id <> g.owner_id"
        f" AND {seen_sql('gg.user_id')} ORDER BY gg.created_at, gg.user_id",
        {"id": group_run_id},
    ).fetchall()
    return tuple(int(row["user_id"]) for row in rows)


def _once_per_series(told: Sequence[tuple[_Told, UUID | None]]) -> list[_Told]:
    """The pushes of `told`, each with the series its date belongs to (or
    None), in order: of the dates of one series, one push per person, from
    the first date that tells it (TASK-610, ADR-0473)."""
    merged: list[_Told] = []
    of_series: dict[UUID, int] = {}
    for one, series_id in told:
        if series_id is None:
            merged.append(one)
            continue
        at = of_series.get(series_id)
        if at is None:
            of_series[series_id] = len(merged)
            merged.append(one)
            continue
        first = merged[at]
        more = tuple(r for r in one.recipients if r not in first.recipients)
        merged[at] = replace(first, recipients=(*first.recipients, *more))
    return merged


PusherOf = Callable[[], Pusher | None]


def _events(told: Sequence[_Told]) -> list[PushEvent]:
    """One push for each recipient of each of `told`."""
    return [
        PushEvent(
            one.kind,
            one.actor_id,
            recipient,
            text=one.title,
            key=one.key,
            group_run_id=one.group_run_id,
            names=None if one.group_name is None else {"en": one.group_name},
        )
        for one in told
        for recipient in one.recipients
    ]


def _tell(pusher_of: PusherOf, told: Sequence[_Told]) -> None:
    """The pushes, after the write, outside the request
    (Pusher.notify_all); never raises."""
    pusher = pusher_of()
    if pusher is None:
        return
    pusher.notify_all(_events(told))


@dataclass
class GroupRuns:
    """The group runs and who goes, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    pusher_of: PusherOf = field(default=lambda: None)
    # The app of the request says follows.READS_PHOTO_URLS: the pictures go
    # as addresses only, and no JPEG is read (ADR-0440).
    photo_urls: bool = False

    # --- Reading ---

    def _bodies(
        self, conn: Connection[DictRow], viewer_id: int, rows: Sequence[DictRow]
    ) -> list[GroupRunBody]:
        """The cards of `rows`, with who goes as `viewer_id` sees them."""
        if not rows:
            return []
        people = conn.execute(
            "SELECT * FROM (SELECT people.*,"
            " row_number() OVER (PARTITION BY group_run_id"
            " ORDER BY rank, at, public_id) AS n,"
            " count(*) OVER (PARTITION BY group_run_id) AS total"
            f" FROM ({people_sql(self.photo_urls)}) people) numbered"
            " WHERE n <= %(faces)s"
            " ORDER BY group_run_id, n",
            {"ids": [row["id"] for row in rows], "viewer": viewer_id, "faces": FACES},
        ).fetchall()
        faces: dict[UUID, list[DictRow]] = {}
        for person in people:
            faces.setdefault(person["group_run_id"], []).append(person)
        now = self.now()
        return [self._body(row, faces[row["id"]], now) for row in rows]

    @staticmethod
    def _fields(row: DictRow, faces: list[DictRow], now: datetime) -> dict[str, Any]:
        points = [] if row["line"] is None else _points(row)
        rotation = row["rotation_deg"]
        similarity = row["similarity"]
        return {
            "id": row["id"],
            "title": row["title"],
            "starts_at": row["starts_at"],
            "meeting_note": row["meeting_note"],
            "visibility": row["visibility"],
            "status": status_of(row, now),
            "organiser": _person(faces[0]),
            "going": faces[0]["total"],
            "faces": [_person(face) for face in faces],
            "i_am_going": row["i_am_going"],
            "activity": row["activity"],
            "city": row["city"],
            "shape": row["shape"],
            "word": row["word"],
            "style": row["style"],
            "distance_m": row["distance_m"],
            "route_m": row["route_m"],
            # `real` columns: rounded as favorites.py does.
            "similarity": None if similarity is None else round(similarity, 4),
            "start": short_point((row["start_lat"], row["start_lon"])),
            "preview": preview(points) if points else [],
            "rotation_deg": None if rotation is None else round(rotation, 2),
            "created_at": row["created_at"],
            "group_id": row["group_id"],
            "group_name": row["group_name"],
            # Never null without a route: an app of before takes null in a
            # list, and then does not open the outing (isGroupRunDetail).
            "destination": (
                row["destination"]
                if row["line"] is not None
                else row["destination"] or ""
            ),
            "series_id": row["series_id"],
            "series_n": row["series_n"],
            "series_every_weeks": row["series_every_weeks"],
        }

    def _body(self, row: DictRow, faces: list[DictRow], now: datetime) -> GroupRunBody:
        return GroupRunBody(**self._fields(row, faces, now))

    def _seen_row(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        group_run_id: UUID,
        reads: Reads = EVERYTHING,
    ) -> DictRow:
        row = conn.execute(
            f"SELECT {COLUMNS}, {CANCELS} AS cancels {FROM_RUNS}"
            f" WHERE g.id = %(id)s AND {seen_sql('%(viewer)s')}"
            f" AND {reads.routes_sql('g.activity', 'g.line IS NOT NULL')}",
            {"id": group_run_id, "viewer": viewer_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP_RUN)
        return row

    def _people(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        group_run_id: UUID,
        limit: int,
        cursor: str | None,
    ) -> PeoplePageBody:
        page, more, total = self._people_rows(
            conn, viewer_id, group_run_id, limit, cursor
        )
        return PeoplePageBody(
            people=[_person(row) for row in page],
            next=_cursor(page[-1]) if more else None,
            total=total,
        )

    def _people_rows(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        group_run_id: UUID,
        limit: int,
        cursor: str | None,
    ) -> tuple[list[DictRow], bool, int]:
        """A page of who goes, as rows: the page, whether more come, and
        how many go in all."""
        values: dict[str, Any] = {
            "ids": [group_run_id],
            "viewer": viewer_id,
            "limit": limit + 1,
        }
        where = "TRUE"
        if cursor is not None:
            values.update(
                zip(("rank", "at", "last"), _after_cursor(cursor), strict=True)
            )
            where = "(rank, at, public_id) > (%(rank)s, %(at)s, %(last)s)"
        rows = conn.execute(
            f"SELECT * FROM ({people_sql(self.photo_urls)}) people WHERE {where}"
            " ORDER BY rank, at, public_id LIMIT %(limit)s",
            values,
        ).fetchall()
        total = conn.execute(
            # How many: no picture needed, whatever the app.
            f"SELECT count(*) AS n FROM ({people_sql(True)}) people",
            values,
        ).fetchone()
        assert total is not None
        return rows[:limit], len(rows) > limit, int(total["n"])

    def _detail(
        self, conn: Connection[DictRow], viewer_id: int, row: DictRow
    ) -> GroupRunDetailBody:
        page, more, total = self._people_rows(
            conn, viewer_id, row["id"], FIRST_PEOPLE, None
        )
        # The faces are the first of the same page, in the same order: the
        # organiser always first (TASK-543, ADR-0429).
        faces = [{**person, "total": total} for person in page[:FACES]]
        now = self.now()
        fields = self._fields(row, faces, now)
        return GroupRunDetailBody(
            **fields,
            description=row["description"],
            # Six decimals a coordinate (answer_lines).
            points=[] if row["line"] is None else short_line(_points(row)),
            walks=[(start, end) for start, end in row["walks"]],
            on_foot=[(start, end) for start, end in row["on_foot"]],
            people=[_person(person) for person in page],
            next=_cursor(page[-1]) if more else None,
            may_cancel=bool(row["cancels"]) and fields["status"] == "upcoming",
            my_invite=self._my_invite(conn, viewer_id, row),
        )

    @staticmethod
    def _my_invite(
        conn: Connection[DictRow], viewer_id: int, row: DictRow
    ) -> MyInvite | None:
        if row["i_am_going"]:
            return None
        invite = conn.execute(
            "SELECT declined_at FROM group_run_invites"
            " WHERE group_run_id = %s AND user_id = %s",
            (row["id"], viewer_id),
        ).fetchone()
        if invite is None:
            return None
        return "waiting" if invite["declined_at"] is None else "not_going"

    def get(
        self, viewer_id: int, group_run_id: UUID, reads: Reads = EVERYTHING
    ) -> GroupRunDetailBody:
        with self.database.connect() as conn:
            return self._detail(
                conn, viewer_id, self._seen_row(conn, viewer_id, group_run_id, reads)
            )

    def detail_in(
        self, conn: Connection[DictRow], viewer_id: int, group_run_id: UUID
    ) -> GroupRunDetailBody:
        """As get, in the caller's transaction (outing_invites.py)."""
        return self._detail(
            conn, viewer_id, self._seen_row(conn, viewer_id, group_run_id)
        )

    def going(
        self,
        viewer_id: int,
        group_run_id: UUID,
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
        reads: Reads = EVERYTHING,
    ) -> PeoplePageBody:
        with self.database.connect() as conn:
            self._seen_row(conn, viewer_id, group_run_id, reads)
            return self._people(conn, viewer_id, group_run_id, limit, cursor)

    def row(
        self,
        viewer_id: int,
        point: LatLon | None = None,
        reads: Reads = EVERYTHING,
        outings: bool = False,
    ) -> GroupRunsBody:
        """The Feed's row (EVENTI.md §5): not over, not cancelled, seen, of
        an activity `reads` shows; one's own, of who one follows, those one
        goes to and the outings of one's groups (GRUPPI.md §7) anywhere, the
        others' within NEAR_M of `point` (all of them without one), and those
        one was invited to (TASK-592 part E4) anywhere, until one says «Not
        going» to the invitation (part E4c, the user's choice 27). Without
        `outings`, only what an app of before TASK-495 C2 reads."""
        values: dict[str, Any] = {
            "viewer": viewer_id,
            "over_before": self.now() - OVER_AFTER,
            "limit": ROW_SIZE,
        }
        near = "TRUE"
        if point is not None:
            values.update(lat=point[0], lon=point[1], near_m=NEAR_M)
            near = (
                "ST_DWithin(g.start,"
                " ST_SetSRID(ST_MakePoint(%(lon)s, %(lat)s), 4326)::geography,"
                " %(near_m)s)"
            )
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT {COLUMNS} {FROM_RUNS}"
                " WHERE g.cancelled_at IS NULL AND g.starts_at > %(over_before)s"
                f" AND {seen_sql('%(viewer)s')}"
                f" AND {reads.routes_sql('g.activity', 'g.line IS NOT NULL')}"
                f" AND {'TRUE' if outings else OLD_APP_SQL}"
                " AND (g.owner_id = %(viewer)s"
                f" OR {follows_sql('%(viewer)s', 'g.owner_id')}"
                " OR EXISTS (SELECT 1 FROM group_run_going mine"
                " WHERE mine.group_run_id = g.id AND mine.user_id = %(viewer)s)"
                " OR (g.group_id IS NOT NULL"
                f" AND {group_member_sql('%(viewer)s')})"
                f" OR {invited_sql('%(viewer)s')}"
                f" OR {near})"
                f" AND NOT {declined_sql('%(viewer)s')}"
                # Of a repeating outing, only its next date (TASK-610, the
                # user's choice D4); its page and the group's show them all.
                " AND (g.series_id IS NULL OR NOT EXISTS (SELECT 1"
                " FROM group_runs gs WHERE gs.series_id = g.series_id"
                " AND gs.cancelled_at IS NULL AND gs.hidden_at IS NULL"
                " AND gs.starts_at > %(over_before)s"
                " AND (gs.starts_at, gs.id) < (g.starts_at, g.id)))"
                " ORDER BY g.starts_at, g.id LIMIT %(limit)s",
                values,
            ).fetchall()
            return GroupRunsBody(group_runs=self._bodies(conn, viewer_id, rows))

    def of_profile(
        self,
        viewer_id: int,
        public_id: str,
        reads: Reads = EVERYTHING,
        outings: bool = False,
    ) -> ProfileGroupRunsBody:
        """The group runs of a profile that `viewer_id` sees, of an activity
        `reads` shows: 404 as for the profile itself, across a block or for
        none. Without `outings`, only what an app of before TASK-495 C2
        reads."""
        with self.database.connect() as conn:
            owner = _account(conn, public_id)
            if owner != viewer_id and _apart(conn, viewer_id, owner):
                raise AccountError(404, "http_error", NO_PROFILE)
            values = {
                "viewer": viewer_id,
                "owner": owner,
                "over_before": self.now() - OVER_AFTER,
                "past": PAST_SIZE,
            }
            mine = (
                f"SELECT {COLUMNS} {FROM_RUNS} WHERE g.owner_id = %(owner)s"
                f" AND g.cancelled_at IS NULL AND {seen_sql('%(viewer)s')}"
                f" AND {reads.routes_sql('g.activity', 'g.line IS NOT NULL')}"
                f" AND {'TRUE' if outings else OLD_APP_SQL}"
            )
            return self._upcoming_and_past(conn, viewer_id, mine, values)

    def _upcoming_and_past(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        chosen: str,
        values: dict[str, Any],
    ) -> ProfileGroupRunsBody:
        """The group runs `chosen` picks: those not over, the nearest in time
        first, and the last PAST_SIZE over, the latest first."""
        upcoming = conn.execute(
            f"{chosen} AND g.starts_at > %(over_before)s ORDER BY g.starts_at, g.id",
            values,
        ).fetchall()
        past = conn.execute(
            f"{chosen} AND g.starts_at <= %(over_before)s"
            " ORDER BY g.starts_at DESC, g.id DESC LIMIT %(past)s",
            values,
        ).fetchall()
        return ProfileGroupRunsBody(
            upcoming=self._bodies(conn, viewer_id, upcoming),
            past=self._bodies(conn, viewer_id, past),
        )

    def of_group(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        group_id: UUID,
        reads: Reads = EVERYTHING,
    ) -> ProfileGroupRunsBody:
        """«Next outings» and «Past outings» of a group's page (GRUPPI.md §5),
        not cancelled, that `viewer_id` sees, of an activity `reads` shows.
        Whether `viewer_id` sees the group is groups.py's to say, in the same
        connection."""
        values = {
            "viewer": viewer_id,
            "group": group_id,
            "over_before": self.now() - OVER_AFTER,
            "past": PAST_SIZE,
        }
        chosen = (
            f"SELECT {COLUMNS} {FROM_RUNS} WHERE g.group_id = %(group)s"
            f" AND g.cancelled_at IS NULL AND {seen_sql('%(viewer)s')}"
            f" AND {reads.routes_sql('g.activity', 'g.line IS NOT NULL')}"
        )
        return self._upcoming_and_past(conn, viewer_id, chosen, values)

    # --- Writing ---

    def _group_of_member(
        self, conn: Connection[DictRow], user_id: int, group_id: UUID
    ) -> DictRow:
        """The group `user_id` is in, for an outing: its name, city and way
        in. 404 as for a group that is not there when it is not a member, or
        is kept apart from the group's admin."""
        row = conn.execute(
            "SELECT gr.id, gr.name, gr.city, gr.access FROM groups gr"
            " WHERE gr.id = %(group)s"
            f" AND {group_member_sql('%(user)s', 'gr.id')}"
            f" AND NOT {apart_sql('%(user)s', _group_admin_sql('gr.id'))}",
            {"group": group_id, "user": user_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP)
        return row

    def create(
        self, user_id: int, body: GroupRunRequestBody | GroupOutingRequestBody
    ) -> GroupRunDetailBody:
        """A group run, or an outing of a group with or without a route
        (TASK-495 part C). An outing tells the group's members."""
        texts = checked_texts(body.title, body.meeting_note, body.description)
        outing = isinstance(body, GroupOutingRequestBody)
        destination = checked_destination(body.destination) if outing else None
        if isinstance(body, GroupOutingRequestBody) and body.activity not in (
            OUTING_SPORTS
        ):
            raise AccountError(422, "invalid_request", SPORT_WRONG)
        check_visibility(body.group_id, body.visibility)
        now = self.now()
        check_when(body.starts_at, now)
        told: list[_Told] = []
        try:
            with self.database.connect() as conn:
                # One account's group runs are created one at a time: the
                # count below is the count when the row goes in.
                conn.execute(
                    "SELECT 1 FROM users WHERE id = %s FOR UPDATE", (user_id,)
                ).fetchone()
                group = (
                    None
                    if body.group_id is None
                    else self._group_of_member(conn, user_id, body.group_id)
                )
                if (
                    group is not None
                    and body.visibility == "everyone"
                    and group["access"] != "public"
                ):
                    raise AccountError(422, "invalid_request", EVERYONE_PUBLIC)
                count = conn.execute(
                    "SELECT count(*) AS n FROM group_runs WHERE owner_id = %s"
                    " AND cancelled_at IS NULL AND starts_at > %s"
                    f" AND {counted_upcoming_sql()}",
                    (user_id, now - OVER_AFTER),
                ).fetchone()
                assert count is not None
                if count["n"] >= MAX_UPCOMING:
                    raise AccountError(422, "invalid_request", TOO_MANY)
                if isinstance(body, GroupOutingRequestBody):
                    assert group is not None
                    made_id = self._insert_without_route(
                        conn, user_id, body, texts, destination, group["city"], now
                    )
                else:
                    made_id = self._insert_route(conn, user_id, body, texts, now)
                if group is not None:
                    told.append(
                        _Told(
                            "group_outing_new",
                            user_id,
                            self._told_of_outing(conn, user_id, group["id"]),
                            made_id,
                            texts.title,
                            str(made_id),
                            group_name=group["name"],
                        )
                    )
                row = self._seen_row(conn, user_id, made_id)
                detail = self._detail(conn, user_id, row)
        except pg_errors.ForeignKeyViolation as error:
            # The group, or the account, was deleted while it was creating.
            if error.diag.constraint_name == "group_runs_group_id_fkey":
                raise AccountError(404, "http_error", NO_GROUP) from None
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN) from None
        _tell(self.pusher_of, told)
        return detail

    @staticmethod
    def _told_of_outing(
        conn: Connection[DictRow], user_id: int, group_id: UUID
    ) -> tuple[int, ...]:
        """Who hears of a new outing: the group's members, not who created
        it nor who muted the group (GRUPPI.md §8). Blocks and «Push
        notifications» are the pusher's to check."""
        rows = conn.execute(
            "SELECT user_id FROM group_members WHERE group_id = %s"
            " AND user_id <> %s AND NOT muted ORDER BY joined_at, user_id",
            (group_id, user_id),
        ).fetchall()
        return tuple(int(row["user_id"]) for row in rows)

    @staticmethod
    def _insert_route(
        conn: Connection[DictRow],
        user_id: int,
        body: GroupRunRequestBody,
        texts: Texts,
        now: datetime,
    ) -> UUID:
        first_lat, first_lon = body.points[0]
        made = conn.execute(
            "INSERT INTO group_runs (owner_id, title, starts_at, meeting_note,"
            " description, visibility, activity, city, shape, word, style,"
            " distance_m, route_m, similarity, line, walks, on_foot,"
            " rotation_deg, start, created_at, updated_at, group_id) VALUES (%s, %s,"
            " %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,"
            " ST_GeomFromText(%s, 4326), %s, %s, %s,"
            " ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, %s, %s)"
            " RETURNING id",
            (
                user_id,
                texts.title,
                body.starts_at,
                texts.meeting_note,
                texts.description,
                body.visibility,
                body.activity,
                body.city,
                body.shape,
                body.word,
                body.style,
                body.distance_m,
                body.route_m,
                body.similarity,
                _wkt(body.points),
                Jsonb([list(walk) for walk in body.walks]),
                Jsonb([list(stretch) for stretch in body.on_foot]),
                body.rotation_deg,
                first_lon,
                first_lat,
                now,
                now,
                body.group_id,
            ),
        ).fetchone()
        assert made is not None
        made_id: UUID = made["id"]
        return made_id

    @staticmethod
    def _insert_without_route(
        conn: Connection[DictRow],
        user_id: int,
        body: GroupOutingRequestBody,
        texts: Texts,
        destination: str | None,
        city: str,
        now: datetime,
    ) -> UUID:
        """An outing without a route: the meeting point on the map, the
        group's city, no line and nothing measured (0090)."""
        lat, lon = body.meeting_point
        made = conn.execute(
            "INSERT INTO group_runs (owner_id, title, starts_at, meeting_note,"
            " description, visibility, activity, city, destination, start,"
            " created_at, updated_at, group_id) VALUES (%s, %s, %s, %s, %s, %s,"
            " %s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography,"
            " %s, %s, %s) RETURNING id",
            (
                user_id,
                texts.title,
                body.starts_at,
                texts.meeting_note,
                texts.description,
                body.visibility,
                body.activity,
                city,
                destination,
                lon,
                lat,
                now,
                now,
                body.group_id,
            ),
        ).fetchone()
        assert made is not None
        made_id: UUID = made["id"]
        return made_id

    def _own_before_start(
        self,
        conn: Connection[DictRow],
        user_id: int,
        group_run_id: UUID,
        group_admins: bool = False,
    ) -> DictRow | None:
        """The organiser's group run, locked; with `group_admins`, also an
        outing of a group `user_id` is the admin or a co-admin of. None once
        cancelled. 404 for none of these, 422 once started."""
        admins = (
            " OR (g.group_id IS NOT NULL AND EXISTS (SELECT 1 FROM group_members"
            " gm_cancel WHERE gm_cancel.group_id = g.group_id"
            " AND gm_cancel.user_id = %(user)s"
            " AND gm_cancel.role IN ('admin', 'coadmin')))"
            if group_admins
            else ""
        )
        row = conn.execute(
            "SELECT g.id, g.owner_id, g.title, g.starts_at, g.meeting_note,"
            " g.destination, g.line IS NULL AS without_route, g.cancelled_at,"
            " g.group_id"
            " FROM group_runs g WHERE g.id = %(id)s"
            f" AND (g.owner_id = %(user)s{admins}) FOR UPDATE OF g",
            {"id": group_run_id, "user": user_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP_RUN)
        if row["cancelled_at"] is not None:
            return None
        if self.now() >= row["starts_at"]:
            raise AccountError(422, "invalid_request", STARTED)
        return row

    def change(
        self, user_id: int, group_run_id: UUID, body: GroupRunChangeBody
    ) -> GroupRunDetailBody:
        """Title, time, «Where exactly» and notes, before the start. A new
        time or place tells who goes, and the reminder is sent again."""
        texts = checked_texts(body.title, body.meeting_note, body.description)
        told: list[_Told] = []
        with self.database.connect() as conn:
            before = self._own_before_start(conn, user_id, group_run_id)
            if before is None:
                raise AccountError(422, "invalid_request", CANCELLED)
            # «Destination» belongs to an outing without a route, and only
            # there (TASK-495 part C); without a group it may be left out
            # (TASK-592 part E4).
            if before["without_route"]:
                destination = checked_destination(
                    body.destination, needed=before["group_id"] is not None
                )
            elif body.destination is not None:
                raise AccountError(422, "invalid_request", DESTINATION_WRONG)
            else:
                destination = None
            now = self.now()
            moved_time = body.starts_at != before["starts_at"]
            if moved_time:
                check_when(body.starts_at, now)
            moved = moved_time or texts.meeting_note != before["meeting_note"]
            conn.execute(
                "UPDATE group_runs SET title = %s, starts_at = %s, meeting_note = %s,"
                " description = %s, destination = %s, updated_at = %s,"
                " reminded_at = CASE WHEN %s THEN NULL ELSE reminded_at END,"
                # A date of a repeating outing changed alone: a change of the
                # whole series leaves it as it is (TASK-610).
                " series_own = series_id IS NOT NULL WHERE id = %s",
                (
                    texts.title,
                    body.starts_at,
                    texts.meeting_note,
                    texts.description,
                    destination,
                    now,
                    moved,
                    group_run_id,
                ),
            )
            if moved:
                told.append(
                    _Told(
                        "group_run_changed",
                        user_id,
                        _goers(conn, group_run_id),
                        group_run_id,
                        texts.title,
                        f"{group_run_id}@{now.isoformat()}",
                    )
                )
            detail = self._detail(
                conn, user_id, self._seen_row(conn, user_id, group_run_id)
            )
        _tell(self.pusher_of, told)
        return detail

    def cancel(self, user_id: int, group_run_id: UUID) -> None:
        """Cancelled before the start, by its organiser or, for an outing of
        a group, by the group's admin or a co-admin (GRUPPI.md §6), and who
        goes told, the organiser too when another cancelled it; cancelled
        already, it stays so and nobody is told again."""
        told: list[_Told] = []
        with self.database.connect() as conn:
            row = self._own_before_start(conn, user_id, group_run_id, group_admins=True)
            if row is None:
                return
            conn.execute(
                "UPDATE group_runs SET cancelled_at = %s WHERE id = %s",
                (self.now(), group_run_id),
            )
            goers = _goers(conn, group_run_id)
            owner = int(row["owner_id"])
            told.append(
                _Told(
                    "group_run_cancelled",
                    user_id,
                    goers if owner == user_id else (owner, *goers),
                    group_run_id,
                    row["title"],
                    str(group_run_id),
                )
            )
        _tell(self.pusher_of, told)

    def cancel_outings_of(
        self, conn: Connection[DictRow], user_id: int, group_id: UUID
    ) -> list[_Told]:
        """The upcoming outings `user_id` organised in the group, cancelled
        as it leaves the group or is taken out (GRUPPI.md §6), in the
        caller's transaction; its repeating outings there stop too
        (TASK-610). The pushes to who goes, to send with tell_cancelled once
        it is over. Its activities on the group's outings go too: the
        members no longer see them (TASK-612, «Who was there», the user's
        choice D5). So do its car rides there (TASK-626, D4)."""
        conn.execute(
            "DELETE FROM group_run_attended a USING group_runs g"
            " WHERE g.id = a.group_run_id AND a.user_id = %s AND g.group_id = %s",
            (user_id, group_id),
        )
        conn.execute(
            "DELETE FROM group_run_rides r USING group_runs g"
            " WHERE g.id = r.group_run_id AND r.user_id = %s AND g.group_id = %s",
            (user_id, group_id),
        )
        return self._cancel_of(conn, user_id, group_id, series_only=False)

    def stop_series_of(
        self, conn: Connection[DictRow], user_id: int, group_id: UUID
    ) -> list[_Told]:
        """The repeating outings `user_id` created in the group stopped, and
        the dates to come of all its series there cancelled, those of a
        series stopped before included, as it becomes a plain member
        (TASK-610, the user's choice of 2026-12-16): only the admin and the
        co-admins have outings that repeat. Its outings alone stay. In the
        caller's transaction; the pushes for tell_cancelled."""
        return self._cancel_of(conn, user_id, group_id, series_only=True)

    def _cancel_of(
        self,
        conn: Connection[DictRow],
        user_id: int,
        group_id: UUID,
        series_only: bool,
    ) -> list[_Told]:
        now = self.now()
        # No date is made any more; the dates to come are cancelled below.
        conn.execute(
            "UPDATE group_run_series SET stopped_at = %s, updated_at = %s"
            " WHERE owner_id = %s AND group_id = %s AND stopped_at IS NULL",
            (now, now, user_id, group_id),
        )
        only = " AND series_id IS NOT NULL" if series_only else ""
        rows = conn.execute(
            "UPDATE group_runs SET cancelled_at = %s WHERE owner_id = %s"
            f" AND group_id = %s AND cancelled_at IS NULL AND starts_at > %s{only}"
            " RETURNING id, title, series_id, starts_at",
            (now, user_id, group_id, now),
        ).fetchall()
        return _once_per_series(
            [
                (
                    _Told(
                        "group_run_cancelled",
                        user_id,
                        _goers(conn, row["id"]),
                        row["id"],
                        row["title"],
                        str(row["id"]),
                    ),
                    row["series_id"],
                )
                for row in sorted(
                    rows, key=lambda one: (one["starts_at"], str(one["id"]))
                )
            ]
        )

    def tell_cancelled(self, told: Sequence[_Told]) -> None:
        """The pushes of cancel_outings_of, after the write; never raises."""
        _tell(self.pusher_of, told)

    def _open_to_answer(
        self, conn: Connection[DictRow], user_id: int, group_run_id: UUID
    ) -> DictRow:
        row = self._seen_row(conn, user_id, group_run_id)
        status = status_of(row, self.now())
        if status == "cancelled":
            raise AccountError(422, "invalid_request", CANCELLED)
        if status == "over":
            raise AccountError(422, "invalid_request", OVER)
        return row

    def go(self, user_id: int, group_run_id: UUID) -> None:
        """«I'm going»: twice is once. Nobody is told (EVENTI.md §6.4). An
        invitation declined is no longer."""
        try:
            with self.database.connect() as conn:
                row = self._open_to_answer(conn, user_id, group_run_id)
                if row["owner_id"] == user_id:
                    return
                self._answer_invite(conn, user_id, group_run_id, None)
                conn.execute(
                    "INSERT INTO group_run_going (group_run_id, user_id, created_at)"
                    " VALUES (%s, %s, %s)"
                    " ON CONFLICT (group_run_id, user_id) DO NOTHING",
                    (group_run_id, user_id, self.now()),
                )
        except pg_errors.ForeignKeyViolation:
            # The group run, or the account, was deleted meanwhile.
            raise AccountError(404, "http_error", NO_GROUP_RUN) from None

    def not_go(self, user_id: int, group_run_id: UUID) -> None:
        """«Not going»: not going already is done already. Its car ride on
        the outing goes too, in the same transaction (TASK-626, D4). Of who
        was invited it declines the invitation: the outing leaves its Feed,
        and nobody is told (TASK-592 part E4c)."""
        with self.database.connect() as conn:
            row = self._open_to_answer(conn, user_id, group_run_id)
            if row["owner_id"] == user_id:
                raise AccountError(422, "invalid_request", ORGANISER_GOES)
            self._answer_invite(conn, user_id, group_run_id, self.now())
            conn.execute(
                "DELETE FROM group_run_going WHERE group_run_id = %s AND user_id = %s",
                (group_run_id, user_id),
            )
            conn.execute(
                "DELETE FROM group_run_rides WHERE group_run_id = %s AND user_id = %s",
                (group_run_id, user_id),
            )

    @staticmethod
    def _answer_invite(
        conn: Connection[DictRow],
        user_id: int,
        group_run_id: UUID,
        declined_at: datetime | None,
    ) -> None:
        """The member's own invitation, if any: declined, or no longer. First
        of what an answer writes: its row is held to the end of the
        transaction, so of two answers at once the last leaves both this and
        group_run_going as it says."""
        conn.execute(
            "UPDATE group_run_invites SET declined_at = %s"
            " WHERE group_run_id = %s AND user_id = %s",
            (declined_at, group_run_id, user_id),
        )

    def before_account_delete(self, user_id: int) -> None:
        """Who goes to a group run of the account not started yet is told it
        is cancelled, before the rows go with the account. Each push reads
        the organiser's name here, while the account is still there, and
        not with notify_all on the push thread, which would find it gone
        (TASK-574); only the sending waits for that thread. Never raises:
        the account is deleted all the same."""
        try:
            pusher = self.pusher_of()
            if pusher is None:
                return
            with self.database.connect() as conn:
                rows = conn.execute(
                    "SELECT id, title, series_id FROM group_runs WHERE owner_id = %s"
                    " AND cancelled_at IS NULL AND starts_at > %s"
                    " ORDER BY starts_at, id",
                    (user_id, self.now()),
                ).fetchall()
                told = _once_per_series(
                    [
                        (
                            _Told(
                                "group_run_cancelled",
                                user_id,
                                _goers(conn, row["id"]),
                                row["id"],
                                row["title"],
                                str(row["id"]),
                            ),
                            row["series_id"],
                        )
                        for row in rows
                    ]
                )
            for event in _events(told):
                pusher.notify(event)
        except Exception:
            log.exception("group runs: who goes was not told of an account deleted")


# --- The reminder ---

Later = Callable[[float, Callable[[], None]], Any]


def _later(delay_s: float, task: Callable[[], None]) -> Any:
    timer = threading.Timer(delay_s, task)
    timer.daemon = True
    timer.start()
    return timer


@dataclass
class GroupRunClock:
    """Looks, every `every_s`, for the group runs starting within
    REMIND_BEFORE, not cancelled and not reminded, and tells who goes once
    (push group_run_soon), the organiser too. Started and stopped with the
    app; the tests call check()."""

    database: Database
    now: Callable[[], datetime]
    # Read when needed: the pusher may be set after this is made.
    pusher_of: PusherOf
    later: Later = _later
    every_s: float = CHECK_EVERY_S
    # More work for each round, after the reminders: the next dates of the
    # repeating outings (TASK-610, group_run_series.install_group_run_series).
    rounds: list[Callable[[], object]] = field(default_factory=list)

    def __post_init__(self) -> None:
        self._lock = threading.Lock()
        self._ticking = threading.Lock()
        self._timer: Any = None
        self._running = False

    def start(self) -> None:
        with self._lock:
            if self._running:
                return
            self._running = True
            self._timer = self.later(self.every_s, self._tick)

    def stop(self) -> None:
        """No more checks; a check under way ends before this returns, so
        the app may close its database right after."""
        with self._lock:
            self._running = False
            timer, self._timer = self._timer, None
        if timer is not None and hasattr(timer, "cancel"):
            timer.cancel()
        with self._ticking:
            pass

    def _tick(self) -> None:
        with self._ticking:
            with self._lock:
                running = self._running
            if not running:
                return
            try:
                self.check()
            except Exception:
                log.exception("group runs: the reminders were not checked")
            for more in self.rounds:
                try:
                    more()
                except Exception:
                    log.exception("group runs: a round was not done")
        with self._lock:
            if self._running:
                self._timer = self.later(self.every_s, self._tick)

    def check(self) -> list[UUID]:
        """The group runs reminded now. The UPDATE marks each before anyone
        is told: another process finds it marked, and tells nobody."""
        now = self.now()
        with self.database.connect() as conn:
            rows = conn.execute(
                "UPDATE group_runs SET reminded_at = %s"
                " WHERE reminded_at IS NULL AND cancelled_at IS NULL"
                " AND starts_at > %s AND starts_at <= %s"
                " RETURNING id, owner_id, title, starts_at",
                (now, now, now + REMIND_BEFORE),
            ).fetchall()
            told = [
                _Told(
                    "group_run_soon",
                    row["owner_id"],
                    (row["owner_id"], *_goers(conn, row["id"])),
                    row["id"],
                    row["title"],
                    f"{row['id']}@{row['starts_at'].isoformat()}",
                )
                for row in rows
            ]
        _tell(self.pusher_of, told)
        return [one.group_run_id for one in told]


# --- The endpoints ---


def group_runs_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> GroupRuns:
    """In the database of the accounts, on the same clock, with the app's
    pusher."""
    return GroupRuns(
        accounts.database,
        accounts.now,
        lambda: getattr(request.app.state, "pusher", None),
        reads_photo_urls(request),
    )


Them = Annotated[GroupRuns, Depends(group_runs_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}
OUTINGS = (
    "true from an app that reads the outings of a group (TASK-495 part C2):"
    " without a route, or for the members only."
)


def group_run_routes() -> APIRouter:
    router = APIRouter(tags=["group runs"], responses=ACCOUNT_ERRORS)

    @router.post("/group-runs", status_code=201)
    def create(
        body: GroupRunRequestBody | GroupOutingRequestBody, runs: Them, user: Me
    ) -> GroupRunDetailBody:
        return runs.create(user.id, body)

    @router.get("/group-runs")
    def row(
        runs: Them,
        user: Me,
        reads: Shown,
        lat: Annotated[float | None, Query(ge=-90, le=90)] = None,
        lon: Annotated[float | None, Query(ge=-180, le=180)] = None,
        outings: Annotated[bool, Query(description=OUTINGS)] = False,
    ) -> GroupRunsBody:
        if (lat is None) != (lon is None):
            raise AccountError(422, "invalid_request", HALF_A_POINT)
        point = None if lat is None or lon is None else (lat, lon)
        return runs.row(user.id, point, reads, outings)

    @router.get("/group-runs/{group_run_id}", responses=NOT_FOUND)
    def get(
        group_run_id: UUID, runs: Them, user: Me, reads: Shown
    ) -> GroupRunDetailBody:
        return runs.get(user.id, group_run_id, reads)

    @router.put("/group-runs/{group_run_id}", responses=NOT_FOUND)
    def change(
        group_run_id: UUID, body: GroupRunChangeBody, runs: Them, user: Me
    ) -> GroupRunDetailBody:
        return runs.change(user.id, group_run_id, body)

    @router.delete("/group-runs/{group_run_id}", status_code=204, responses=NOT_FOUND)
    def cancel(group_run_id: UUID, runs: Them, user: Me) -> Response:
        runs.cancel(user.id, group_run_id)
        return Response(status_code=204)

    @router.put(
        "/group-runs/{group_run_id}/going", status_code=204, responses=NOT_FOUND
    )
    def go(group_run_id: UUID, runs: Them, user: Me) -> Response:
        runs.go(user.id, group_run_id)
        return Response(status_code=204)

    @router.delete(
        "/group-runs/{group_run_id}/going", status_code=204, responses=NOT_FOUND
    )
    def not_go(group_run_id: UUID, runs: Them, user: Me) -> Response:
        runs.not_go(user.id, group_run_id)
        return Response(status_code=204)

    @router.get("/group-runs/{group_run_id}/going", responses=NOT_FOUND)
    def going(
        group_run_id: UUID,
        runs: Them,
        user: Me,
        reads: Shown,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
    ) -> PeoplePageBody:
        return runs.going(user.id, group_run_id, limit, cursor, reads)

    @router.get("/users/{public_id}/group-runs", responses=NOT_FOUND)
    def of_profile(
        public_id: str,
        runs: Them,
        user: Me,
        reads: Shown,
        outings: Annotated[bool, Query(description=OUTINGS)] = False,
    ) -> ProfileGroupRunsBody:
        return runs.of_profile(user.id, public_id, reads, outings)

    return router


def install_group_runs(app: FastAPI) -> None:
    """The group runs, their clock and what they do when an account is
    deleted; after install_accounts and install_push. The clock runs only
    while the app does: install_group_runs wraps the app's lifespan. Without
    a database there is no clock, and the endpoints answer 503."""
    accounts: Accounts | None = app.state.accounts
    if accounts is not None:

        def pusher() -> Pusher | None:
            found: Pusher | None = getattr(app.state, "pusher", None)
            return found

        clock = GroupRunClock(accounts.database, accounts.now, pusher)
        app.state.group_run_clock = clock
        runs = GroupRuns(accounts.database, accounts.now, pusher)
        app.state.before_account_delete.append(runs.before_account_delete)
        _around_lifespan(app, clock)
    app.include_router(group_run_routes())
    # Here, not at the top: outing_invites.py reads this module.
    from shaperoute_api.outing_invites import install_outing_invites

    install_outing_invites(app)


def _around_lifespan(app: FastAPI, clock: GroupRunClock) -> None:
    inner = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(app_: FastAPI) -> AsyncIterator[Any]:
        async with inner(app_) as state:
            clock.start()
            try:
                yield state
            finally:
                clock.stop()

    app.router.lifespan_context = lifespan
