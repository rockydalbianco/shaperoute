"""My activities: the runs an account recorded (TASK-172, ADR-0140,
docs/DATABASE.md).

The app sends a run as it recorded it: the fixes, the pauses, and the route
it followed when there was one, with the walks of a word with the pen up
(TASK-199). The API keeps where the runner was (the
engine's cleaning of the track, ADR-0090) and counts metres, seconds and
score itself: the app's own numbers are never asked for. The app names the
run with a key made from its track, so a run sent twice is kept once.

Every endpoint needs the token of an account (accounts.py): a run is seen,
opened and deleted only by its owner. Deleting the account deletes its runs
(ON DELETE CASCADE). A run opened whole has its pauses as they are kept
(TASK-200). A run says what it was, on foot, by bike or paddling (TASK-208):
its drawing shows it, and Strava takes it (drawings.py, strava.py). A run
along a route whose shape the engine turned keeps the turn (TASK-232,
ADR-0195): the app shows the run turned back, so the drawing reads upright.
A fix may carry the phone's height (TASK-324, ADR-0284): the API counts the
metres climbed itself (run_climb.py), for the totals of the profile. It
counts the run's bests over the distances of the profile too (TASK-368,
personal_bests.py): deleting the run deletes them. The list leaves out the
runs of an activity the app does not read, as its header X-MuW-Reads says
(reads.py, TASK-387): a phone with an older app on the same account.
"""

from __future__ import annotations

import json
import math
import os
import pathlib
import threading
import urllib.parse
from collections import OrderedDict
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, Literal, NotRequired, cast

from fastapi import (
    APIRouter,
    Depends,
    FastAPI,
    HTTPException,
    Path,
    Query,
    Request,
    Response,
)
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SerializerFunctionWrapHandler,
    field_validator,
    model_serializer,
    model_validator,
)
from route_engine.geo import haversine_m
from route_engine.pen_up import walks_problem
from route_engine.track_score import (
    MAX_SPEED_MPS,
    TrackNotScorableError,
    TrackPoint,
    clean_track,
    score_track,
)

# Pydantic reads a TypedDict of `typing` only from Python 3.12; pydantic
# itself depends on typing_extensions.
from typing_extensions import TypedDict

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
    now_utc,
)
from shaperoute_api.answer_lines import short_line
from shaperoute_api.best_routes import line_key
from shaperoute_api.db import Database
from shaperoute_api.flight_legs import ActivityFlightBody, flight_of
from shaperoute_api.flight_takeoffs import FLIGHT, refresh_takeoff
from shaperoute_api.game import after_run_saved, notify_unlocked
from shaperoute_api.insights import Insights
from shaperoute_api.personal_bests import RunBest, keep_run_bests, run_bests
from shaperoute_api.places import KEY_VARIABLE, Fetch, fetch_json
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.recent_runs import RecentRuns
from shaperoute_api.recommended import preview
from shaperoute_api.route_archive import count_run
from shaperoute_api.run_climb import climb_m
from shaperoute_api.schemas import (
    MAX_ROUTE_POINTS,
    MAX_ROUTE_WALKS,
    MAX_TRACK_FIXES,
    ErrorBody,
    TrackFixBody,
    Walk,
)
from shaperoute_api.ski_names import names_json, ski_names_or_none
from shaperoute_api.sports import API_SPORTS
from shaperoute_api.track_speeds import FAST_SPORTS_MPS, max_speed_mps

# Years of a run a day, and one account cannot fill the database.
MAX_ACTIVITIES = 2_000
# A runner who stops at every crossing of a marathon has fewer.
MAX_PAUSES = 1_000
KEY_PATTERN = r"^[a-z0-9]{8,40}$"
# A page of the list: what a phone shows in a few screens.
PAGE_SIZE = 20
MAX_PAGE_SIZE = 50
# Where a page ended: the start of its last run, in microseconds, and its
# row. Seventeen digits of microseconds reach the year 5138: a datetime.
CURSOR_PATTERN = r"^\d{1,17}-\d{1,18}$"
# A phone's clock that says a run began before this, or after tomorrow, is
# not a clock.
EARLIEST_RUN = datetime(2020, 1, 1, tzinfo=UTC)
CLOCK_AHEAD = timedelta(days=1)
EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
MICROSECOND = timedelta(microseconds=1)

# The name of the place a run starts from: Geoapify's reverse geocoding, with
# the key of the place search (places.py). It is asked for the start rounded
# to about a kilometre, as the place search does with what is near: the
# service never has the door the run began at.
REVERSE_URL = "https://api.geoapify.com/v1/geocode/reverse"
PLACE_DECIMALS = 2
MAX_PLACE_LENGTH = 80
PLACE_CACHE_SIZE = 2_000

ACTIVITIES_FULL = f"You have {MAX_ACTIVITIES} activities: delete one to save another."
UNKNOWN_ACTIVITY = "No activity with this key."
BAD_CLOCK = "This run cannot be saved: its times are not those of a clock."
# Below the Dead Sea and above Everest, with a GPS's error to spare: a
# height out of these is no place on Earth (TASK-324).
MIN_ALTITUDE_M = -1_000.0
MAX_ALTITUDE_M = 10_000.0

