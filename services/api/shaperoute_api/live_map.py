"""The Live map (TASK-592 part A, ADR-0456, docs/API.md, «Live map»): who is
active now, as dots on a map, only for who turned it on.

GET and PUT /me/live-map are the account's choice of who may see it there:
`nobody` (the start), `followers` or `everyone`. `everyone` needs the
account to have said «I am 18 or older» (`adult`), once: only when it said so
is kept, the age is never checked.

PUT /me/live-shares/{id}/map puts a live share of the account on the map,
DELETE takes it off. The map keeps no position of its own: it reads the
points the share already has (live_shares.py), which go as they go today.

`nobody` takes the account's shares off the map, and takes back what the map
gave by itself (the user's choice 28, 2026-12-25): the share the app made
for the map at the start of an activity, without a link and for the
followers, leaves their Feed too and stops. The app says which one it is
when it puts it on the map (`made_for_map`). The phone that records gets
410 at its next update and sends no more. A share the person started is
only off the map; and one made for the map goes on, out of the followers'
Feed, for what was added to it or counts on it (_KEPT_SQL): a link,
somebody it was sent to, everyone in the Feed, a safety check-in still open
or whose contacts were warned.

GET /live-map?south=&west=&north=&east= is what a signed-in viewer sees in
that box. The owner and its followers get the last point as the phone sent
it. Anyone else, when the owner chose `everyone`, gets only the centre of a
cell CELL_M wide, as it was STRANGER_DELAY before the start of the minute
(the user's choice 15, 2026-12-10), and never later than STRANGER_DELAY
before the server last heard from the phone: the last minutes of an
activity are never shown to a stranger, whether it ends with «finished» or
the phone just goes silent, and an activity shorter than that never shows
at all. And nothing while that place, or the centre of its cell, is within
HIDDEN_NOW_M of where the person is now (the user's choice 17,
2026-12-12): who walks, swims or stands still has moved less than a cell
in those minutes, and the cell shown would be the one it is in, the
arrival's when it has arrived. Who stands still is not shown however the
phone tells it: nothing in a pause, and nothing when the latest point is
STILL_AFTER older than the latest update (a phone that is not moving
sends updates without points, and the place of five minutes before the
last point would stay on the map for the whole stop). And a stop is not
shown once the person has left it either (the user's choice 19,
2026-12-12): nothing while that place is within HIDDEN_NOW_M of where the
person was one more STRANGER_DELAY before, so a place shows only when the
person was moving into it and out of it, and after a stop the dot comes
back about five minutes later. And a short stop is not shown either (the
user's choice 20, 2026-12-12): nothing while the place of a minute
before, or of a minute after, is within STILL_M of it. Moving, the phone
sends a point every few seconds; standing still it sends none, so the
place of the minute after is the same point. Every stop of two minutes
and more is hidden; a stop of D minutes still shows, for a whole minute,
when D < 2 - 100/v_in - 100/v_out (v in m/min): under ~0.7 minutes
running, ~1.8 driving. Who goes slower than 6 km/h for a minute blinks
off for strangers. And nothing while
that place, or the centre of its cell, is within HIDDEN_START_M of where
the share began: the place a share starts from, and often ends at, is
never shown. A
point carries the time of the phone that took it; the delay is counted on
the server's clock: by as much as the latest point was behind the server
when its update came (a phone with a slow clock, points that waited for
the network, a pause that sends no points), a stranger sees further back.
The box of the map is matched
against the place each viewer gets, so moving the box tells a stranger
nothing about where somebody is now. Never across a block or a hidden
account. The exact position of a stranger never leaves the server, and
the log never writes a position (ADR-0092).
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request, Response
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict

from shaperoute_api.access import RateLimiter, refuse
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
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
    followed_by_sql,
    person_columns,
)
from shaperoute_api.live_shares import (
    MAY_SEE_SQL,
    SHARE_ENDED,
    UNKNOWN_SHARE,
    _stop,
)
from shaperoute_api.schemas import ErrorBody

# The user's choices of 2026-12-08 (tasks/TASK-592.md, choices 1, 4 and 10).
CELL_M = 500.0
HIDDEN_START_M = 500.0
# The user's choice 17 (2026-12-12): no dot for a stranger while the place
# it would see is this near to where the person is now. Who is slow or
# still is not shown to strangers at all.
HIDDEN_NOW_M = 500.0
# A phone that stands still sends no point (nothing in a pause, nothing
# under five metres): updates without a point for this long are a stop.
# Moving, a point is at most a few seconds older than its update. By the
# phone's clock against the server's: one this far behind is not shown to
# strangers at all.
STILL_AFTER = timedelta(minutes=2)
# The user's choice 20 (2026-12-12): no dot for a stranger while the place
# it would see is this near to the place of a minute before or after it,
# 6 km/h over a minute, as HIDDEN_NOW_M over STRANGER_DELAY.
STILL_M = 100.0
STILL_LOOK = timedelta(minutes=1)
STRANGER_EVERY = timedelta(minutes=1)
# The user's choice 15 (2026-12-10): a stranger sees where somebody was
# five minutes ago, so the end of an activity never shows.
STRANGER_DELAY = timedelta(minutes=5)
# A phone sends every 15 s while moving and every 60 s while paused: a share
# silent for this long is a phone that went away, not somebody out.
STALE_AFTER = timedelta(minutes=10)
MAX_DOTS = 200
# The app asks every 30 s, and again when the map moves.
MAP_VIEWS_PER_MINUTE = 30
# Metres in a degree of latitude, and of longitude at the equator.
M_PER_DEG = 111_320.0
# Around the box asked for, in degrees: a stranger's cell may have its
# centre inside the box while the point itself is just outside.
BOX_MARGIN_DEG = 0.02

ADULT_NEEDED = "To be seen by everyone, confirm that you are 18 or older."
MAP_IS_OFF = "The Live map is off for this account: turn it on first."
BAD_BOX = "The box needs south below north, within the world."
TOO_MANY_MAP_VIEWS = "Too many requests for the Live map in a minute: wait a moment."

MapAudience = Literal["nobody", "followers", "everyone"]
DotState = Literal["live", "paused"]


class LiveMapPrefRequestBody(BaseModel):
    """PUT /me/live-map: packages/shared-types/fixtures/live-map-pref-request.json."""

    model_config = ConfigDict(extra="forbid")

    audience: MapAudience
    adult: bool = False
    """«I am 18 or older», said now. Kept from the first time on."""


class LiveMapPrefBody(BaseModel):
    """Who may see the account on the Live map."""

    audience: MapAudience
    adult_confirmed: bool


class LiveMapShareRequestBody(BaseModel):
    """PUT /me/live-shares/{id}/map, which may come without a body:
    packages/shared-types/fixtures/live-map-share-request.json."""

    model_config = ConfigDict(extra="forbid")

    made_for_map: bool = False
    """The app has just made this share by itself, for the map: «Nobody»
    takes it back (LiveMap.choose). Not said, the share is the person's
    own."""


class LiveMapDotBody(BaseModel):
    """Somebody active now. `exact` is the last point the phone sent, for
    the owner and its followers; otherwise `lat` and `lon` are the centre of
    a cell, and `share_id` is null."""

    person: PersonBody
    activity: str
    state: DotState
    lat: float
    lon: float
    exact: bool
    mine: bool
    share_id: str | None
    """GET /live-shares/{id} shows it, for who may open it."""
    distance_m: int | None = None
    duration_s: int | None = None


class LiveMapBody(BaseModel):
    """GET /live-map: packages/shared-types/fixtures/live-map.json."""

    dots: list[LiveMapDotBody]
    more: bool
    """More people in the box than one answer holds: zoom in."""


# --- On a plane, in metres ---


def cell_centre(lat: float, lon: float) -> tuple[float, float]:
    """The centre of the cell of CELL_M a side that holds the point, as
    (lat, lon). The cells are laid on a plane in metres: rows along the
    parallels, each cut into cells along its own middle parallel, so a cell
    is CELL_M wide at every latitude. Every point of a cell gives the same
    centre, at most CELL_M / √2 away."""
    row = math.floor(lat * M_PER_DEG / CELL_M)
    centre_lat = (row + 0.5) * CELL_M / M_PER_DEG
    # Metres in a degree of longitude on this row; never zero at the poles.
    m_per_deg_lon = M_PER_DEG * max(math.cos(math.radians(centre_lat)), 0.01)
    column = math.floor(lon * m_per_deg_lon / CELL_M)
    centre_lon = (column + 0.5) * CELL_M / m_per_deg_lon
    # To the sixth decimal, a tenth of a metre: enough for a dot.
    return (
        round(min(90.0, max(-90.0, centre_lat)), 6),
        round(min(180.0, max(-180.0, centre_lon)), 6),
    )


def distance_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Between two (lat, lon), over the sphere."""
    lat_a, lon_a, lat_b, lon_b = map(math.radians, (*a, *b))
    h = (
        math.sin((lat_b - lat_a) / 2) ** 2
        + math.cos(lat_a) * math.cos(lat_b) * math.sin((lon_b - lon_a) / 2) ** 2
    )
    return 2 * 6_371_000.0 * math.asin(min(1.0, math.sqrt(h)))


