"""The group shapes (TASK-602 part A, ADR-0468, docs/API.md «Group shapes»):
a group draws one big shape together, one member a piece. Cooperative:
nothing here ranks anyone, and a shape whose days run out stays as far as
it got, never «failed».

The shape is a route the engine made before (Draw, a favorite), sent as a
favorite is; nothing here makes or changes a route, and no AI is asked
anything. Its pieces are cut from the line by group_shape_rules.pieces_of,
the same on the phone, and never stored.

The user's choices of 2026-12-08 (tasks/TASK-602.md): any member starts a
shape, and who started it or the group's admin and co-admins cancel it; one
going in a group at a time. Each member takes a free piece, one at a time;
from 2 pieces to as many as the group has members, 20 at most. From 1 to 30
days, 7 by default. The members see the pieces, and who holds or did each,
with name and picture: never a track, a time, a pace or a place of anyone's
run. A piece done is drawn with its planned line.

A piece is done by a run of its holder, saved in the account, recorded by
MuW, of the shape's sport, started within the shape's days, that covers
enough of it (group_shape_rules.piece_done). The app links the run once it
is saved (POST …/pieces/{n}/run): a run saved for anything else never fills
a piece by itself, and the save of a run (activities.py) knows nothing of
this.

Only the members see a shape: for anyone else it is not there (404). A
holder who left the group holds nothing: its piece is free again, read so.
A piece done by who left the group stays done, by «a former member»: no
name, no picture (the user's choice of 2026-12-10, part A2).

Starting shapes is limited (part A2): a shape started counts even once
cancelled, so starting, cancelling and starting again cannot send the
group a push each time. At most STARTED_BY_ACCOUNT in STARTED_WINDOW by one
account, in any group, and STARTED_IN_GROUP in a group by all its members;
past it, 429 and no push. Counted in the database, so every worker of the
API sees the same.

The pushes (push.py), after the write: group_shape_new to the members but
who started it and who muted the group; group_shape_piece_done to the others
who hold or did a piece; group_shape_done to every member but who muted the
group, and to every one who took part; group_shape_ending, the same, a day
before the end, from ShapeClock, a timer of the API's process started and
stopped with the app.
"""

from __future__ import annotations