LatLon = tuple[float, float]
Key = Annotated[str, Path(pattern=KEY_PATTERN)]
# What a run was (TASK-208): the activities of the API, walking.API_ACTIVITIES,
# and those recorded without a shape, RECORD_ACTIVITIES (TASK-375, ADR-0319).
RunActivity = Literal[
    "running",
    "cycling",
    "paddling",
    "swimming",
    "hiking",
    "mountain_biking",
    "inline_skating",
    "snowshoeing",
    "wheelchair",
    "walking",
    "gravel_biking",
    "e_biking",
    "skiing",
    "xc_skiing",
    "ski_touring",
    "paragliding",
    "alpinism",
    "sailing",
    "windsurfing",
    "kitesurfing",
    "surfing",
    "football",
    "futsal",
    "basketball",
    "golf",
    "tennis",
    "padel",
    "gym",
    "stretching",
    "yoga",
    "pilates",
]
# A day on the snow: recorded and shown, never planned by the engine. Its
# speeds are no runner's nor rider's, so it gives no personal best. The
# sports say it (shaperoute_api/sports, TASK-376); RunActivity stays a
# Literal for the types, the same names (test_sport_registry_api.py).
RECORD_ACTIVITIES: tuple[RunActivity, ...] = tuple(
    cast(RunActivity, sport.activity) for sport in API_SPORTS if sport.record_only
)
# A workout at the gym (TASK-385, ADR-0327): saved without a track by
# gym_sessions.py, never by PUT /me/activities/{key}, which wants one.
TRACKLESS_ACTIVITIES: tuple[RunActivity, ...] = tuple(
    cast(RunActivity, sport.activity) for sport in API_SPORTS if sport.trackless
)
# Where a run comes from (TASK-312, ADR-0272): recorded by the app, or a file
# of another app read on the phone; `manual`, a workout at the gym written by
# hand (TASK-484, ADR-0395), saved only by gym_sessions.py. Only `muw` counts
# for the shape game and the contest.
RunSource = Literal["muw", "file", "manual"]
MUW: RunSource = "muw"


def _on_earth(points: Sequence[LatLon]) -> None:
    for lat, lon in points:
        # Written so that NaN, which compares false with anything, fails.
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError("a point is (lat, lon) in degrees, WGS84")


class ActivityFixBody(TrackFixBody):
    """One GPS fix of a run saved: TrackFixBody, with the phone's height
    (TASK-324). POST /track-scores takes no height: only a run has one."""

    altitude_m: float | None = Field(
        default=None,
        ge=MIN_ALTITUDE_M,
        le=MAX_ALTITUDE_M,
        allow_inf_nan=False,
        description="Height above sea level in metres; null when unknown.",
    )
    """Missing from an app older than TASK-324: the run has no climb. A
    height no place on Earth has is refused, and the app sends the run
    again without its heights."""


class PauseBody(BaseModel):
    """A stretch of the run that is not of it, on the clock of the fixes."""

    model_config = ConfigDict(extra="forbid")

    from_ms: float = Field(allow_inf_nan=False)
    to_ms: float = Field(allow_inf_nan=False)
    auto: bool = False
    """The app paused by itself because the runner stood still; false when
    the runner asked, and what lies between the two fixes around it is then
    not run."""
    pen: bool = False
    """The app paused by itself between two letters of a word with the pen
    up (TASK-198, TASK-199): the runner walks to the next letter. Counted as
    a pause the runner asked for; missing from an older app."""

    @model_validator(mode="after")
    def in_order(self) -> PauseBody:
        if self.to_ms < self.from_ms:
            raise ValueError("a pause ends after it begins")
        return self


class ActivityRequestBody(BaseModel):
    """PUT /me/activities/{key}: the run as the app recorded it:
    packages/shared-types/fixtures/activity-request.json."""

    model_config = ConfigDict(extra="forbid")

    track: list[ActivityFixBody] = Field(min_length=2, max_length=MAX_TRACK_FIXES)
    pauses: list[PauseBody] = Field(default_factory=list, max_length=MAX_PAUSES)
    points: list[LatLon] | None = Field(
        default=None, min_length=2, max_length=MAX_ROUTE_POINTS
    )
    """The planned route, RouteResult.points; null for a run without one."""
    similarity: float | None = Field(default=None, ge=0, le=1)
    """The planned route's; null exactly when `points` is."""
    shape: str | None = Field(default=None, max_length=40)
    word: str | None = Field(default=None, max_length=40)
    style: Literal["round", "block"] | None = None
    title: str | None = Field(default=None, max_length=60)
    walks: list[Walk] = Field(default_factory=list, max_length=MAX_ROUTE_WALKS)
    """The planned route's, RouteResult.walks, for a word with the pen up
    (TASK-199): the score is then of the letters alone. Only with `points`;
    missing from an older app."""
    activity: RunActivity = "running"
    """What the run was (TASK-208); missing from an older app, which only
    ran. Its drawing may change it later."""
    rotation_deg: float | None = Field(
        default=None, ge=-180, le=180, allow_inf_nan=False
    )
    """How far the planned route's shape is turned, RouteResult.rotation_deg
    (TASK-232, ADR-0195): the app shows the run turned the other way, so the
    drawing reads upright. Only with `points`, and only when the route is
    turned: an older app, and a route north up, send nothing."""
    source: RunSource = MUW
    """Where the run comes from (TASK-312): `file` for an activity of
    another app; missing from an older app, which only recorded. Like the
    rest of the body, it counts only the first time."""
    utc_offset_min: int | None = Field(default=None, ge=-840, le=840)
    """The minutes the phone's clock was ahead of UTC when the run started
    (TASK-423 part C): the local day and hour of the game's personal
    challenges. Never a place; missing from an older app (UTC)."""

    @field_validator("track")
    @classmethod
    def fixes_on_earth(cls, track: list[ActivityFixBody]) -> list[ActivityFixBody]:
        _on_earth([fix.point for fix in track])
        if not all(math.isfinite(fix.time_ms) for fix in track):
            raise ValueError("a fix has a time, in milliseconds")
        return track

    @field_validator("points")
    @classmethod
    def route_on_earth(cls, points: list[LatLon] | None) -> list[LatLon] | None:
        if points is not None:
            _on_earth(points)
        return points

    @model_validator(mode="after")
    def a_route_whole_or_none(self) -> ActivityRequestBody:
        if (self.points is None) != (self.similarity is None):
            raise ValueError("points and similarity come together, or neither")
        if self.walks and self.points is None:
            raise ValueError("walks are stretches of points: there are none")
        if self.rotation_deg is not None and self.points is None:
            raise ValueError("rotation_deg is the route's: there is none")
        if self.source != MUW and self.points is not None:
            raise ValueError("a run from another app followed no route of MuW")
        if self.source == "manual":
            raise ValueError("a workout written by hand is saved by /me/gym-sessions")
        if self.activity in TRACKLESS_ACTIVITIES:
            raise ValueError("a workout at the gym is saved by /me/gym-sessions")
        # As POST /track-scores checks them (schemas.py).
        problem = walks_problem(self.walks, len(self.points or []))
        if problem is not None:
            raise ValueError(problem)
        return self