@dataclass(frozen=True)
class Box:
    """What the map shows, in degrees. `west` above `east` is a box across
    the 180th meridian."""

    south: float
    west: float
    north: float
    east: float

    def holds(self, lat: float, lon: float) -> bool:
        if not self.south <= lat <= self.north:
            return False
        if self.west <= self.east:
            return self.west <= lon <= self.east
        return lon >= self.west or lon <= self.east


# --- In the SQL ---

# The shares on the map that show something now, as the viewer %(viewer)s
# may see them: its own; or, not kept apart from the owner, a follower's
# view when the owner chose the followers or everyone, a stranger's when it
# chose everyone. `near` is who gets the point itself; `last` the latest
# point, `slow` the latest one taken by %(slow)s (stranger_time), `first`
# the first. A point's `at` is the phone's: `last.at - s.updated_at` is how
# far behind the server's clock the latest point was when its update came,
# and `slow` goes back by as much. Never forward: a phone ahead of the
# server only shows later. And never later than %(delay)s before the
# server last heard from the phone (`s.updated_at`): a share that goes
# silent without ending stops there, it does not play its last minutes.
# By the server's clock: a stranger's place is of %(slow)s (stranger_time),
# and never later than %(delay)s before the server last heard from the
# phone. By the phone's: as much further back as the latest point was
# behind the server when its update came.
_BY_SERVER = "LEAST(%(slow)s, s.updated_at - %(delay)s)"
_BY_PHONE = f"{_BY_SERVER} + LEAST(last.at - s.updated_at, interval '0')"