import json
import logging
import math
import threading
from collections.abc import AsyncIterator, Callable, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Path, Request, Response
from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field
from route_engine.geo import LatLon
from route_engine.track_score import TrackPoint

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.comment_filter import check_comment
from shaperoute_api.comments import CommentRejected
from shaperoute_api.db import Database
from shaperoute_api.favorites import FavoriteRequestBody, _wkt
from shaperoute_api.follows import (
    PersonBody,
    _person,
    apart_sql,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.group_shape_rules import (
    length_m,
    piece_done,
    pieces_of,
    same_sport,
)
from shaperoute_api.groups import NO_GROUP
from shaperoute_api.push import Kind, Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

MAX_TITLE = 60
# How many pieces, and never more than the group's members (choice 2).
MIN_PIECES, MAX_PIECES = 2, 20
# How long a shape lasts, in days (choice 3).
MIN_DAYS, MAX_DAYS, DEFAULT_DAYS = 1, 30, 7
# A run started before the end still counts if linked within GRACE after
# it: the runs still queued on a phone, as the game's challenges.
GRACE = timedelta(hours=3)
# The members are told «1 day left» this long before the end, once, for a
# shape that lasts longer than that.
ENDING_BEFORE = timedelta(days=1)
CHECK_EVERY_S = 15 * 60.0
# The group's page lists this many shapes, the latest first.
LISTED = 20
KEY_PATTERN = r"^[a-z0-9]{8,40}$"
LANGUAGES = ("en", "de", "it", "es", "fr")
# Shapes started, cancelled ones too, in a window (part A2).
STARTED_WINDOW = timedelta(hours=1)
STARTED_BY_ACCOUNT = 3
STARTED_IN_GROUP = 6

NO_SHAPE = "No group shape with this id."
NO_PIECE = "No piece with this number."
NO_RUN = "No activity of yours with this key."
TITLE_WRONG = f"A title is 1 to {MAX_TITLE} characters, on one line."
PEN_UP = "A route drawn with the pen up cannot be a group shape yet."
TOO_MANY_PIECES = "A group shape has at most one piece for each member of the group."
# Text 13 of the user's (tasks/TASK-602.md).
HAS_SHAPE = "The group has a shape going already: wait for it to end."
SHAPE_OVER = "This group shape is over."
PIECE_DONE = "This piece is done already."
PIECE_TAKEN = "Someone holds this piece already."
HOLDING_ALREADY = "You hold a piece of this shape already: leave it first."
NOT_YOUR_PIECE = "You don't hold this piece."
RUN_NOT_RECORDED = "Only an activity recorded with MuW can draw a piece."
RUN_OTHER_SPORT = "This activity is of another sport than the shape's."
RUN_OUTSIDE = "This activity is outside the shape's days."
RUN_USED = "This activity drew another piece of this shape already."
TOO_MANY_STARTED = (
    "Too many group shapes started in an hour: wait a while and try again."
)
ONLY_STARTER_OR_ADMINS = (
    "Only who started the shape, or the group's admin and co-admins, can cancel it."
)

Status = Literal["going", "done", "over", "cancelled"]
PieceState = Literal["free", "held", "done"]


# --- The bodies ---


class GroupShapeRequestBody(FavoriteRequestBody):
    """POST /groups/{group_id}/shapes: the route as a favorite keeps it,
    its title, how many pieces and how many days:
    packages/shared-types/fixtures/group-shape-request.json."""

    model_config = ConfigDict(extra="forbid")

    # A favorite's title is optional; a group shape's is not.
    title: str = Field(description=f"1 to {MAX_TITLE} characters, on one line.")
    pieces: int = Field(ge=MIN_PIECES, le=MAX_PIECES)
    days: int = Field(default=DEFAULT_DAYS, ge=MIN_DAYS, le=MAX_DAYS)


class PieceRunRequestBody(BaseModel):
    """POST /group-shapes/{id}/pieces/{n}/run: the activity of the account
    that drew the piece, by the key the app saved it with."""

    model_config = ConfigDict(extra="forbid")

    key: str = Field(pattern=KEY_PATTERN)


class GroupShapePieceBody(BaseModel):
    n: int
    """From 1, along the line."""
    points: list[LatLon]
    """The piece's planned line, as (lat, lon): what is drawn when it is
    done. Never the track of who did it."""
    length_m: int
    state: PieceState
    person: PersonBody | None
    """Who holds or did it; null when free, when that account is gone, when
    who did it left the group, or when a block stands between it and the
    viewer."""
    mine: bool
    former_member: bool = False
    """Done by who is no longer a member of the group (part A2): shown as
    «a former member», never with a name or a picture."""


class GroupShapeBody(BaseModel):
    """GET /group-shapes/{id}: packages/shared-types/fixtures/group-shape.json."""

    id: UUID
    group_id: UUID
    title: str
    activity: str
    city: str
    shape: str | None
    word: str | None
    style: Literal["round", "block"] | None
    distance_m: int
    route_m: int
    similarity: float
    points: list[LatLon]
    on_foot: list[tuple[int, int]]
    rotation_deg: float | None
    starts_at: datetime
    ends_at: datetime
    status: Status
    done_at: datetime | None
    pieces: list[GroupShapePieceBody]
    pieces_done: int
    started_by: PersonBody | None
    can_cancel: bool


class GroupShapeCardBody(BaseModel):
    """A shape in the group's list, without its line."""

    id: UUID
    title: str
    activity: str
    shape: str | None
    word: str | None
    distance_m: int
    pieces: int
    pieces_done: int
    starts_at: datetime
    ends_at: datetime
    status: Status


class GroupShapesBody(BaseModel):
    """GET /groups/{group_id}/shapes:
    packages/shared-types/fixtures/group-shapes.json."""

    shapes: list[GroupShapeCardBody]


class PieceRunBody(BaseModel):
    """POST /group-shapes/{id}/pieces/{n}/run: how much of the piece the
    activity covered, and whether that drew it; the shape as it is now."""

    done: bool
    covered: float
    shape: GroupShapeBody


# --- Reading ---


def status_of(row: DictRow, now: datetime) -> Status:
    if row["cancelled_at"] is not None:
        return "cancelled"
    if row["done_at"] is not None:
        return "done"
    if now >= row["ends_at"] + GRACE:
        return "over"
    return "going"


def _one_line(title: str) -> str:
    text = title.strip()
    if not 1 <= len(text) <= MAX_TITLE or "\n" in text or "\r" in text:
        raise AccountError(422, "invalid_request", TITLE_WRONG)
    reason = check_comment(text)
    if reason is not None:
        raise CommentRejected(reason)
    return text


def _line(row: DictRow) -> list[LatLon]:
    coordinates: list[list[float]] = json.loads(row["line"])["coordinates"]
    return [(lat, lon) for lon, lat in coordinates]


def _names(group_name: str) -> dict[str, str]:
    """The group's name for the pushes' {group}, the same in each language."""
    return dict.fromkeys(LANGUAGES, group_name)


SHAPE_COLUMNS = (
    "s.id, s.group_id, s.created_by, s.title, s.activity, s.city, s.shape,"
    " s.word, s.style, s.distance_m, s.route_m, s.similarity,"
    " ST_AsGeoJSON(s.line, 15) AS line, s.on_foot, s.rotation_deg, s.pieces,"
    " s.starts_at, s.ends_at, s.cancelled_at, s.done_at, g.name AS group_name"
)


# The pieces as `viewer` sees them: a holder who is no longer a member holds
# nothing; who did a piece and is no longer a member is a former member,
# without a name or a picture; who holds or did a piece is shown unless a
# block or a hiding keeps the two apart.
def _pieces_sql(photo_urls: bool) -> str:
    return (
        "SELECT pc.n, pc.done_at IS NOT NULL AS done,"
        " CASE WHEN pc.done_at IS NOT NULL THEN pc.done_by"
        "  WHEN pc.holder_id IS NOT NULL AND EXISTS (SELECT 1 FROM group_members m"
        "   WHERE m.group_id = %(group)s AND m.user_id = pc.holder_id)"
        "  THEN pc.holder_id END AS who,"
        " (pc.done_at IS NULL AND pc.holder_id IS NOT NULL AND EXISTS ("
        "   SELECT 1 FROM group_members m WHERE m.group_id = %(group)s"
        "   AND m.user_id = pc.holder_id)) AS held,"
        " (pc.done_at IS NOT NULL AND pc.done_by IS NOT NULL AND NOT EXISTS ("
        "   SELECT 1 FROM group_members m WHERE m.group_id = %(group)s"
        "   AND m.user_id = pc.done_by)) AS former,"
        f" {person_columns(photo_urls)}"
        " FROM group_shape_pieces pc"
        " LEFT JOIN users u ON u.id = CASE WHEN pc.done_at IS NOT NULL"
        "  THEN pc.done_by ELSE pc.holder_id END"
        "  AND EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = %(group)s"
        "   AND m.user_id = u.id)"
        f"  AND NOT {apart_sql('%(viewer)s', 'u.id')}"
        " LEFT JOIN profile_photos p ON p.user_id = u.id"
        " WHERE pc.shape_id = %(shape)s ORDER BY pc.n"
    )


def _is_member(conn: Connection[DictRow], group_id: UUID, user_id: int) -> bool:
    return (
        conn.execute(
            "SELECT 1 FROM group_members WHERE group_id = %s AND user_id = %s",
            (group_id, user_id),
        ).fetchone()
        is not None
    )


def _role(conn: Connection[DictRow], group_id: UUID, user_id: int) -> str | None:
    row = conn.execute(
        "SELECT role FROM group_members WHERE group_id = %s AND user_id = %s",
        (group_id, user_id),
    ).fetchone()
    return None if row is None else str(row["role"])


def _shape_row(
    conn: Connection[DictRow], shape_id: UUID, viewer: int, lock: bool = False
) -> DictRow:
    """The shape, for a member of its group only: 404 for anyone else."""
    row = conn.execute(
        f"SELECT {SHAPE_COLUMNS} FROM group_shapes s JOIN groups g ON g.id = s.group_id"
        " WHERE s.id = %s" + (" FOR UPDATE OF s" if lock else ""),
        (shape_id,),
    ).fetchone()
    if row is None or not _is_member(conn, row["group_id"], viewer):
        raise AccountError(404, "http_error", NO_SHAPE)
    return row


@dataclass(frozen=True)
class _Told:
    """Pushes to be sent once the transaction is over."""

    kind: Kind
    actor_id: int | None
    recipients: tuple[int, ...]
    shape_id: UUID
    group_id: UUID
    title: str
    group_name: str
    number: int | None = None


PusherOf = Callable[[], Pusher | None]


def _events(told: Sequence[_Told]) -> list[PushEvent]:
    return [
        PushEvent(
            one.kind,
            # Of nobody's doing (done, ending): told as one's own.
            recipient if one.actor_id is None else one.actor_id,
            recipient,
            text=one.title,
            key=str(one.shape_id) + ("" if one.number is None else f":{one.number}"),
            number=one.number,
            names=_names(one.group_name),
            group_id=one.group_id,
            group_shape_id=one.shape_id,
        )
        for one in told
        for recipient in one.recipients
    ]


def _tell(pusher_of: PusherOf, told: Sequence[_Told]) -> None:
    """After the write, outside the request (Pusher.notify_all); never raises."""
    pusher = pusher_of()
    if pusher is not None:
        pusher.notify_all(_events(told))


def _listeners(
    conn: Connection[DictRow], shape_id: UUID, group_id: UUID
) -> tuple[int, ...]:
    """Who hears of the whole shape: the members but who muted the group,
    and the members who took part in it whatever they muted."""
    rows = conn.execute(
        "SELECT m.user_id FROM group_members m WHERE m.group_id = %(group)s"
        " AND (NOT m.muted OR EXISTS (SELECT 1 FROM group_shape_pieces pc"
        "  WHERE pc.shape_id = %(shape)s"
        "  AND m.user_id IN (pc.holder_id, pc.done_by)))"
        " ORDER BY m.user_id",
        {"group": group_id, "shape": shape_id},
    ).fetchall()
    return tuple(int(row["user_id"]) for row in rows)


def _started_few(
    conn: Connection[DictRow], group_id: UUID, user_id: int, now: datetime
) -> None:
    """429 when the account, or the group, started too many shapes in the
    last STARTED_WINDOW, the cancelled ones too; under the group's lock."""
    since = now - STARTED_WINDOW
    for column, value, most in (
        ("created_by", user_id, STARTED_BY_ACCOUNT),
        ("group_id", group_id, STARTED_IN_GROUP),
    ):
        row = conn.execute(
            f"SELECT count(*) AS n, min(starts_at) AS first FROM group_shapes"
            f" WHERE {column} = %s AND starts_at > %s",
            (value, since),
        ).fetchone()
        assert row is not None
        if int(row["n"]) >= most:
            wait = row["first"] + STARTED_WINDOW - now
            raise AccountError(
                429,
                "too_many_requests",
                TOO_MANY_STARTED,
                max(1, math.ceil(wait.total_seconds())),
            )


def _missing(conn: Connection[DictRow], shape_id: UUID) -> int:
    row = conn.execute(
        "SELECT count(*) AS n FROM group_shape_pieces WHERE shape_id = %s"
        " AND done_at IS NULL",
        (shape_id,),
    ).fetchone()
    assert row is not None
    return int(row["n"])


# --- In the database ---


@dataclass
class GroupShapes:
    """The group shapes, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    pusher_of: PusherOf

    def create(
        self,
        user_id: int,
        group_id: UUID,
        body: GroupShapeRequestBody,
        photo_urls: bool,
    ) -> GroupShapeBody:
        title = _one_line(body.title)
        if body.walks:
            raise AccountError(422, "invalid_request", PEN_UP)
        now = self.now()
        with self.database.connect() as conn:
            group = conn.execute(
                "SELECT id, name FROM groups WHERE id = %s FOR UPDATE", (group_id,)
            ).fetchone()
            if group is None or not _is_member(conn, group_id, user_id):
                raise AccountError(404, "http_error", NO_GROUP)
            members = conn.execute(
                "SELECT count(*) AS n FROM group_members WHERE group_id = %s",
                (group_id,),
            ).fetchone()
            assert members is not None
            if body.pieces > int(members["n"]):
                raise AccountError(422, "invalid_request", TOO_MANY_PIECES)
            _started_few(conn, group_id, user_id, now)
            going = conn.execute(
                "SELECT 1 FROM group_shapes WHERE group_id = %s"
                " AND cancelled_at IS NULL AND done_at IS NULL AND ends_at + %s > %s",
                (group_id, GRACE, now),
            ).fetchone()
            if going is not None:
                raise AccountError(409, "http_error", HAS_SHAPE)
            row = conn.execute(
                "INSERT INTO group_shapes (group_id, created_by, title, activity,"
                " city, shape, word, style, distance_m, route_m, similarity, line,"
                " on_foot, rotation_deg, pieces, starts_at, ends_at)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,"
                " ST_GeomFromText(%s, 4326), %s, %s, %s, %s, %s) RETURNING id",
                (
                    group_id,
                    user_id,
                    title,
                    body.activity,
                    body.city,
                    body.shape,
                    body.word,
                    body.style,
                    body.distance_m,
                    body.route_m,
                    body.similarity,
                    _wkt(body.points),
                    Jsonb([list(stretch) for stretch in body.on_foot]),
                    body.rotation_deg,
                    body.pieces,
                    now,
                    now + timedelta(days=body.days),
                ),
            ).fetchone()
            assert row is not None
            shape_id: UUID = row["id"]
            conn.execute(
                "INSERT INTO group_shape_pieces (shape_id, n)"
                " SELECT %s, generate_series(1, %s)",
                (shape_id, body.pieces),
            )
            others = conn.execute(
                "SELECT user_id FROM group_members WHERE group_id = %s"
                " AND user_id <> %s AND NOT muted ORDER BY user_id",
                (group_id, user_id),
            ).fetchall()
            told = [
                _Told(
                    "group_shape_new",
                    user_id,
                    tuple(int(o["user_id"]) for o in others),
                    shape_id,
                    group_id,
                    title,
                    str(group["name"]),
                )
            ]
            shape = self._body(conn, shape_id, user_id, photo_urls)
        _tell(self.pusher_of, told)
        return shape

    def listed(self, user_id: int, group_id: UUID) -> GroupShapesBody:
        now = self.now()
        with self.database.connect() as conn:
            if not _is_member(conn, group_id, user_id):
                raise AccountError(404, "http_error", NO_GROUP)
            rows = conn.execute(
                "SELECT s.id, s.title, s.activity, s.shape, s.word, s.distance_m,"
                " s.pieces, s.starts_at, s.ends_at, s.cancelled_at, s.done_at,"
                " (SELECT count(*) FROM group_shape_pieces pc WHERE pc.shape_id = s.id"
                "  AND pc.done_at IS NOT NULL) AS pieces_done"
                " FROM group_shapes s WHERE s.group_id = %s"
                " ORDER BY s.starts_at DESC, s.id LIMIT %s",
                (group_id, LISTED),
            ).fetchall()
        return GroupShapesBody(
            shapes=[
                GroupShapeCardBody(
                    id=row["id"],
                    title=row["title"],
                    activity=row["activity"],
                    shape=row["shape"],
                    word=row["word"],
                    distance_m=row["distance_m"],
                    pieces=row["pieces"],
                    pieces_done=row["pieces_done"],
                    starts_at=row["starts_at"],
                    ends_at=row["ends_at"],
                    status=status_of(row, now),
                )
                for row in rows
            ]
        )

    def detail(self, user_id: int, shape_id: UUID, photo_urls: bool) -> GroupShapeBody:
        with self.database.connect() as conn:
            _shape_row(conn, shape_id, user_id)
            return self._body(conn, shape_id, user_id, photo_urls)

    def cancel(self, user_id: int, shape_id: UUID) -> None:
        now = self.now()
        with self.database.connect() as conn:
            row = _shape_row(conn, shape_id, user_id, lock=True)
            if row["created_by"] != user_id and _role(
                conn, row["group_id"], user_id
            ) not in ("admin", "coadmin"):
                raise AccountError(403, "http_error", ONLY_STARTER_OR_ADMINS)
            if status_of(row, now) != "going":
                raise AccountError(409, "http_error", SHAPE_OVER)
            conn.execute(
                "UPDATE group_shapes SET cancelled_at = %s WHERE id = %s",
                (now, shape_id),
            )

    def take(
        self, user_id: int, shape_id: UUID, n: int, photo_urls: bool
    ) -> GroupShapeBody:
        now = self.now()
        with self.database.connect() as conn:
            row = _shape_row(conn, shape_id, user_id, lock=True)
            # A piece is taken only before the end, not in the grace.
            if status_of(row, now) != "going" or now >= row["ends_at"]:
                raise AccountError(409, "http_error", SHAPE_OVER)
            piece = self._piece(conn, row, n)
            if piece["done_at"] is not None:
                raise AccountError(409, "http_error", PIECE_DONE)
            if piece["holder_id"] == user_id:
                return self._body(conn, shape_id, user_id, photo_urls)
            if piece["holder_id"] is not None and _is_member(
                conn, row["group_id"], piece["holder_id"]
            ):
                raise AccountError(409, "http_error", PIECE_TAKEN)
            holding = conn.execute(
                "SELECT 1 FROM group_shape_pieces WHERE shape_id = %s"
                " AND holder_id = %s AND done_at IS NULL",
                (shape_id, user_id),
            ).fetchone()
            if holding is not None:
                raise AccountError(409, "http_error", HOLDING_ALREADY)
            conn.execute(
                "UPDATE group_shape_pieces SET holder_id = %s, held_at = %s"
                " WHERE shape_id = %s AND n = %s",
                (user_id, now, shape_id, n),
            )
            return self._body(conn, shape_id, user_id, photo_urls)

    def leave(
        self, user_id: int, shape_id: UUID, n: int, photo_urls: bool
    ) -> GroupShapeBody:
        with self.database.connect() as conn:
            row = _shape_row(conn, shape_id, user_id, lock=True)
            piece = self._piece(conn, row, n)
            if piece["done_at"] is not None:
                raise AccountError(409, "http_error", PIECE_DONE)
            if piece["holder_id"] != user_id:
                raise AccountError(409, "http_error", NOT_YOUR_PIECE)
            conn.execute(
                "UPDATE group_shape_pieces SET holder_id = NULL, held_at = NULL"
                " WHERE shape_id = %s AND n = %s",
                (shape_id, n),
            )
            return self._body(conn, shape_id, user_id, photo_urls)

    def drew(
        self,
        user_id: int,
        shape_id: UUID,
        n: int,
        body: PieceRunRequestBody,
        photo_urls: bool,
    ) -> PieceRunBody:
        """The run of key `body.key` judged against piece `n`; the piece is
        done when it covers enough of it. Nothing is kept of a run that does
        not: the app says how far it was."""
        now = self.now()
        with self.database.connect() as conn:
            row = _shape_row(conn, shape_id, user_id)
            self._held(conn, row, n, user_id, now)
            run = conn.execute(
                "SELECT r.id, r.activity, r.source, r.started_at,"
                " (SELECT array_agg(ARRAY[ST_Y(pt.geom), ST_X(pt.geom), ST_M(pt.geom)]"
                "  ORDER BY pt.path[1]) FROM ST_DumpPoints(r.track) pt) AS fixes"
                " FROM runs r WHERE r.user_id = %s AND r.key = %s",
                (user_id, body.key),
            ).fetchone()
            if run is None:
                raise AccountError(404, "http_error", NO_RUN)
            if run["source"] != "muw":
                raise AccountError(422, "invalid_request", RUN_NOT_RECORDED)
            if not same_sport(row["activity"], run["activity"]):
                raise AccountError(422, "invalid_request", RUN_OTHER_SPORT)
            if not row["starts_at"] <= run["started_at"] <= row["ends_at"]:
                raise AccountError(422, "invalid_request", RUN_OUTSIDE)
            used = conn.execute(
                "SELECT 1 FROM group_shape_pieces WHERE shape_id = %s"
                " AND done_run_id = %s",
                (shape_id, run["id"]),
            ).fetchone()
            if used is not None:
                raise AccountError(409, "http_error", RUN_USED)
        # The judging, out of any transaction: it is the heavy part.
        track = [
            TrackPoint(lat=lat, lon=lon, time_s=m) for lat, lon, m in run["fixes"] or []
        ]
        cut = pieces_of(_line(row), int(row["pieces"]))[n - 1]
        check = piece_done(track, cut, float(row["similarity"]))
        told: list[_Told] = []
        with self.database.connect() as conn:
            if check.done:
                row = _shape_row(conn, shape_id, user_id, lock=True)
                self._held(conn, row, n, user_id, self.now())
                conn.execute(
                    "UPDATE group_shape_pieces SET done_by = %s, done_run_id = %s,"
                    " covered = %s, done_at = %s WHERE shape_id = %s AND n = %s",
                    (user_id, run["id"], check.covered, now, shape_id, n),
                )
                others = conn.execute(
                    "SELECT DISTINCT m.user_id FROM group_members m"
                    " JOIN group_shape_pieces pc ON pc.shape_id = %(shape)s"
                    " AND m.user_id IN (pc.holder_id, pc.done_by)"
                    " WHERE m.group_id = %(group)s AND m.user_id <> %(me)s"
                    " ORDER BY m.user_id",
                    {"shape": shape_id, "group": row["group_id"], "me": user_id},
                ).fetchall()
                told.append(
                    _Told(
                        "group_shape_piece_done",
                        user_id,
                        tuple(int(o["user_id"]) for o in others),
                        shape_id,
                        row["group_id"],
                        row["title"],
                        row["group_name"],
                        number=n,
                    )
                )
                if _missing(conn, shape_id) == 0:
                    conn.execute(
                        "UPDATE group_shapes SET done_at = %s WHERE id = %s",
                        (now, shape_id),
                    )
                    told.append(
                        _Told(
                            "group_shape_done",
                            None,
                            _listeners(conn, shape_id, row["group_id"]),
                            shape_id,
                            row["group_id"],
                            row["title"],
                            row["group_name"],
                        )
                    )
            shape = self._body(conn, shape_id, user_id, photo_urls)
        _tell(self.pusher_of, told)
        return PieceRunBody(done=check.done, covered=check.covered, shape=shape)

    # --- Helpers ---

    def _piece(self, conn: Connection[DictRow], row: DictRow, n: int) -> DictRow:
        if not 1 <= n <= int(row["pieces"]):
            raise AccountError(404, "http_error", NO_PIECE)
        piece = conn.execute(
            "SELECT n, holder_id, done_at FROM group_shape_pieces"
            " WHERE shape_id = %s AND n = %s FOR UPDATE",
            (row["id"], n),
        ).fetchone()
        if piece is None:
            raise AccountError(404, "http_error", NO_PIECE)
        return piece

    def _held(
        self,
        conn: Connection[DictRow],
        row: DictRow,
        n: int,
        user_id: int,
        now: datetime,
    ) -> DictRow:
        """Piece `n`, held by `user_id` and not done, of a shape going."""
        if status_of(row, now) != "going":
            raise AccountError(409, "http_error", SHAPE_OVER)
        piece = self._piece(conn, row, n)
        if piece["done_at"] is not None:
            raise AccountError(409, "http_error", PIECE_DONE)
        if piece["holder_id"] != user_id:
            raise AccountError(409, "http_error", NOT_YOUR_PIECE)
        return piece

    def _body(
        self,
        conn: Connection[DictRow],
        shape_id: UUID,
        viewer: int,
        photo_urls: bool,
    ) -> GroupShapeBody:
        row = conn.execute(
            f"SELECT {SHAPE_COLUMNS} FROM group_shapes s"
            " JOIN groups g ON g.id = s.group_id WHERE s.id = %s",
            (shape_id,),
        ).fetchone()
        assert row is not None
        points = _line(row)
        cut = pieces_of(points, int(row["pieces"]))
        rows = conn.execute(
            _pieces_sql(photo_urls),
            {"group": row["group_id"], "viewer": viewer, "shape": shape_id},
        ).fetchall()
        pieces: list[GroupShapePieceBody] = []
        for piece in rows:
            state: PieceState = (
                "done" if piece["done"] else "held" if piece["held"] else "free"
            )
            line = cut[int(piece["n"]) - 1]
            pieces.append(
                GroupShapePieceBody(
                    n=piece["n"],
                    points=line,
                    length_m=round(length_m(line)),
                    state=state,
                    person=(
                        None
                        if state == "free" or piece["username"] is None
                        else _person(piece)
                    ),
                    mine=state != "free" and piece["who"] == viewer,
                    former_member=bool(piece["former"]),
                )
            )
        starter = None
        if row["created_by"] is not None:
            found = conn.execute(
                f"SELECT {person_columns(photo_urls)} FROM users u"
                " LEFT JOIN profile_photos p ON p.user_id = u.id WHERE u.id = %s"
                f" AND NOT {apart_sql('%s', 'u.id')}",
                (row["created_by"], viewer),
            ).fetchone()
            starter = None if found is None else _person(found)
        now = self.now()
        status = status_of(row, now)
        can_cancel = status == "going" and (
            row["created_by"] == viewer
            or _role(conn, row["group_id"], viewer) in ("admin", "coadmin")
        )
        return GroupShapeBody(
            id=row["id"],
            group_id=row["group_id"],
            title=row["title"],
            activity=row["activity"],
            city=row["city"],
            shape=row["shape"],
            word=row["word"],
            style=row["style"],
            distance_m=row["distance_m"],
            route_m=row["route_m"],
            similarity=row["similarity"],
            points=points,
            on_foot=[(int(a), int(b)) for a, b in row["on_foot"]],
            rotation_deg=row["rotation_deg"],
            starts_at=row["starts_at"],
            ends_at=row["ends_at"],
            status=status,
            done_at=row["done_at"],
            pieces=pieces,
            pieces_done=sum(1 for p in pieces if p.state == "done"),
            started_by=starter,
            can_cancel=can_cancel,
        )


# --- «1 day left» ---

Later = Callable[[float, Callable[[], None]], Any]


def _later(delay_s: float, task: Callable[[], None]) -> Any:
    timer = threading.Timer(delay_s, task)
    timer.daemon = True
    timer.start()
    return timer


@dataclass
class ShapeClock:
    """Looks, every `every_s`, for the shapes within ENDING_BEFORE of their
    end, and tells their group once (group_shape_ending). Started and
    stopped with the app; the tests call check()."""

    database: Database
    now: Callable[[], datetime]
    # Read when needed: the pusher may be set after this is made.
    pusher_of: PusherOf
    later: Later = _later
    every_s: float = CHECK_EVERY_S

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
        """No more checks; a check under way ends before this returns."""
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
                log.exception("group shapes: the ending shapes were not checked")
        with self._lock:
            if self._running:
                self._timer = self.later(self.every_s, self._tick)

    def check(self) -> list[UUID]:
        """The shapes told now: going, a day or less to their end, longer
        than a day in all, and not told before."""
        now = self.now()
        with self.database.connect() as conn:
            rows = conn.execute(
                "UPDATE group_shapes s SET ending_told_at = %(now)s FROM groups g"
                " WHERE g.id = s.group_id AND s.done_at IS NULL"
                " AND s.cancelled_at IS NULL AND s.ending_told_at IS NULL"
                " AND s.starts_at < s.ends_at - %(before)s"
                " AND s.ends_at - %(before)s <= %(now)s AND %(now)s < s.ends_at"
                " RETURNING s.id, s.group_id, s.title, g.name AS group_name",
                {"now": now, "before": ENDING_BEFORE},
            ).fetchall()
            told = [
                _Told(
                    "group_shape_ending",
                    None,
                    _listeners(conn, row["id"], row["group_id"]),
                    row["id"],
                    row["group_id"],
                    row["title"],
                    row["group_name"],
                    number=_missing(conn, row["id"]),
                )
                for row in rows
            ]
        _tell(self.pusher_of, told)
        return [row["id"] for row in rows]


# --- The endpoints ---


def group_shapes_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> GroupShapes:
    """In the database of the accounts, on the same clock."""
    return GroupShapes(
        accounts.database,
        accounts.now,
        lambda: getattr(request.app.state, "pusher", None),
    )


Shapes = Annotated[GroupShapes, Depends(group_shapes_of)]
Me = Annotated[UserBody, Depends(current_user)]
Piece = Annotated[int, Path(ge=1, le=MAX_PIECES)]
ERRORS: dict[int | str, dict[str, Any]] = {
    403: {"model": ErrorBody},
    404: {"model": ErrorBody},
    409: {"model": ErrorBody},
}


def group_shape_routes() -> APIRouter:
    router = APIRouter(tags=["groups"], responses={**ACCOUNT_ERRORS, **ERRORS})

    @router.post("/groups/{group_id}/shapes", status_code=201)
    def create_group_shape(
        group_id: UUID,
        body: GroupShapeRequestBody,
        request: Request,
        shapes: Shapes,
        user: Me,
    ) -> GroupShapeBody:
        return shapes.create(user.id, group_id, body, reads_photo_urls(request))

    @router.get("/groups/{group_id}/shapes")
    def group_shapes(group_id: UUID, shapes: Shapes, user: Me) -> GroupShapesBody:
        return shapes.listed(user.id, group_id)

    @router.get("/group-shapes/{shape_id}")
    def group_shape(
        shape_id: UUID, request: Request, shapes: Shapes, user: Me
    ) -> GroupShapeBody:
        return shapes.detail(user.id, shape_id, reads_photo_urls(request))

    @router.delete("/group-shapes/{shape_id}", status_code=204)
    def cancel_group_shape(shape_id: UUID, shapes: Shapes, user: Me) -> Response:
        shapes.cancel(user.id, shape_id)
        return Response(status_code=204)

    @router.put("/group-shapes/{shape_id}/pieces/{n}")
    def take_piece(
        shape_id: UUID, n: Piece, request: Request, shapes: Shapes, user: Me
    ) -> GroupShapeBody:
        return shapes.take(user.id, shape_id, n, reads_photo_urls(request))

    @router.delete("/group-shapes/{shape_id}/pieces/{n}")
    def leave_piece(
        shape_id: UUID, n: Piece, request: Request, shapes: Shapes, user: Me
    ) -> GroupShapeBody:
        return shapes.leave(user.id, shape_id, n, reads_photo_urls(request))

    @router.post("/group-shapes/{shape_id}/pieces/{n}/run")
    def draw_piece(
        shape_id: UUID,
        n: Piece,
        body: PieceRunRequestBody,
        request: Request,
        shapes: Shapes,
        user: Me,
    ) -> PieceRunBody:
        return shapes.drew(user.id, shape_id, n, body, reads_photo_urls(request))

    return router


def install_group_shapes(app: FastAPI) -> None:
    """The shapes and their clock; after install_accounts, install_push and
    install_groups. The clock runs only while the app does. Without a
    database there is no clock, and the endpoints answer 503."""
    accounts: Accounts | None = app.state.accounts
    if accounts is not None:
        clock = ShapeClock(
            accounts.database,
            accounts.now,
            lambda: getattr(app.state, "pusher", None),
        )
        app.state.group_shape_clock = clock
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
    app.include_router(group_shape_routes())