class ActivityBody(BaseModel):
    """One run of the list, with a light preview of its lines:
    packages/shared-types/fixtures/activities.json."""

    id: str
    """The key the app gave it."""
    started_at: datetime
    place: str | None
    shape: str | None
    word: str | None
    style: str | None
    title: str | None
    distance_m: int
    duration_s: int
    score: int | None
    fidelity: float | None
    rotation_deg: float | None = None
    """How far the planned route's shape is turned (TASK-232, ADR-0195):
    the app draws the run turned the other way. Null for a run without a
    route, one whose route was north up, and every run saved before. Always
    answered; the default is for the examples written before."""
    activity: RunActivity
    """What the run was (TASK-251): the app writes a paddler's pace."""
    source: RunSource = MUW
    """Where it comes from (TASK-312): the app writes «Imported» for `file`.
    Always answered; the default is for the examples written before."""
    climb_m: int | None = None
    """The metres climbed (TASK-324), for «Quanta salita fai oggi?» of the
    gym's plans (TASK-461 D1, ADR-0371): null for a run whose fixes had no
    heights and for every run saved before TASK-324. Always answered; the
    default is for the examples written before."""
    route_preview: list[LatLon] | None
    track_preview: list[LatLon]


class ActivitiesBody(BaseModel):
    """A page of the list, the latest run first."""

    activities: list[ActivityBody]
    next: str | None
    """The `cursor` of the next page; null on the last one."""
    total: int
    """How many runs the account has, on every page."""


class RunPauseBody(TypedDict):
    """A pause of a run kept, as the `pauses` column has it: in seconds since
    the first point of `track`, only what lies inside the run."""

    from_s: float
    to_s: float
    auto: bool
    pen: NotRequired[bool]
    """Only when true: a pause of the pen between two letters (TASK-199)."""


# --- The post of a run (TASK-258, ADR-0222) ---

# The numbers a post can show, in its order (the app's POST_RESULTS); the
# climb since TASK-529 (ADR-0425), only on a run that has one. An app before
# it reads a post with the climb and leaves it out: it filters on its own.
PostResult = Literal["distance", "time", "pace", "climb"]
MAX_POST_RESULTS = 4
MAX_POST_EMOJI = 5
MAX_POST_TITLE = 120


class PostEmojiBody(BaseModel):
    """An emoji laid on the post, its centre as shares of the picture's
    width and height from the top left."""

    model_config = ConfigDict(extra="forbid")

    emoji: str = Field(min_length=1, max_length=16)
    x: float = Field(ge=0, le=1, allow_inf_nan=False)
    y: float = Field(ge=0, le=1, allow_inf_nan=False)


# --- The numbers of a flight in its post (TASK-479 part F4a, ADR-0388 F) ---

# The only activity whose post keeps them; any other run's post drops them.
POST_FLIGHT_ACTIVITY = "paragliding"
MAX_XC_POINTS = 10_000.0
MAX_CLIMB_MPS = 20.0
# The vario along the line, at even steps of distance: at most this many
# values, each within ±MAX_VARIO_MPS, kept to a decimal.
MAX_POST_VARIO = 120
MAX_VARIO_MPS = 20.0

XcKind = Literal["free", "flat", "fai"]
VarioMps = Annotated[
    float, Field(ge=-MAX_VARIO_MPS, le=MAX_VARIO_MPS, allow_inf_nan=False)
]


class PostXcBody(BaseModel):
    """The flight's XC score as the pilot's phone worked it out
    (apps/mobile/src/air/xcScore.ts): never an official score."""

    model_config = ConfigDict(extra="forbid")

    points: float = Field(ge=0, le=MAX_XC_POINTS, allow_inf_nan=False)
    kind: XcKind
    closed: bool
    """A triangle closed within 5 %; always false for free distance."""

    @model_validator(mode="after")
    def free_is_never_closed(self) -> PostXcBody:
        if self.kind == "free" and self.closed:
            raise ValueError("free distance is never closed")
        self.points = round(self.points, 2)
        return self