def _look(name: str, moved: str) -> str:
    """The latest point by the phone's clock up to the threshold, `moved`
    by as much, among the points that had reached the server by then
    (migration 0121, `received_at`): whatever the phone's clock did, a
    point that came that long ago was taken that long ago. One step of the
    index (share_id, at, id)."""
    return (
        " LEFT JOIN LATERAL (SELECT lat, lon FROM live_share_points"
        " WHERE share_id = s.id"
        f" AND at <= {_BY_PHONE}{moved}"
        f" AND received_at <= {_BY_SERVER}{moved}"
        f" ORDER BY at DESC, id DESC LIMIT 1) {name} ON TRUE"
    )


# A follower is one of before the share began (the user's choice 16,
# 2026-12-12): who follows later sees it as anybody else.
_FOLLOWER_SQL = followed_by_sql("%(viewer)s", "s.user_id", "s.created_at")
_NEAR_SQL = f"(s.user_id = %(viewer)s OR {_FOLLOWER_SQL})"
_SEEN_SQL = (
    "SELECT s.id AS share_id, s.activity, s.paused, s.stats,"
    f" {person_columns(True)},"
    " s.user_id = %(viewer)s AS mine,"
    f" {_NEAR_SQL} AS near,"
    f" {MAY_SEE_SQL} AS opens,"
    " s.updated_at - last.at AS no_point_for,"
    " last.lat AS lat, last.lon AS lon, slow.lat AS slow_lat, slow.lon AS slow_lon,"
    " earlier.lat AS earlier_lat, earlier.lon AS earlier_lon,"
    " before.lat AS before_lat, before.lon AS before_lon,"
    " after.lat AS after_lat, after.lon AS after_lon,"
    " first.lat AS first_lat, first.lon AS first_lon"
    " FROM live_map_shares ms"
    " JOIN live_shares s ON s.id = ms.share_id"
    " JOIN live_map_prefs m ON m.user_id = s.user_id"
    " JOIN users u ON u.id = s.user_id"
    " LEFT JOIN profile_photos p ON p.user_id = u.id"
    " JOIN LATERAL (SELECT lat, lon, at FROM live_share_points"
    " WHERE share_id = s.id ORDER BY id DESC LIMIT 1) last ON TRUE"
    " JOIN LATERAL (SELECT lat, lon FROM live_share_points"
    " WHERE share_id = s.id ORDER BY id LIMIT 1) first ON TRUE" + _look("slow", "")
    # Where it was one more %(delay)s before `slow`.
    + _look("earlier", " - %(delay)s")
    # Where it was a %(look)s before and after `slow`. `after` is never
    # later than the latest point: `slow` is at least %(delay)s before it.
    + _look("before", " - %(look)s")
    + _look("after", " + %(look)s")
    + " WHERE s.stopped_at IS NULL AND s.finished_at IS NULL"
    " AND s.expires_at > %(now)s AND s.updated_at > %(fresh)s"
    " AND m.audience <> 'nobody'"
    " AND (s.user_id = %(viewer)s OR (NOT "
    + apart_sql("%(viewer)s", "s.user_id")
    + " AND (m.audience = 'everyone' OR "
    + _FOLLOWER_SQL
    + ")))"
)
# The place the viewer gets: the latest for who is near, the slow one for
# anyone else. The box is matched against this one, never against a place
# the viewer does not get: otherwise a stranger moving the box would learn
# where somebody is now. No slow place yet, no row.
_SHOWN_LAT = f"(CASE WHEN {_NEAR_SQL} THEN last.lat ELSE slow.lat END)"
_SHOWN_LON = f"(CASE WHEN {_NEAR_SQL} THEN last.lon ELSE slow.lon END)"
# Those in the box the map shows, whoever is nearest to the viewer first.
DOTS_SQL = (
    _SEEN_SQL + f" AND {_SHOWN_LAT} BETWEEN %(south)s AND %(north)s"
    " AND (%(all_lon)s"
    f" OR (NOT %(across)s AND {_SHOWN_LON} BETWEEN %(west)s AND %(east)s)"
    f" OR (%(across)s AND ({_SHOWN_LON} >= %(west)s OR {_SHOWN_LON} <= %(east)s)))"
    " ORDER BY near DESC, s.created_at DESC, s.id"
    " LIMIT %(limit)s"
)
# Those of one account, %(owner)s, the newest first.
OWNER_SQL = _SEEN_SQL + " AND s.user_id = %(owner)s ORDER BY s.created_at DESC, s.id"