class PostFlightNumbersBody(BaseModel):
    """The numbers of a flight shown under its line in the Feed (TASK-479
    part F4a, the user's choice 3 of part F): each null when the pilot's
    phone has none. The server keeps them as sent, only for a flight, and
    never works them out itself: packages/shared-types/fixtures/
    run-post-request-flight.json."""

    model_config = ConfigDict(extra="forbid")

    xc: PostXcBody | None
    max_alt_m: float | None = Field(
        ge=MIN_ALTITUDE_M, le=MAX_ALTITUDE_M, allow_inf_nan=False
    )
    """The highest point, from the GPS; kept to the metre."""
    best_climb_mps: float | None = Field(ge=0, le=MAX_CLIMB_MPS, allow_inf_nan=False)
    """The best thermal's average climb; kept to a decimal."""
    vario: list[VarioMps] | None = Field(max_length=MAX_POST_VARIO)
    """The vario along the flight at even steps of distance, from the first
    point of the line to the last, for the colours of the line on the phone
    of whoever looks; kept to a decimal. Null without heights."""

    @model_validator(mode="after")
    def rounded(self) -> PostFlightNumbersBody:
        if self.max_alt_m is not None:
            self.max_alt_m = float(round(self.max_alt_m))
        if self.best_climb_mps is not None:
            self.best_climb_mps = round(self.best_climb_mps, 1)
        if self.vario is not None:
            # + 0.0: a -0.0 is written as 0.0.
            self.vario = [round(value, 1) + 0.0 for value in self.vario]
        return self


class RunPostRequestBody(BaseModel):
    """PUT /me/activities/{key}/post: the post as the app shared it, enough
    to make the same picture again from the run:
    packages/shared-types/fixtures/run-post-request.json. Never the
    picture itself."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=MAX_POST_TITLE)
    """What was written over the drawing: the run's title, or where it
    was and what it drew; null for a post without one."""
    results: list[PostResult] = Field(default_factory=list, max_length=MAX_POST_RESULTS)
    """The results shown, in the post's order."""
    emoji: list[PostEmojiBody] = Field(default_factory=list, max_length=MAX_POST_EMOJI)
    flight_numbers: PostFlightNumbersBody | None = None
    """A flight's numbers (TASK-479 part F4a): kept only for a flight, and
    left out of the post kept and answered when null, so a post without
    them is the same as before; an app before F4a never reads them."""

    @field_validator("results")
    @classmethod
    def each_once(cls, results: list[str]) -> list[str]:
        if len(set(results)) != len(results):
            raise ValueError("a result is shown once")
        return results

    @model_serializer(mode="wrap")
    def _without_flight_numbers(self, handler: SerializerFunctionWrapHandler):
        # No return type, so the schema stays the post's own fields: with
        # one it would be any object.
        answer: dict[str, Any] = handler(self)
        if answer.get("flight_numbers") is None:
            answer.pop("flight_numbers", None)
        return answer


class RunPostBody(RunPostRequestBody):
    """The post kept, with when it was last shared:
    packages/shared-types/fixtures/run-post.json."""

    shared_at: datetime


class ActivityDetailBody(BaseModel):
    """GET /me/activities/{key}: the run whole, to show on the map:
    packages/shared-types/fixtures/activity.json, and activity-pauses.json
    since TASK-200."""

    id: str
    started_at: datetime
    place: str | None
    shape: str | None
    word: str | None
    style: str | None
    title: str | None
    distance_m: int
    duration_s: int
    score: int | None
    fidelity: float | None
    rotation_deg: float | None = None
    """As in the list: the planned route's turn, or null."""
    activity: RunActivity
    """What the run was (TASK-251)."""
    source: RunSource = MUW
    """As in the list (TASK-312)."""
    similarity: float | None
    """The planned route's."""
    points: list[LatLon] | None
    track: list[LatLon]
    walks: list[Walk]
    """The planned route's, for a word with the pen up (TASK-199): [from,
    to] indices into `points`; empty for any other run, and for the runs
    saved before."""
    pauses: list[RunPauseBody]
    """In the order they were sent, on the clock of `track` (TASK-200);
    empty for a run without."""
    post: RunPostBody | None = None
    """The post as it was last shared (TASK-258); null for a run whose post
    was never shared. Always answered; the default is for the examples
    written before."""
    flight: ActivityFlightBody | None = None
    """A race on foot and in the air (TASK-305 part R6d): its parts in the
    air on `track` and the two kinds added up. Left out of the answer for
    any other run, and for a flight without parts on foot."""

    @model_serializer(mode="wrap")
    def _without_flight(self, handler: SerializerFunctionWrapHandler):
        # No return type, so the answer's schema stays the run's own fields:
        # with one it would be any object.
        answer: dict[str, Any] = handler(self)
        if answer.get("flight") is None:
            answer.pop("flight", None)
        return answer


# --- The place a run starts from ---


def reverse_url(key: str, point: LatLon) -> str:
    params = {
        "lat": repr(point[0]),
        "lon": repr(point[1]),
        "type": "city",
        "limit": "1",
        "format": "json",
        "apiKey": key,
    }
    return f"{REVERSE_URL}?{urllib.parse.urlencode(params)}"


def parse_place(body: Any) -> str | None:
    """The city, town or village of the first result: "Trento"."""
    results = body.get("results") if isinstance(body, dict) else None
    first = results[0] if isinstance(results, list) and results else None
    if not isinstance(first, dict):
        return None
    for field in ("city", "name"):
        value = first.get(field)
        if isinstance(value, str) and value.strip():
            return value.strip()[:MAX_PLACE_LENGTH]
    return None


class PlaceNames:
    """The name of the town around a point. None without a key, when the
    service fails or when there is no town there: a run without the name of
    its place is still a run."""

    def __init__(self, key: str | None, fetch: Fetch = fetch_json) -> None:
        self.key = key
        self._fetch = fetch
        self._cache: OrderedDict[LatLon, str | None] = OrderedDict()
        self._lock = threading.Lock()

    @classmethod
    def from_env(cls, environ: Mapping[str, str] = os.environ) -> PlaceNames:
        return cls(environ.get(KEY_VARIABLE, "").strip() or None)

    def name_of(self, point: LatLon) -> str | None:
        if self.key is None:
            return None
        where = (round(point[0], PLACE_DECIMALS), round(point[1], PLACE_DECIMALS))
        with self._lock:
            if where in self._cache:
                self._cache.move_to_end(where)
                return self._cache[where]
        try:
            body = self._fetch(reverse_url(self.key, where))
        except Exception:
            # The URL carries the key and a position: nothing of it is
            # raised or logged. Not remembered: the next run asks again.
            return None
        name = parse_place(body)
        with self._lock:
            self._cache[where] = name
            while len(self._cache) > PLACE_CACHE_SIZE:
                self._cache.popitem(last=False)
        return name


# --- What the API counts of a run ---


@dataclass(frozen=True)
class Pause:
    """In seconds since the first point of the track."""

    from_s: float
    to_s: float
    auto: bool
    pen: bool = False


@dataclass(frozen=True)
class RecordedRun:
    """A run as it is kept: the track cleaned and what the API counted."""

    track: list[TrackPoint]
    pauses: list[Pause]
    started_at: datetime
    distance_m: int
    duration_s: int
    score: int | None
    fidelity: float | None
    climb_m: int | None = None
    """Null without the heights of the fixes (TASK-324)."""

    @property
    def start(self) -> LatLon:
        return self.track[0].latlon


def _seconds(point: TrackPoint) -> float:
    assert point.time_s is not None  # every fix of a request has its time
    return point.time_s


def _paused_s(pauses: Sequence[Pause]) -> float:
    """The seconds some pause covers, counted once where two overlap."""
    total, covered = 0.0, 0.0
    for pause in sorted(pauses, key=lambda p: p.from_s):
        start = max(pause.from_s, covered)
        if pause.to_s > start:
            total += pause.to_s - start
            covered = pause.to_s
    return total


def _stopped_between(pauses: Sequence[Pause], from_s: float, to_s: float) -> bool:
    """Whether the runner paused the run between two points one after the
    other: wherever the pause was spent, the step across it is not run. As
    the app counts it (trackRecorder.ts): the pause begins at the first of
    the two or after it; when it ends is the clock's word, not the GPS's."""
    return any(not pause.auto and from_s <= pause.from_s < to_s for pause in pauses)


def _fixes(body: ActivityRequestBody) -> list[TrackPoint]:
    return [
        TrackPoint(
            lat=fix.point[0],
            lon=fix.point[1],
            time_s=fix.time_ms / 1000,
            accuracy_m=fix.accuracy_m,
        )
        for fix in body.track
    ]


def waits_for_its_sport(body: ActivityRequestBody, run: RecordedRun) -> bool:
    """Whether `run` was kept as on foot and a faster sport would keep more of
    it (TASK-707): its drawing may say one in a moment, as an app older than
    that does, or its owner correct it (recent_runs.py)."""
    on_foot = max_speed_mps(body.activity) <= MAX_SPEED_MPS
    if not on_foot or len(run.track) == len(body.track):
        return False
    fastest_mps = max(FAST_SPORTS_MPS.values())
    return len(clean_track(_fixes(body), fastest_mps)) > len(run.track)


def recorded(body: ActivityRequestBody, now: datetime) -> RecordedRun:
    """The run in `body` as the API keeps it. AccountError, 422, for a track
    with less than two positions to believe, or with times of no clock."""
    fixes = _fixes(body)
    # The heights of the fixes, by fix: the cleaning keeps the same objects.
    heights = {
        id(point): fix.altitude_m for point, fix in zip(fixes, body.track, strict=True)
    }
    # Up to the most its sport goes (track_speeds.py, TASK-707).
    fastest_mps = max_speed_mps(body.activity)
    track = clean_track(fixes, fastest_mps)
    if len(track) < 2:
        raise AccountError(
            422,
            "invalid_request",
            f"This run cannot be saved: the track has {len(track)} usable"
            " positions, 2 are needed.",
        )
    first_s, last_s = _seconds(track[0]), _seconds(track[-1])
    try:
        started_at = EPOCH + timedelta(seconds=first_s)
    except OverflowError:
        raise AccountError(422, "invalid_request", BAD_CLOCK) from None
    if not EARLIEST_RUN <= started_at <= now + CLOCK_AHEAD:
        raise AccountError(422, "invalid_request", BAD_CLOCK)

    # Only what of a pause lies inside the run, on the clock of the track.
    pauses: list[Pause] = []
    for pause in body.pauses:
        start = max(pause.from_ms / 1000, first_s)
        end = min(pause.to_ms / 1000, last_s)
        if end > start:
            pauses.append(Pause(start - first_s, end - first_s, pause.auto, pause.pen))
    climbed = climb_m(
        [heights[id(p)] for p in track],
        [False]
        + [
            _stopped_between(pauses, _seconds(a) - first_s, _seconds(b) - first_s)
            for a, b in zip(track, track[1:], strict=False)
        ],
    )
    track = [
        TrackPoint(p.lat, p.lon, _seconds(p) - first_s, p.accuracy_m) for p in track
    ]
    distance_m = sum(
        haversine_m(a.latlon, b.latlon)
        for a, b in zip(track, track[1:], strict=False)
        if not _stopped_between(pauses, _seconds(a), _seconds(b))
    )
    duration_s = max(0.0, _seconds(track[-1]) - _paused_s(pauses))

    score, fidelity = None, None
    if body.points is not None and body.similarity is not None:
        try:
            # A word with the pen up is judged on its letters alone, as POST
            # /track-scores judges it (TASK-199).
            scored = score_track(
                fixes, body.points, body.similarity, body.walks, fastest_mps
            )
        except TrackNotScorableError:
            # Too short to judge against its route: kept, without a score.
            pass
        else:
            score, fidelity = scored.score, scored.fidelity
    return RecordedRun(
        track=track,
        pauses=pauses,
        started_at=started_at,
        distance_m=round(distance_m),
        duration_s=round(duration_s),
        score=score,
        fidelity=fidelity,
        climb_m=climbed,
    )