def stranger_time(now: datetime) -> datetime:
    """The latest moment a stranger sees anything of: STRANGER_DELAY
    before the start of the minute. Between five and six minutes ago."""
    return now.replace(second=0, microsecond=0) - STRANGER_DELAY


def _dot(row: DictRow) -> LiveMapDotBody | None:
    """What the viewer gets of a share on the map; None for a stranger's
    share that shows nothing yet (its first STRANGER_DELAY), or was too
    near where it began, or is still too near where it was then, or
    stands still, or stood still there, even for a short while."""
    stats: dict[str, Any] = row["stats"] or {}
    near: bool = row["near"]
    if near:
        lat, lon = row["lat"], row["lon"]
    else:
        if row["slow_lat"] is None:
            return None
        # A stop, as the phone tells it: a pause, or updates without a
        # point. The place of before it would stay on the map all along.
        if row["paused"] or row["no_point_for"] >= STILL_AFTER:
            return None
        slow = (row["slow_lat"], row["slow_lon"])
        first = (row["first_lat"], row["first_lon"])
        latest = (row["lat"], row["lon"])
        lat, lon = cell_centre(*slow)
        # Neither that place nor the dot, the centre of its cell (up to
        # 354 m from it), may say where the share began or where the
        # person is now.
        for shown in (slow, (lat, lon)):
            if distance_m(first, shown) < HIDDEN_START_M:
                return None
            if distance_m(shown, latest) < HIDDEN_NOW_M:
                return None
        # A stop the person has left: it was near that place already one
        # more STRANGER_DELAY before. With no point that old, where it
        # began.
        earlier = (
            first
            if row["earlier_lat"] is None
            else (row["earlier_lat"], row["earlier_lon"])
        )
        if distance_m(earlier, slow) < HIDDEN_NOW_M:
            return None
        # A short stop: a minute before or after, it was already, or still,
        # near that place. With no point a minute older, where it began.
        for side in ("before", "after"):
            if row[f"{side}_lat"] is None:
                other = first
            else:
                other = (row[f"{side}_lat"], row[f"{side}_lon"])
            if distance_m(other, slow) < STILL_M:
                return None
    # The user's choice 18 (2026-12-12): no numbers for a stranger. The
    # distance and time of now beside a place of five minutes ago would
    # tell how far the person is from it. A stranger never gets a pause
    # either: that share is not shown at all.
    return LiveMapDotBody(
        person=_person(row),
        activity=row["activity"],
        state="paused" if near and row["paused"] else "live",
        lat=lat,
        lon=lon,
        exact=near,
        mine=row["mine"],
        share_id=str(row["share_id"]) if near and row["opens"] else None,
        distance_m=stats.get("distance_m") if near else None,
        duration_s=stats.get("duration_s") if near else None,
    )


def shown_share(conn: Any, viewer_id: int, owner_id: int, now: datetime) -> UUID | None:
    """The share of `owner_id` that the viewer sees on the map now, by the
    rules of GET /live-map; None when it sees none: a stranger, too, in the
    share's first minutes, while it was too near where it began or is too
    near where it was then, while it stands still and where it stood still.
    For who acts on what the map shows (live_cheers.py): one rule, read
    here."""
    rows = conn.execute(
        OWNER_SQL,
        {
            "viewer": viewer_id,
            "owner": owner_id,
            "now": now,
            "fresh": now - STALE_AFTER,
            "slow": stranger_time(now),
            "delay": STRANGER_DELAY,
            "look": STILL_LOOK,
        },
    ).fetchall()
    for row in rows:
        if _dot(row) is not None:
            found: UUID = row["share_id"]
            return found
    return None


@dataclass
class LiveMap:
    """The Live map, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def pref(self, user_id: int) -> LiveMapPrefBody:
        with self.database.connect() as conn:
            return _pref(_pref_row(conn, user_id))

    def choose(self, user_id: int, body: LiveMapPrefRequestBody) -> LiveMapPrefBody:
        """The account's choice. `everyone` without «I am 18 or older», said
        now or before, is refused. `nobody` takes its shares off the map,
        and stops the one the map made (_take_back)."""
        now = self.now()
        with self.database.connect() as conn:
            # One account's choice changes one request at a time.
            _lock_account(conn, user_id)
            before = _pref_row(conn, user_id)
            confirmed_at = None if before is None else before["adult_confirmed_at"]
            if confirmed_at is None and body.adult:
                confirmed_at = now
            if body.audience == "everyone" and confirmed_at is None:
                raise AccountError(422, "invalid_request", ADULT_NEEDED)
            row = conn.execute(
                "INSERT INTO live_map_prefs"
                " (user_id, audience, adult_confirmed_at, updated_at)"
                " VALUES (%s, %s, %s, %s)"
                " ON CONFLICT (user_id) DO UPDATE SET audience = EXCLUDED.audience,"
                " adult_confirmed_at = EXCLUDED.adult_confirmed_at,"
                " updated_at = EXCLUDED.updated_at"
                " RETURNING audience, adult_confirmed_at",
                (user_id, body.audience, confirmed_at, now),
            ).fetchone()
            if body.audience == "nobody":
                _take_back(conn, user_id, now)
        return _pref(row)

    def put(self, user_id: int, share_id: str, made_for_map: bool) -> None:
        """The share on the map. Put twice, put once. 404 for a share that is
        not the account's, 410 once it has ended, 422 with the map off.
        `made_for_map` is the app's word, never read from the share: the
        person may have taken its link while this was on its way, and one
        the person started may look just the same. What was added to it is
        looked at when «Nobody» comes (_KEPT_SQL)."""
        now = self.now()
        with self.database.connect() as conn:
            # As `choose`: a share put while «Nobody» is being saved either
            # is there for it to take back, or finds the map off.
            _lock_account(conn, user_id)
            share = _owned(conn, user_id, share_id)
            if (
                share["stopped_at"] is not None
                or share["finished_at"] is not None
                or now >= share["expires_at"]
            ):
                raise HTTPException(410, SHARE_ENDED)
            if _pref(_pref_row(conn, user_id)).audience == "nobody":
                raise AccountError(422, "invalid_request", MAP_IS_OFF)
            conn.execute(
                "INSERT INTO live_map_shares (share_id, added_at, made_for_map)"
                " VALUES (%s, %s, %s) ON CONFLICT (share_id) DO NOTHING",
                (share["id"], now, made_for_map),
            )

    def take_off(self, user_id: int, share_id: str) -> None:
        """Off the map; the share itself goes on. Taken off twice, once. It is
        the person's own from then on: «Nobody» later leaves it as it is."""
        with self.database.connect() as conn:
            share = _owned(conn, user_id, share_id)
            conn.execute(
                "DELETE FROM live_map_shares WHERE share_id = %s", (share["id"],)
            )

    def dots(self, viewer_id: int, box: Box) -> LiveMapBody:
        """Who is on the map in the box, as the viewer may see each: asked
        again at every request, so a follow taken back, a block or a choice
        changed during the activity shows at once."""
        now = self.now()
        whole_world = box.east - box.west >= 360
        with self.database.connect() as conn:
            rows = conn.execute(
                DOTS_SQL,
                {
                    "viewer": viewer_id,
                    "now": now,
                    "fresh": now - STALE_AFTER,
                    "slow": stranger_time(now),
                    "delay": STRANGER_DELAY,
                    "look": STILL_LOOK,
                    "south": box.south - BOX_MARGIN_DEG,
                    "north": box.north + BOX_MARGIN_DEG,
                    "west": box.west - BOX_MARGIN_DEG,
                    "east": box.east + BOX_MARGIN_DEG,
                    "all_lon": whole_world,
                    "across": box.west > box.east,
                    # Beyond one answer, to say there are more; and the
                    # ones _dot hides from a stranger (near the start, slow
                    # or still): they are dropped after this limit, so a box
                    # with more rows than this can miss dots that show.
                    "limit": MAX_DOTS * 2,
                },
            ).fetchall()
        dots: list[LiveMapDotBody] = []
        for row in rows:
            dot = _dot(row)
            if dot is not None and box.holds(dot.lat, dot.lon):
                dots.append(dot)
        return LiveMapBody(dots=dots[:MAX_DOTS], more=len(dots) > MAX_DOTS)