def bests_of(run: RecordedRun, activity: RunActivity) -> list[RunBest]:
    """The personal bests in the run (TASK-368, ADR-0312): none in a sport
    recorded without a shape."""
    return [] if activity in RECORD_ACTIVITIES else run_bests(run.track, run.pauses)


def ski_names_of(
    run: RecordedRun, activity: RunActivity, ski_dir: pathlib.Path | None
) -> Jsonb | None:
    """The lifts and pistes of a day of skiing, found once and kept with it
    (TASK-375 part D2): the post shows them (ski_names_api.py)."""
    if activity != "skiing" or ski_dir is None:
        return None
    names = ski_names_or_none([point.latlon for point in run.track], ski_dir)
    return None if names is None else Jsonb(names_json(names))


# --- The runs in the database ---

_FIELDS = (
    "id, key, started_at, place, shape, word, style, title, distance_m,"
    " duration_s, score, fidelity, route_similarity, walks, activity,"
    " route_rotation_deg, source, climb_m"
)
# A run in a list: as `route` and `track`, the previews PostgreSQL keeps of
# them (migration 0088, TASK-501), the points `preview` would take of the
# whole lines. A run of an hour has thousands of points, a page twenty runs.
LISTED_COLUMNS = (
    f"{_FIELDS},"
    " ST_AsGeoJSON(route_preview, 15) AS route,"
    " ST_AsGeoJSON(track_preview, 15) AS track"
)
# A run opened whole: both lines whole, and its pauses and its post too,
# which the list does not read.
DETAIL_COLUMNS = (
    f"{_FIELDS},"
    " ST_AsGeoJSON(route, 15) AS route,"
    " ST_AsGeoJSON(ST_Force2D(track), 15) AS track,"
    " pauses, post"
)


def _route_wkt(points: Sequence[LatLon]) -> str:
    """The line as PostGIS reads it: (lon lat), every digit kept."""
    return "LINESTRING(" + ",".join(f"{lon!r} {lat!r}" for lat, lon in points) + ")"


def _track_wkt(track: Sequence[TrackPoint]) -> str:
    """(lon lat m): m the seconds since the first point."""
    return (
        "LINESTRING M ("
        + ",".join(f"{p.lon!r} {p.lat!r} {round(_seconds(p), 3)!r}" for p in track)
        + ")"
    )


def _line(geojson: str | None) -> list[LatLon]:
    # A workout at the gym has no track (TASK-385): no line.
    if geojson is None:
        return []
    coordinates: list[list[float]] = json.loads(geojson)["coordinates"]
    return [(lat, lon) for lon, lat in coordinates]


def _fields(row: DictRow) -> dict[str, Any]:
    fidelity = row["fidelity"]
    return {
        "id": row["key"],
        "started_at": row["started_at"],
        "place": row["place"],
        "shape": row["shape"],
        "word": row["word"],
        "style": row["style"],
        "title": row["title"],
        "distance_m": row["distance_m"],
        "duration_s": row["duration_s"],
        "score": row["score"],
        # A `real` column: without rounding 0.83 comes back as 0.8299999833.
        "fidelity": None if fidelity is None else round(fidelity, 4),
        "rotation_deg": turn_kept(row["route_rotation_deg"]),
        "activity": row["activity"],
        "source": row["source"],
    }


def turn_kept(kept: float | None) -> float | None:
    """A `real` column, as the app sent it: whole degrees mostly, a
    half at most (route_engine.water_fit tries every 5°)."""
    return None if kept is None else round(kept, 2)


def _listed(row: DictRow) -> ActivityBody:
    route = row["route"]
    return ActivityBody(
        **_fields(row),
        climb_m=row["climb_m"],
        route_preview=None if route is None else preview(_line(route)),
        track_preview=preview(_line(row["track"])),
    )


def _whole(row: DictRow) -> ActivityDetailBody:
    route, similarity = row["route"], row["route_similarity"]
    return ActivityDetailBody(
        **_fields(row),
        similarity=None if similarity is None else round(similarity, 4),
        # Both lines whole, six decimals a coordinate (answer_lines).
        points=None if route is None else short_line(_line(route)),
        track=short_line(_line(row["track"])),
        walks=[(start, end) for start, end in row["walks"]],
        pauses=[_kept_pause(pause) for pause in row["pauses"]],
        post=_kept_post(row["post"]),
    )


def _kept_post(kept: dict[str, Any] | None) -> RunPostBody | None:
    """The post as the `post` column keeps it (TASK-258): what the app sent,
    with `shared_at`; null for none."""
    return None if kept is None else RunPostBody.model_validate(kept)


def _pause(pause: Pause) -> dict[str, Any]:
    """A pause as the `pauses` column keeps it: `pen` only when true, so the
    other pauses are kept as before TASK-199."""
    kept: dict[str, Any] = {
        "from_s": round(pause.from_s, 3),
        "to_s": round(pause.to_s, 3),
        "auto": pause.auto,
    }
    if pause.pen:
        kept["pen"] = True
    return kept


def _kept_pause(kept: dict[str, Any]) -> RunPauseBody:
    """A pause of the column as the detail answers it: `pen` only when
    true, as _pause writes it."""
    pause = RunPauseBody(from_s=kept["from_s"], to_s=kept["to_s"], auto=kept["auto"])
    if kept.get("pen") is True:
        pause["pen"] = True
    return pause