# What keeps a share made for the map going after «Nobody»: a link, somebody
# it was sent to, everyone in the Feed (the app makes it for the followers:
# its owner opened it), or a safety check-in (TASK-597). One still open: the
# end of the share would end it too, without a word: its owner would believe
# to be watched, and contacts already warned would lose the place. And one
# that warned them and got no «I'm OK»: when the activity is over their link
# says so for an hour, and of a share stopped it would say nothing.
_KEPT_SQL = (
    "(s.token_hash IS NOT NULL OR s.audience_feed = 'everyone'"
    " OR EXISTS (SELECT 1 FROM live_share_recipients r WHERE r.share_id = s.id)"
    " OR EXISTS (SELECT 1 FROM safety_checkins c WHERE c.share_id = s.id"
    " AND (c.state IN ('armed', 'asking', 'alerted')"
    " OR (c.alerted_at IS NOT NULL AND c.ok_at IS NULL))))"
)


def _lock_account(conn: Any, user_id: int) -> None:
    """The account's row first, then its shares, as insert_share takes them.
    Not its key: a message that carries the share (messages.py) holds the
    share and then writes who sends it, and neither would let the other
    end."""
    conn.execute("SELECT 1 FROM users WHERE id = %s FOR NO KEY UPDATE", (user_id,))


def _take_back(conn: Any, user_id: int, now: datetime) -> None:
    """«Nobody»: the account's shares leave the map. One made for the map
    leaves the followers' Feed with it, also when it finished within the
    hour (it is still seen there), and stops unless something keeps it
    (_KEPT_SQL). The caller holds the account's row."""
    made = conn.execute(
        "SELECT s.id FROM live_shares s JOIN live_map_shares ms ON ms.share_id = s.id"
        " WHERE s.user_id = %s AND ms.made_for_map AND s.stopped_at IS NULL"
        " AND s.expires_at > %s ORDER BY s.id FOR UPDATE OF s",
        (user_id, now),
    ).fetchall()
    for share in made:
        # Read again now that the share is locked: a link or a check-in that
        # was being made is there.
        row = conn.execute(
            f"SELECT {_KEPT_SQL} AS kept FROM live_shares s WHERE s.id = %s",
            (share["id"],),
        ).fetchone()
        if row["kept"]:
            conn.execute(
                "UPDATE live_shares SET audience_feed = 'none'"
                " WHERE id = %s AND audience_feed = 'followers'",
                (share["id"],),
            )
        else:
            _stop(conn, share["id"], now)
    conn.execute(
        "DELETE FROM live_map_shares ms USING live_shares s"
        " WHERE s.id = ms.share_id AND s.user_id = %s",
        (user_id,),
    )