def _cursor(row: DictRow) -> str:
    started_at: datetime = row["started_at"]
    return f"{(started_at - EPOCH) // MICROSECOND}-{row['id']}"


def _after(cursor: str) -> tuple[datetime, int]:
    micros, row_id = cursor.split("-")
    return EPOCH + int(micros) * MICROSECOND, int(row_id)


@dataclass
class Activities:
    """The runs in the database."""

    database: Database
    places: PlaceNames
    now: Callable[[], datetime] = now_utc
    ski_dir: pathlib.Path | None = None
    """The ski tiles of the cache (ski_names_api.install_ski_names); None:
    a day of skiing is saved without its lifts and pistes."""
    recent: RecentRuns | None = None
    """Where a run waits for its sport; None: it stays as it is saved."""

    def listing(
        self,
        user_id: int,
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
        reads: Reads = EVERYTHING,
    ) -> ActivitiesBody:
        """A page, the latest run first, of the activities `reads` shows;
        `total` counts them all. The cursor is a place in the order, not a
        row: the next page is right even after a run of this one was
        deleted, or a new one saved."""
        where = f"user_id = %s AND {reads.sql('activity', 'track IS NOT NULL')}"
        values: list[Any] = [user_id]
        if cursor is not None:
            where += " AND (started_at, id) < (%s, %s)"
            values += _after(cursor)
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT {LISTED_COLUMNS} FROM runs WHERE {where}"
                " ORDER BY started_at DESC, id DESC LIMIT %s",
                (*values, limit + 1),
            ).fetchall()
            count = conn.execute(
                "SELECT count(*) AS n FROM runs WHERE user_id = %s", (user_id,)
            ).fetchone()
        assert count is not None
        page, more = rows[:limit], len(rows) > limit
        return ActivitiesBody(
            activities=[_listed(row) for row in page],
            next=_cursor(page[-1]) if more else None,
            total=count["n"],
        )

    def _row(self, user_id: int, key: str) -> DictRow | None:
        with self.database.connect() as conn:
            return conn.execute(
                f"SELECT {LISTED_COLUMNS} FROM runs WHERE user_id = %s AND key = %s",
                (user_id, key),
            ).fetchone()

    def get(self, user_id: int, key: str) -> ActivityDetailBody | None:
        with self.database.connect() as conn:
            row = conn.execute(
                f"SELECT {DETAIL_COLUMNS} FROM runs WHERE user_id = %s AND key = %s",
                (user_id, key),
            ).fetchone()
            if row is None:
                return None
            # A race's parts on foot and in the air (TASK-305 part R6d).
            flight = (
                flight_of(conn, int(row["id"]))
                if row["activity"] == "paragliding"
                else None
            )
        return _whole(row).model_copy(update={"flight": flight})

    def save(
        self, user_id: int, key: str, body: ActivityRequestBody
    ) -> tuple[ActivityBody, bool]:
        """The run, and whether it is new: one already saved stays as it
        was."""
        saved = self._row(user_id, key)
        if saved is not None:
            return _listed(saved), False
        run = recorded(body, self.now())
        # Counted before the transaction, as the place: it keeps the lock
        # of the account short.
        found = bests_of(run, body.activity)
        ski_names = ski_names_of(run, body.activity, self.ski_dir)
        # Its drawing may say a faster sport after it (run_recount.py).
        waiting = (
            body.model_dump_json(exclude_unset=True)
            if self.recent is not None and waits_for_its_sport(body, run)
            else None
        )
        # Asked before the transaction: the service may take seconds.
        place = self.places.name_of(run.start)
        with self.database.connect() as conn:
            # One account's runs change one at a time: the count below is
            # the count when the row goes in.
            conn.execute(
                "SELECT 1 FROM users WHERE id = %s FOR UPDATE", (user_id,)
            ).fetchone()
            saved = conn.execute(
                f"SELECT {LISTED_COLUMNS} FROM runs WHERE user_id = %s AND key = %s",
                (user_id, key),
            ).fetchone()
            if saved is not None:
                return _listed(saved), False
            count = conn.execute(
                "SELECT count(*) AS n FROM runs WHERE user_id = %s", (user_id,)
            ).fetchone()
            assert count is not None
            if count["n"] >= MAX_ACTIVITIES:
                raise AccountError(422, "invalid_request", ACTIVITIES_FULL)
            row = conn.execute(
                "INSERT INTO runs (user_id, key, route, route_similarity, shape,"
                " word, style, title, track, pauses, started_at, distance_m,"
                " duration_s, score, fidelity, place, created_at, walks, activity,"
                " route_rotation_deg, climb_m, source, ski_names)"
                " VALUES (%s, %s, ST_GeomFromText(%s, 4326), %s, %s, %s, %s, %s,"
                " ST_GeomFromText(%s, 4326), %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,"
                " %s, %s, %s, %s)"
                f" RETURNING {LISTED_COLUMNS}",
                (
                    user_id,
                    key,
                    None if body.points is None else _route_wkt(body.points),
                    body.similarity,
                    body.shape,
                    body.word,
                    body.style,
                    body.title,
                    _track_wkt(run.track),
                    Jsonb([_pause(pause) for pause in run.pauses]),
                    run.started_at,
                    run.distance_m,
                    run.duration_s,
                    run.score,
                    run.fidelity,
                    place,
                    self.now(),
                    Jsonb([list(walk) for walk in body.walks]),
                    body.activity,
                    body.rotation_deg,
                    run.climb_m,
                    body.source,
                    ski_names,
                ),
            ).fetchone()
            assert row is not None
            # Its personal bests, of any run (TASK-368, ADR-0312).
            keep_run_bests(conn, row["id"], found)
            # Where a flight leaves the ground, for the history of its
            # takeoff (TASK-544, ADR-0430).
            if body.activity == FLIGHT:
                refresh_takeoff(conn, row["id"])
            # What the run is worth to the shape game, in the same
            # transaction (TASK-296, game.py). A run of another app is
            # worth nothing to it (TASK-312, ADR-0272).
            if body.source == MUW:
                after_run_saved(
                    conn,
                    user_id,
                    row["id"],
                    run.started_at,
                    run.track,
                    run.pauses,
                    body.activity,
                    self.now(),
                    body.utc_offset_min,
                )
            # One more run along this line, for whoever asks it next
            # (ADR-0256): the line's name only, never who ran it.
            if body.points is not None:
                count_run(conn, line_key(body.points))
            if self.recent is not None and waiting is not None:
                self.recent.hold(user_id, key, row["id"], waiting)
            return _listed(row), True

    def keep_post(
        self, user_id: int, key: str, body: RunPostRequestBody
    ) -> RunPostBody | None:
        """The post of the run, as shared now (TASK-258): written whole,
        over the one before. None for a run the account does not have. A
        flight's numbers (TASK-479 part F4a) are kept only for a flight."""
        post = RunPostBody(**body.model_dump(), shared_at=self.now())
        kept = post.model_dump(mode="json")
        without_numbers = {k: v for k, v in kept.items() if k != "flight_numbers"}
        with self.database.connect() as conn:
            row = conn.execute(
                "UPDATE runs SET post = CASE WHEN activity = %s THEN %s ELSE %s END"
                " WHERE user_id = %s AND key = %s RETURNING post",
                (
                    POST_FLIGHT_ACTIVITY,
                    Jsonb(kept),
                    Jsonb(without_numbers),
                    user_id,
                    key,
                ),
            ).fetchone()
        return None if row is None else _kept_post(row["post"])

    def remove(self, user_id: int, key: str) -> None:
        """Gone, or never there: the same."""
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM runs WHERE user_id = %s AND key = %s", (user_id, key)
            )
        # After it: a run is held before it can be found, and so deleted.
        if self.recent is not None:
            self.recent.take(user_id, key)