def _pref_row(conn: Any, user_id: int) -> DictRow | None:
    row: DictRow | None = conn.execute(
        "SELECT audience, adult_confirmed_at FROM live_map_prefs WHERE user_id = %s",
        (user_id,),
    ).fetchone()
    return row


def _pref(row: DictRow | None) -> LiveMapPrefBody:
    """No row is the start: nobody, nothing confirmed."""
    if row is None:
        return LiveMapPrefBody(audience="nobody", adult_confirmed=False)
    return LiveMapPrefBody(
        audience=row["audience"],
        adult_confirmed=row["adult_confirmed_at"] is not None,
    )


def _owned(conn: Any, user_id: int, share_id: str) -> DictRow:
    try:
        wanted = UUID(share_id)
    except ValueError:
        raise HTTPException(404, UNKNOWN_SHARE) from None
    row: DictRow | None = conn.execute(
        "SELECT id, stopped_at, finished_at, expires_at FROM live_shares"
        " WHERE id = %s AND user_id = %s FOR UPDATE",
        (wanted, user_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, UNKNOWN_SHARE)
    return row


# --- The endpoints ---


def live_map_of(accounts: Annotated[Accounts, Depends(accounts_of)]) -> LiveMap:
    """In the database of the accounts, on the same clock."""
    return LiveMap(accounts.database, accounts.now)


Map = Annotated[LiveMap, Depends(live_map_of)]
Me = Annotated[UserBody, Depends(current_user)]
Latitude = Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}
SHARE_ERRORS: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorBody},
    410: {"model": ErrorBody},
}


def live_map_routes() -> APIRouter:
    router = APIRouter(tags=["live"], responses=ACCOUNT_ERRORS)

    @router.get("/me/live-map")
    def live_map_pref(live_map: Map, user: Me) -> LiveMapPrefBody:
        return live_map.pref(user.id)

    @router.put("/me/live-map")
    def choose_live_map(
        body: LiveMapPrefRequestBody, live_map: Map, user: Me
    ) -> LiveMapPrefBody:
        return live_map.choose(user.id, body)

    @router.put(
        "/me/live-shares/{share_id}/map", status_code=204, responses=SHARE_ERRORS
    )
    def put_on_live_map(
        share_id: str,
        live_map: Map,
        user: Me,
        body: LiveMapShareRequestBody | None = None,
    ) -> Response:
        live_map.put(user.id, share_id, body is not None and body.made_for_map)
        return Response(status_code=204)

    @router.delete(
        "/me/live-shares/{share_id}/map", status_code=204, responses=NOT_FOUND
    )
    def take_off_live_map(share_id: str, live_map: Map, user: Me) -> Response:
        live_map.take_off(user.id, share_id)
        return Response(status_code=204)

    @router.get("/live-map", response_model=LiveMapBody)
    def live_map_dots(
        request: Request,
        live_map: Map,
        user: Me,
        south: Latitude,
        west: Longitude,
        north: Latitude,
        east: Longitude,
    ) -> Any:
        if south >= north:
            raise AccountError(422, "invalid_request", BAD_BOX)
        limiter: RateLimiter = request.app.state.live_map_limiter
        wait = limiter.wait_s(f"map:{user.id}")
        if wait > 0:
            return refuse(
                429,
                "too_many_requests",
                TOO_MANY_MAP_VIEWS,
                **{"Retry-After": str(math.ceil(wait))},
            )
        return live_map.dots(user.id, Box(south, west, north, east))

    return router


def install_live_map(app: FastAPI) -> None:
    """After install_live_shares: the map reads its shares. Without a
    database the endpoints answer 503, as the others of the accounts."""
    app.state.live_map_limiter = RateLimiter(MAP_VIEWS_PER_MINUTE)
    app.include_router(live_map_routes())