def activities_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> Activities:
    """In the database of the accounts, on the same clock."""
    places: PlaceNames = request.app.state.run_places
    ski_dir = getattr(request.app.state, "ski_dir", None)
    recent: RecentRuns = request.app.state.recent_runs
    return Activities(accounts.database, places, accounts.now, ski_dir, recent)


def activity_routes() -> APIRouter:
    router = APIRouter(tags=["activities"], responses=ACCOUNT_ERRORS)

    @router.get("/me/activities")
    def list_activities(
        activities: Annotated[Activities, Depends(activities_of)],
        user: Annotated[UserBody, Depends(current_user)],
        reads: Shown,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
    ) -> ActivitiesBody:
        return activities.listing(user.id, limit, cursor, reads)

    @router.get("/me/activities/{key}", responses={404: {"model": ErrorBody}})
    def get_activity(
        key: Key,
        activities: Annotated[Activities, Depends(activities_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> ActivityDetailBody:
        activity = activities.get(user.id, key)
        if activity is None:
            raise HTTPException(404, UNKNOWN_ACTIVITY)
        return activity

    # Sending a run twice saves it once: 201 the first time, then 200.
    @router.put("/me/activities/{key}", responses={201: {"model": ActivityBody}})
    def save_activity(
        key: Key,
        body: ActivityRequestBody,
        request: Request,
        response: Response,
        activities: Annotated[Activities, Depends(activities_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> ActivityBody:
        activity, created = activities.save(user.id, key, body)
        if created:
            response.status_code = 201
            if activity.score is not None:
                # A run along a route, kept: the search led somewhere
                # (TASK-130). Once, when the run is new, and only how well
                # it went: nothing of who ran it, nor where.
                insights: Insights = request.app.state.run_insights
                insights.record("run_scored", quality=round(activity.score / 100, 3))
            # The shapes the new run unlocked, told after its write
            # (TASK-296); a run of another app unlocks none (TASK-312).
            if activity.source == MUW:
                notify_unlocked(request, user.id, key)
        return activity

    # The post, as shared: the last one wins (TASK-258).
    @router.put("/me/activities/{key}/post", responses={404: {"model": ErrorBody}})
    def keep_post(
        key: Key,
        body: RunPostRequestBody,
        activities: Annotated[Activities, Depends(activities_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> RunPostBody:
        post = activities.keep_post(user.id, key, body)
        if post is None:
            raise HTTPException(404, UNKNOWN_ACTIVITY)
        return post

    @router.delete("/me/activities/{key}", status_code=204)
    def remove_activity(
        key: Key,
        activities: Annotated[Activities, Depends(activities_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> Response:
        activities.remove(user.id, key)
        return Response(status_code=204)

    return router


def install_activities(
    app: FastAPI,
    places: PlaceNames | None = None,
    insights: Insights | None = None,
) -> None:
    """The runs of the accounts; after install_accounts, which sets the
    database and the errors. `places` None: the environment's key.
    `insights` hears of each new run saved with a score; None: nobody."""
    app.state.run_places = places if places is not None else PlaceNames.from_env()
    app.state.run_insights = insights if insights is not None else Insights(None)
    # The runs that wait for their sport, gone with their account (TASK-707).
    app.state.recent_runs = RecentRuns()
    app.state.before_account_delete.append(app.state.recent_runs.forget_account)
    app.include_router(activity_routes())
