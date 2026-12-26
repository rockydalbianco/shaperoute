"""Drawings: the runs an account shows the other members (TASK-117,
TASK-208, docs/API.md, «Drawings»).

A run saved in My activities (activities.py) is private. Its owner may give
it a title, a description, the members it tags, up to ten photos
(drawing_photos.py), and say who can see it (ADR-0170): every member, the
members who follow it with the request accepted (follows.py), or only
itself. The photos are kept here only while others can see the drawing:
while only its owner does, they stay on the phone (the user's choice,
2026-10-03).

What the others see is the whole track, start and end included (the
user's choice, ADR-0330: the 200 m cut of ADR-0114 spoilt the drawing),
without times and without the planned route. The owner keeps the whole
run, times too, in My activities.

Who may see a drawing is asked in one place, drawing_seen_sql: the
drawing, its photos and its comments (TASK-120) follow it.

Score, metres and seconds are the run's, counted by the API when it was
saved: nothing here takes them from the app. Deleting the run, or the
account, deletes its drawing (ON DELETE CASCADE); deleting an account
tagged takes its name off the drawing.

The lists and the drawing alone leave out what the app does not read, as
its header X-MuW-Reads says (reads.py, TASK-387): an app of before the walks
and the days on the snow never receives one, and finds none by its id.
"""

from __future__ import annotations

import json
import unicodedata
from collections import defaultdict
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

import psycopg
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    FastAPI,
    HTTPException,
    Query,
    Request,
    Response,
)
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SerializerFunctionWrapHandler,
    field_serializer,
    model_serializer,
)
from route_engine.geo import path_length_m

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import (
    EPOCH,
    MICROSECOND,
    POST_FLIGHT_ACTIVITY,
    TRACKLESS_ACTIVITIES,
    UNKNOWN_ACTIVITY,
    Key,
    PostFlightNumbersBody,
    RunActivity,
    RunSource,
    turn_kept,
)
from shaperoute_api.answer_lines import short_line
from shaperoute_api.db import Database
from shaperoute_api.flight_legs import ActivityFlightBody, flight_of
from shaperoute_api.flight_takeoffs import refresh_takeoff
from shaperoute_api.follows import apart_sql, follows_sql
from shaperoute_api.outfit_tags import OutfitTagBody, tags_on_photos
from shaperoute_api.push import notify_tagged, tagged_before
from shaperoute_api.reads import (
    EVERYTHING,
    INDOOR_ACTIVITIES,
    INDOOR_RUN_ACTIVITIES,
    Reads,
    Shown,
)
from shaperoute_api.recommended import preview
from shaperoute_api.run_recount import count_again
from shaperoute_api.run_stats import (
    FlightSplitBody,
    RunStatsBody,
    SkiDescentsBody,
    seen_stats,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.sleep_seen import SEEN_SLEEP_SQL, SleepSummaryBody, seen_sleep
from shaperoute_api.sport_corrected import sport_changed

# A shorter track is a rounding of a fix, not a drawing.
MIN_LEFT_M = 1.0
MAX_TITLE_LENGTH = 60
MAX_DESCRIPTION_LENGTH = 500
MAX_TAGS = 10
# Besides the map, which is the first picture of a drawing (TASK-208).
MAX_PHOTOS = 10
# In `item_order` (ADR-0301): the map, and a photo by its place.
ORDER_DRAWING = "drawing"
ORDER_PHOTO = "photo:"
PAGE_SIZE = 20
MAX_PAGE_SIZE = 50
# Where a page ended: the start of its last run, in microseconds, and the id
# of its drawing, which is random, so a cursor says nothing about the others.
CURSOR_PATTERN = r"^\d{1,17}-[0-9a-f]{32}$"

# Who can see a drawing (ADR-0170): every member, the members who follow its
# owner with the request accepted, or only its owner.
Visibility = Literal["everyone", "followers", "only_me"]
# Where a drawing comes from: its run's `source`, or `photos` for a post of
# photos only, without a run (TASK-312 part C, photo_posts.py).
PHOTOS_SOURCE = "photos"
# `plan` for a gym plan posted (TASK-485, plan_posts.py), `routine` for a
# stretching routine posted (TASK-466 part E, routine_posts.py), `recipe`
# for a member's recipe posted (TASK-564 part A, recipe_posts.py),
# `prevention` for a «Prevention» routine done and posted (TASK-634 part C,
# prevention_posts.py).
DrawingSource = (
    RunSource | Literal["photos", "sleep", "plan", "routine", "recipe", "prevention"]
)
# The only ones that come with the line of a description.
LINE_BREAK = "\n"

TITLE_TOO_LONG = f"A title is at most {MAX_TITLE_LENGTH} characters."
TITLE_NOT_TEXT = "A title is one line of words: it cannot hold control characters."
DESCRIPTION_TOO_LONG = f"A description is at most {MAX_DESCRIPTION_LENGTH} characters."
DESCRIPTION_NOT_TEXT = (
    "A description is lines of words: it cannot hold other control characters."
)
NO_VISIBILITY = "Say who can see it: visibility."
VISIBILITY_TWICE = "Say who can see it once: visibility, or public, not both."
TAG_UNKNOWN = "Only MuW members can be tagged: one of these is not."
TAG_YOURSELF = "You cannot tag yourself."
TAG_TWICE = "Each person is tagged once."
TOO_SHORT = "This run is too short to publish."
# A workout at the gym and a swim in a pool have no track and a run has one
# (TASK-385, TASK-400): the drawing cannot make one the other.
NOT_TRACKLESS = "A workout at the gym stays one, and a run stays a run."
NO_DRAWING = "No drawing with this id."
PHOTOS_ON_THE_PHONE = (
    "Photos stay on the phone while only you see this run: choose Everyone or"
    " Followers first."
)
NO_PROFILE = "No profile with this id."

LatLon = tuple[float, float]


# --- Who may see a drawing, in the SQL of this module and of the others ---


def drawing_seen_sql(viewer: str) -> str:
    """An SQL condition: the account `viewer` may open the drawing `d` (FROM
    drawings d), of a run or of photos only (TASK-312 part C): its owner is
    `d.user_id`. Its owner always; the others once it is published, when it
    is for everyone, or for the followers and they follow its owner with the
    request accepted. `viewer` is a column or a placeholder holding a
    users.id, read once: one value for a `%s`.

    The question every reader of a drawing asks: its photos, and its
    comments (TASK-120), are seen by whoever sees it. Never across a block,
    either way (TASK-121, ADR-0228): as for an id that is not there. Hidden
    from a report's email (TASK-291, ADR-0251), only its owner sees it."""
    return (
        f"EXISTS (SELECT 1 FROM (SELECT {viewer}::bigint AS id) seer"
        " WHERE (seer.id = d.user_id OR (d.hidden_at IS NULL"
        # Implied by the visibility for a drawing of a run; a post of photos
        # only waits for its first photo (migration 0080).
        " AND d.published_at IS NOT NULL"
        " AND (d.visibility = 'everyone' OR (d.visibility = 'followers'"
        f" AND {follows_sql('seer.id', 'd.user_id')}))))"
        f" AND NOT {apart_sql('seer.id', 'd.user_id')})"
    )


def shown_sql(viewer: str) -> str:
    """An SQL condition, as drawing_seen_sql: the drawing `d` is on its
    owner's profile for `viewer`. Only the published ones, also to the owner
    (ADR-0159, point 8): for everyone, or for the followers and `viewer` is
    one of them or the owner. Never across a block (TASK-121): the feed and
    the profiles leave those drawings out. Hidden from a report's email
    (TASK-291), only on its owner's own view of its profile. A post of
    photos only waiting for its first photo is on no profile."""
    return (
        f"EXISTS (SELECT 1 FROM (SELECT {viewer}::bigint AS id) seer"
        " WHERE (d.visibility = 'everyone' OR (d.visibility = 'followers'"
        f" AND (seer.id = d.user_id OR {follows_sql('seer.id', 'd.user_id')})))"
        " AND d.published_at IS NOT NULL"
        " AND (d.hidden_at IS NULL OR seer.id = d.user_id)"
        f" AND NOT {apart_sql('seer.id', 'd.user_id')})"
    )


def published_count_sql(user_column: str, viewer: str | None = None) -> str:
    """How many drawings of the account in `user_column` are on its profile
    for `viewer`, as a subquery: the number on its profile (profiles.py).
    Without `viewer`, those every member sees: not those hidden (TASK-291).
    """
    shown = (
        "d.visibility = 'everyone' AND d.hidden_at IS NULL"
        " AND d.published_at IS NOT NULL"
        if viewer is None
        else shown_sql(viewer)
    )
    return (
        "(SELECT count(*) FROM drawings d"
        f" WHERE d.user_id = {user_column} AND {shown})"
    )


# --- What the others see of a track ---


def shown_track(points: Sequence[LatLon]) -> list[LatLon]:
    """What the others see of the track: all of it (ADR-0330); [] when it is
    shorter than MIN_LEFT_M."""
    if path_length_m(points) < MIN_LEFT_M:
        return []
    return list(points)


def checked_title(value: str | None) -> str | None:
    """The title as kept: without spaces at either end, None for none; or
    422 saying what is wrong with it."""
    if value is None:
        return None
    title = value.strip()
    if len(title) > MAX_TITLE_LENGTH:
        raise AccountError(422, "invalid_request", TITLE_TOO_LONG)
    if any(unicodedata.category(c) == "Cc" for c in title):
        raise AccountError(422, "invalid_request", TITLE_NOT_TEXT)
    return title or None


def checked_description(value: str | None) -> str | None:
    """The description as kept: its lines ended by "\\n" alone, without
    spaces at either end, None for none; or 422 saying what is wrong with
    it. Not filtered for negative words: the owner's own account of its own
    run (the user's choice, ADR-0170)."""
    if value is None:
        return None
    text = value.replace("\r\n", LINE_BREAK).replace("\r", LINE_BREAK).strip()
    if len(text) > MAX_DESCRIPTION_LENGTH:
        raise AccountError(422, "invalid_request", DESCRIPTION_TOO_LONG)
    if any(unicodedata.category(c) == "Cc" and c != LINE_BREAK for c in text):
        raise AccountError(422, "invalid_request", DESCRIPTION_NOT_TEXT)
    return text or None


# --- The bodies ---


class DrawingRequestBody(BaseModel):
    """PUT /me/activities/{key}/drawing: the drawing as it should be now:
    packages/shared-types/fixtures/drawing-request-details.json, and
    drawing-request.json as an app before TASK-208 sends it."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(
        default=None,
        description=f"At most {MAX_TITLE_LENGTH} characters; null or empty: none.",
    )
    visibility: Visibility | None = Field(
        default=None,
        description="Who can see it; or `public`, never both.",
    )
    public: bool | None = Field(
        default=None,
        description=(
            "An app before TASK-208: true is `everyone`, false `only_me`; or"
            " `visibility`, never both."
        ),
    )
    description: str | None = Field(
        default=None,
        description=(
            f"At most {MAX_DESCRIPTION_LENGTH} characters, lines and all; null"
            " or empty: none; missing: as it was."
        ),
    )
    activity: RunActivity | None = Field(
        default=None, description="What the run was; missing or null: as it was."
    )
    tags: list[UUID] | None = Field(
        default=None,
        max_length=MAX_TAGS,
        description=(
            f"The public_id of the members tagged, in order, at most {MAX_TAGS};"
            " []: none; missing or null: as they were."
        ),
    )

    def chosen(self) -> Visibility:
        """Who can see it, from either field; 422 for none or both."""
        if self.visibility is not None and self.public is not None:
            raise AccountError(422, "invalid_request", VISIBILITY_TWICE)
        if self.visibility is not None:
            return self.visibility
        if self.public is not None:
            return "everyone" if self.public else "only_me"
        raise AccountError(422, "invalid_request", NO_VISIBILITY)


class TagBody(BaseModel):
    """A member tagged in a drawing, as the profile says it: never the
    email."""

    public_id: UUID
    username: str


class PhotoBody(BaseModel):
    """A photo of a drawing, besides its map: a JPEG fetched with the token
    from `url` (GET /drawings/{id}/photos/{n})."""

    n: int
    """Its place, 1 to MAX_PHOTOS: a place emptied stays empty, and a place
    says which photo, not where it stands (`order`, ADR-0301)."""
    url: str
    """On this API; it changes when the photo does."""
    width: int
    height: int
    outfit_tags: list[OutfitTagBody] = Field(default_factory=list)
    """What its owner wears in it (TASK-394, outfit_tags.py): to whoever
    sees the photo; the link and the totals to its owner only."""


class MyDrawingBody(BaseModel):
    """What the owner chose for one of its runs:
    packages/shared-types/fixtures/my-drawing-details.json, and
    my-drawing.json as an API before TASK-208 answered."""

    key: str
    """The run's, as in My activities."""
    id: UUID | None
    """What the others open it with; null for a run never given a drawing:
    no title, no photo, never published."""
    title: str | None
    public: bool
    """Every member sees it: `visibility` is `everyone`. For an app before
    TASK-208."""
    published_at: datetime | None
    """When the others could first see it since it was last `only_me`; null
    while it is."""
    visibility: Visibility
    description: str | None
    activity: RunActivity
    """The run's."""
    source: RunSource = "muw"
    """The run's (TASK-312): `file` for an activity of another app, which
    the app shows with «Imported». Always answered; the default is for the
    examples written before."""
    tags: list[TagBody]
    photos: list[PhotoBody]
    """In the post's order, for an app that does not read `order`."""
    order: list[str] | None = None
    """The post's order, the map among the photos: `drawing`, `photo:2`
    (TASK-348, ADR-0301). Null: never ordered, the map first and the photos
    by place. Always answered; the default is for the examples written
    before."""


class MyDrawingsBody(BaseModel):
    """GET /me/drawings: every run of the account given a drawing, the
    latest run first."""

    drawings: list[MyDrawingBody]


class AuthorBody(BaseModel):
    """Who published a drawing, as the profile says it: never the email."""

    public_id: UUID
    username: str


class SeenFields(BaseModel):
    """What the others see of a drawing, in a list and whole."""

    id: UUID
    title: str | None
    """The owner's; null: none."""
    started_at: datetime
    published_at: datetime | None
    """Null only for its owner, on one only it sees."""
    place: str | None
    shape: str | None
    word: str | None
    style: str | None
    route_title: str | None
    """What the planned route draws, when neither a shape nor a word says it:
    the run's `title` in My activities."""
    distance_m: int
    duration_s: int
    score: int | None
    fidelity: float | None
    visibility: Visibility
    description: str | None
    activity: RunActivity | None
    """The run's; null only for a post of photos only (`source` `photos`),
    which only an app that reads `photos` receives (reads.py)."""
    source: DrawingSource = "muw"
    """The run's (TASK-312): `file` for an activity of another app, shown
    with «Imported»; `photos` for a post of photos only (part C), which has
    no run: no place, shape, word, style, score or turn, 0 metres and 0
    seconds, `started_at` when it was published, no line. Always answered;
    the default is for the examples written before."""
    tags: list[TagBody]
    photos: list[PhotoBody]
    """In the post's order, for an app that does not read `order`."""
    order: list[str] | None = None
    """As in MyDrawingBody (TASK-348, ADR-0301)."""
    rotation_deg: float | None = None
    """How far the planned route's shape is turned (TASK-232, ADR-0195),
    as My activities has it: the drawing is shown turned back, so it reads
    upright. Null for a run without a route, one north up and every run
    saved before. Always answered; the default is for the examples written
    before."""
    ski_descents: SkiDescentsBody | None = None
    """A day of alpine skiing: the metres and the seconds of its descents
    alone, which its calories are counted on (TASK-424 part C2b,
    run_stats.py); null for any other run, and for a day whose phone sent no
    parts."""
    flight_split: FlightSplitBody | None = None
    """A race on foot and in the air (hike & fly, TASK-305 part R6a,
    run_stats.py): each kind added up; null for any other run, and for a
    flight with no part on foot."""
    flight_numbers: PostFlightNumbersBody | None = None
    """A flight's numbers as its pilot shared them in the post (TASK-479
    part F4a, activities.py): XC score, highest point, best climb and the
    vario along the line, for the Feed; null for any other run and for a
    flight whose post has none. Always answered; the default is for the
    examples written before."""
    linkable: bool = False
    """The drawing can be opened by its link on the site, without an account
    (TASK-455 part C, post_links.py): it is for everyone, it has a line, and
    its owner leaves «Links to my posts» on. The app shows «Share link» only
    then. Always answered; the default is for the examples written before."""
    post_links_on: bool = False
    """Its owner leaves «Links to my posts» on and the drawing is not hidden
    (TASK-482 part E, ADR-0391): the app offers «Share link» to everyone who
    sees it, on a «Followers» post and on one with no line too, and the link
    opens the post in the app for whoever may see it there. Told only to who
    already sees the drawing; the page of the link and GET /post still go by
    `linkable` alone. Always answered; the default is for the examples
    written before."""
    track_photo: bool = False
    """Other members who see the drawing may make a photo with its line
    (TASK-525 part A, track_photos.py): it has a line, it is not hidden, and
    its owner leaves «Photos of my activities» on. The app offers the photo
    on another's drawing only then; on one's own, always. Always answered;
    the default is for the examples written before."""
    plan: dict[str, Any] | None = None
    """A gym plan posted (TASK-485, plan_posts.py, `source` `plan`): the plan
    as it was posted, `GymPlanPosted`, with its exercises and kg; null for
    any other post. Always answered; the default is for the examples
    written before."""
    routine: dict[str, Any] | None = None
    """A stretching routine posted (TASK-466 part E, routine_posts.py,
    `source` `routine`): the routine as it was posted,
    `StretchRoutinePosted`, with its exercises and seconds; null for any
    other post. Always answered; the default is for the examples written
    before, and an app that does not know it leaves it unread."""
    recipe: dict[str, Any] | None = None
    """A member's recipe posted (TASK-564 part A, recipe_posts.py, `source`
    `recipe`): the recipe as its owner sent it last, `RecipePosted`, with
    its ingredients and steps and no number of calories; its photos are in
    `photos`. Null for any other post. Always answered; the default is for
    the examples written before, and an app that does not know it leaves it
    unread."""
    prevention: dict[str, Any] | None = None
    """A «Prevention» routine done and posted (TASK-634 part C,
    prevention_posts.py, `source` `prevention`): the zone, the minutes and
    the keys of the exercises, `PreventionDone`. Null for any other post.
    Always answered; the default is for the examples written before, and an
    app that does not know it leaves it unread."""
    sleep: SleepSummaryBody | None = None
    """«Sleep last night» (TASK-467 part B1b, sleep_seen.py): the night
    before the activity, while its owner shows it in the post; null for a
    post without one and for one whose owner hides it, to the owner too."""

    @field_serializer("sleep", mode="wrap")
    def _stages_untold_are_left_out(
        self, value: SleepSummaryBody | None, said: SerializerFunctionWrapHandler
    ):
        # As GET /drawings/{id}/sleep says a night no watch told the stages
        # of: without `stages`, not with a null. No return type, so the
        # schema stays the night's own.
        night = said(value)
        if isinstance(night, dict) and night.get("stages") is None:
            night.pop("stages", None)
        return night


class DrawingBody(SeenFields):
    """A drawing as the others see it in a list, with a light preview of its
    track: packages/shared-types/fixtures/drawings-details.json."""

    track_preview: list[LatLon]


class DrawingsBody(BaseModel):
    """A page of a profile's drawings, the latest run first (a post of
    photos only by when it was published, TASK-312 part C)."""

    drawings: list[DrawingBody]
    next: str | None
    """The `cursor` of the next page; null on the last one."""
    total: int
    """How many drawings of the profile the one who asks sees, on every
    page."""


class DrawingDetailBody(SeenFields):
    """GET /drawings/{id}: one drawing whole, to show on the map:
    packages/shared-types/fixtures/drawing-details.json."""

    author: AuthorBody
    public: bool
    """Every member sees it: `visibility` is `everyone`."""
    track: list[LatLon]
    """The track, every point of it, without times; empty only for its
    owner's run too short to publish."""
    stats: RunStatsBody | None = None
    """Splits, elevation, cadence, calories, heart rate (TASK-410 C,
    run_stats.py), as the one who asks may see them; null for a run without
    any, as every run saved before them."""
    flight: ActivityFlightBody | None = None
    """A race on foot and in the air (TASK-305 part R6e, flight_legs.py):
    its parts in the air as [from, to] indices into `track`, and the two
    kinds added up, as GET /me/activities/{key} gives them. Left out of the
    answer for any other drawing, for a flight without parts on foot, and
    when `track` has not the run's points."""

    @model_serializer(mode="wrap")
    def _without_flight(self, handler: SerializerFunctionWrapHandler):
        # No return type, so the answer's schema stays the drawing's own
        # fields: with one it would be any object.
        answer: dict[str, Any] = handler(self)
        if answer.get("flight") is None:
            answer.pop("flight", None)
        return answer


# --- The drawings in the database ---

# When the drawing `d` was made, for FROM drawings d LEFT JOIN runs r: its
# run's start, or for a post of photos only (TASK-312 part C) when it was
# published, and while it waits for its first photo when it was last kept.
# The order of a profile's drawings and the cursor of its pages.
DRAWN_AT_SQL = "coalesce(r.started_at, d.published_at, d.updated_at)"
# Its run, when it has one (TASK-312 part C): every reader of a drawing that
# a post of photos only must also reach.
WITH_RUN_SQL = "drawings d LEFT JOIN runs r ON r.id = d.run_id"

# Whether the drawing `d` of the run `r` can be opened by its link (TASK-455
# part C, ADR-0382, post_links.py): every member sees it, it is not hidden,
# it has a line, and its owner is not hidden and leaves «Links to my posts»
# on. One condition for what the app is told (`linkable`) and for what the
# page of the link is given: they never disagree.
LINKABLE_SQL = (
    "(d.visibility = 'everyone' AND d.hidden_at IS NULL AND d.track IS NOT NULL"
    " AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = d.user_id"
    " AND owner.post_links AND owner.hidden_at IS NULL))"
)

# Whether the app may offer the link of the drawing `d` to who sees it
# (TASK-482 part E, ADR-0391): its owner is not hidden and leaves «Links to
# my posts» on, and it is not hidden. Any visibility, with a line or not: the
# link opens the post in the app only for who may see it there, and the page
# of the link still shows only what LINKABLE_SQL allows.
POST_LINKS_ON_SQL = (
    "(d.hidden_at IS NULL"
    " AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = d.user_id"
    " AND owner.post_links AND owner.hidden_at IS NULL))"
)

# Whether other members who see the drawing `d` may make a photo with its
# line (TASK-525 part A, ADR-0422, track_photos.py): it has a line, it is not
# hidden, and its owner is not hidden and leaves «Photos of my activities»
# on. Who sees the drawing at all stays the rule of each list.
TRACK_PHOTO_SQL = (
    "(d.hidden_at IS NULL AND d.track IS NOT NULL"
    " AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = d.user_id"
    " AND owner.track_photos AND owner.hidden_at IS NULL))"
)

_SEEN_FIELDS = (
    "d.id, d.title, d.visibility, d.description, d.published_at,"
    f" {DRAWN_AT_SQL} AS started_at, r.place, r.shape, r.word, r.style,"
    " r.title AS route_title, coalesce(r.distance_m, 0) AS distance_m,"
    " coalesce(r.duration_s, 0) AS duration_s, r.score, r.fidelity, r.activity,"
    " r.route_rotation_deg, coalesce(r.source, CASE"
    " WHEN d.sleep_night_id IS NOT NULL THEN 'sleep'"
    " WHEN d.plan IS NOT NULL THEN 'plan'"
    " WHEN d.stretch_routine IS NOT NULL THEN 'routine'"
    " WHEN d.recipe IS NOT NULL THEN 'recipe'"
    " WHEN d.prevention IS NOT NULL THEN 'prevention'"
    f" ELSE '{PHOTOS_SOURCE}' END) AS source,"
    # The plan of a gym plan posted (TASK-485): on the drawing itself.
    " d.plan,"
    # The routine of a stretching routine posted (TASK-466 part E): the same.
    " d.stretch_routine AS routine,"
    # The recipe of a member's recipe posted (TASK-564 part A): the same.
    " d.recipe,"
    # What was done of a «Prevention» routine posted (TASK-634 part C).
    " d.prevention,"
    # The descents of a day of skiing (TASK-424 part C2b): one key of its
    # run_stats row, by its primary key.
    " (SELECT s.stats -> 'ski_descents' FROM run_stats s WHERE s.run_id = r.id)"
    " AS ski_descents,"
    # On foot and in the air, a flight's (TASK-305 part R6a): the same row.
    " (SELECT s.stats -> 'flight_split' FROM run_stats s WHERE s.run_id = r.id)"
    " AS flight_split,"
    # A flight's numbers in its post (TASK-479 part F4a): on the run itself.
    f" CASE WHEN r.activity = '{POST_FLIGHT_ACTIVITY}'"
    " THEN r.post -> 'flight_numbers' END AS flight_numbers,"
    # The night shown in the post (TASK-467 part B1b): one row of
    # sleep_nights, by its primary key.
    f" {SEEN_SLEEP_SQL} AS sleep,"
    # Whether the drawing has a link (TASK-455 part C): for everyone, with a
    # line, and its owner leaves «Links to my posts» on.
    f" {LINKABLE_SQL} AS linkable,"
    # Whether the app offers its link at all (TASK-482 part E): any
    # visibility, its owner's switch on.
    f" {POST_LINKS_ON_SQL} AS post_links_on,"
    # Whether others may make a photo with its line (TASK-525 part A).
    f" {TRACK_PHOTO_SQL} AS track_photo"
)
# One drawing, its track whole.
SEEN_COLUMNS = f"{_SEEN_FIELDS}, ST_AsGeoJSON(d.track, 15) AS track"
# A drawing in a list: as `track`, the preview PostgreSQL keeps of it
# (migration 0022, TASK-288), the points `preview` would take of the whole.
LISTED_COLUMNS = f"{_SEEN_FIELDS}, ST_AsGeoJSON(d.preview, 15) AS track"
MINE_COLUMNS = (
    "r.key, r.activity, r.source, d.id, d.title, d.visibility, d.description,"
    " d.published_at, r.user_id"
)
# The run of a drawing, locked while its drawing changes.
RUN_TO_DRAW = (
    "SELECT id, activity, ST_AsGeoJSON(ST_Force2D(track), 15) AS track,"
    " EXISTS (SELECT 1 FROM pool_swims p WHERE p.run_id = runs.id) AS pool"
    " FROM runs"
    " WHERE user_id = %s AND key = %s FOR UPDATE"
)

Connection = psycopg.Connection[DictRow]


def _line(geojson: str | None) -> list[LatLon]:
    if geojson is None:
        return []
    coordinates: list[list[float]] = json.loads(geojson)["coordinates"]
    return [(lat, lon) for lon, lat in coordinates]


def _line_wkt(points: Sequence[LatLon]) -> str:
    """The line as PostGIS reads it: (lon lat), every digit kept."""
    return "LINESTRING(" + ",".join(f"{lon!r} {lat!r}" for lat, lon in points) + ")"


def photo_url(drawing_id: UUID, n: int, updated_at: datetime) -> str:
    """Where a photo is read; a new one in the same place has a new address,
    so a phone never shows the one before from its cache."""
    version = (updated_at - EPOCH) // MICROSECOND
    return f"/drawings/{drawing_id}/photos/{n}?v={version}"


@dataclass(frozen=True)
class Details:
    """The tags, the photos and the order of some drawings, by id."""

    tags: dict[UUID, list[TagBody]]
    photos: dict[UUID, list[PhotoBody]]
    orders: dict[UUID, list[str]]


def in_order(
    item_order: Sequence[str], photos: Sequence[PhotoBody]
) -> tuple[list[PhotoBody], list[str]]:
    """The photos in the order chosen, and that order as it stands now: a
    place emptied leaves it, and a photo it does not name comes last, by
    place. An order may name a photo not sent yet: the phone sends the order
    and the photos one by one, in any order, without network in between."""
    by_item = {f"{ORDER_PHOTO}{photo.n}": photo for photo in photos}
    order = [item for item in item_order if item == ORDER_DRAWING or item in by_item]
    order += [item for item in by_item if item not in order]
    return [by_item[item] for item in order if item in by_item], order


def _details(
    conn: Connection,
    ids: Sequence[UUID],
    viewer_id: int | None = None,
    reader_id: int | None = None,
) -> Details:
    """In four reads for a page, never the bytes of a photo. The items on
    the photos as `viewer_id` sees them (outfit_tags.tags_on_photos): None,
    as anyone but their owner.

    The people tagged as the reader sees them (TASK-567 part A): never one
    kept apart from the post's owner (a block between them, rows written
    before blocks took tags away included) or from the reader, who is
    `reader_id`, else `viewer_id`; nobody: only the first rule."""
    tags: dict[UUID, list[TagBody]] = defaultdict(list)
    photos: dict[UUID, list[PhotoBody]] = defaultdict(list)
    orders: dict[UUID, list[str]] = {}
    reader = reader_id if reader_id is not None else viewer_id
    if ids:
        seen = "" if reader is None else f" AND NOT {apart_sql('%s', 't.user_id')}"
        for row in conn.execute(
            "SELECT t.drawing_id, u.public_id, u.username FROM drawing_tags t"
            " JOIN users u ON u.id = t.user_id"
            " JOIN drawings tagged_in ON tagged_in.id = t.drawing_id"
            " WHERE t.drawing_id = ANY(%s)"
            f" AND NOT {apart_sql('tagged_in.user_id', 't.user_id')}{seen}"
            " ORDER BY t.position",
            (list(ids),) if reader is None else (list(ids), reader),
        ):
            tags[row["drawing_id"]].append(
                TagBody(public_id=row["public_id"], username=row["username"])
            )
        outfits = tags_on_photos(conn, ids, viewer_id)
        for row in conn.execute(
            "SELECT drawing_id, n, width, height, updated_at FROM drawing_photos"
            " WHERE drawing_id = ANY(%s) ORDER BY n",
            (list(ids),),
        ):
            photos[row["drawing_id"]].append(
                PhotoBody(
                    n=row["n"],
                    url=photo_url(row["drawing_id"], row["n"], row["updated_at"]),
                    width=row["width"],
                    height=row["height"],
                    outfit_tags=outfits.get((row["drawing_id"], row["n"]), []),
                )
            )
        for row in conn.execute(
            "SELECT id, item_order FROM drawings"
            " WHERE id = ANY(%s) AND item_order IS NOT NULL",
            (list(ids),),
        ):
            drawing_id = row["id"]
            photos[drawing_id], orders[drawing_id] = in_order(
                row["item_order"], photos[drawing_id]
            )
    return Details(tags, photos, orders)


def _seen(row: DictRow, details: Details) -> dict[str, Any]:
    fidelity = row["fidelity"]
    return {
        "id": row["id"],
        "title": row["title"],
        "started_at": row["started_at"],
        "published_at": row["published_at"],
        "place": row["place"],
        "shape": row["shape"],
        "word": row["word"],
        "style": row["style"],
        "route_title": row["route_title"],
        "distance_m": row["distance_m"],
        "duration_s": row["duration_s"],
        "score": row["score"],
        # A `real` column: without rounding 0.83 comes back as 0.8299999833.
        "fidelity": None if fidelity is None else round(fidelity, 4),
        "visibility": row["visibility"],
        "description": row["description"],
        "activity": row["activity"],
        "source": row["source"],
        "tags": details.tags.get(row["id"], []),
        "photos": details.photos.get(row["id"], []),
        "order": details.orders.get(row["id"]),
        # The run's, as My activities answers it (activities._turn).
        "rotation_deg": turn_kept(row["route_rotation_deg"]),
        "ski_descents": row.get("ski_descents"),
        "flight_split": row.get("flight_split"),
        "flight_numbers": row.get("flight_numbers"),
        "plan": row.get("plan"),
        "routine": row.get("routine"),
        "recipe": row.get("recipe"),
        "prevention": row.get("prevention"),
        "sleep": seen_sleep(row.get("sleep")),
        "linkable": bool(row.get("linkable")),
        "post_links_on": bool(row.get("post_links_on")),
        "track_photo": bool(row.get("track_photo")),
    }


def _cursor(row: DictRow) -> str:
    started_at: datetime = row["started_at"]
    return f"{(started_at - EPOCH) // MICROSECOND}-{row['id'].hex}"


def _after_cursor(cursor: str) -> tuple[datetime, UUID]:
    micros, drawing_id = cursor.split("-")
    return EPOCH + int(micros) * MICROSECOND, UUID(drawing_id)


def _mine(conn: Connection, rows: Sequence[DictRow]) -> list[MyDrawingBody]:
    # The runs of one account, which sees all of its items (TASK-394).
    owner = rows[0]["user_id"] if rows else None
    details = _details(
        conn, [row["id"] for row in rows if row["id"] is not None], owner
    )
    return [
        MyDrawingBody(
            key=row["key"],
            id=row["id"],
            title=row["title"],
            public=row["visibility"] == "everyone",
            published_at=row["published_at"],
            # A run never given a drawing is its owner's only.
            visibility=row["visibility"] or "only_me",
            description=row["description"],
            activity=row["activity"],
            source=row["source"],
            tags=details.tags.get(row["id"], []),
            photos=details.photos.get(row["id"], []),
            order=details.orders.get(row["id"]),
        )
        for row in rows
    ]


def _mine_of_run(conn: Connection, run_id: int) -> MyDrawingBody:
    row = conn.execute(
        f"SELECT {MINE_COLUMNS} FROM runs r LEFT JOIN drawings d ON d.run_id = r.id"
        " WHERE r.id = %s",
        (run_id,),
    ).fetchone()
    assert row is not None
    (mine,) = _mine(conn, [row])
    return mine


def _tagged(conn: Connection, user_id: int, wanted: Sequence[UUID]) -> list[int]:
    """The users.id of the members tagged, in order; 422 for one twice,
    one who is not a member, or the owner itself.

    A member kept apart from the owner (a block made by either, TASK-567
    part A) is left out without a word: the phone's queue sends the whole
    list again, and a 422 would keep a post saved after a block there for
    good; nor does it tell who blocked whom (ADR-0228)."""
    if len(set(wanted)) < len(wanted):
        raise AccountError(422, "invalid_request", TAG_TWICE)
    rows = conn.execute(
        f"SELECT u.id, u.public_id, {apart_sql('%s', 'u.id')} AS apart"
        " FROM users u WHERE u.public_id = ANY(%s)",
        (user_id, list(wanted)),
    ).fetchall()
    found: dict[UUID, int] = {row["public_id"]: row["id"] for row in rows}
    apart = {row["public_id"] for row in rows if row["apart"]}
    if len(found) < len(wanted):
        raise AccountError(422, "invalid_request", TAG_UNKNOWN)
    if user_id in found.values():
        raise AccountError(422, "invalid_request", TAG_YOURSELF)
    return [found[public_id] for public_id in wanted if public_id not in apart]


def shared_drawing(conn: Connection, user_id: int, key: str) -> UUID | None:
    """The id of the drawing of the run with this key, when others can see
    it; None: no such run. 409 while only its owner sees it, or it has no
    drawing: its photos stay on the phone (the user's choice, ADR-0170).
    The run is locked until `conn` commits, so the drawing cannot become
    its owner's only meanwhile (drawing_photos.py)."""
    run = conn.execute(RUN_TO_DRAW, (user_id, key)).fetchone()
    if run is None:
        return None
    drawing = conn.execute(
        "SELECT id FROM drawings WHERE run_id = %s AND visibility <> 'only_me'",
        (run["id"],),
    ).fetchone()
    if drawing is None:
        raise AccountError(409, "http_error", PHOTOS_ON_THE_PHONE)
    drawing_id: UUID = drawing["id"]
    return drawing_id


def run_of(conn: Connection, user_id: int, key: str) -> int | None:
    """The id of the account's run with this key; None: no such run."""
    row = conn.execute(
        "SELECT id FROM runs WHERE user_id = %s AND key = %s", (user_id, key)
    ).fetchone()
    return None if row is None else int(row["id"])


@dataclass
class Drawings:
    """The drawings in the database."""

    database: Database
    now: Callable[[], datetime]

    def mine(self, user_id: int, key: str) -> MyDrawingBody | None:
        """What the owner chose for its run; None: it has no such run."""
        with self.database.connect() as conn:
            run_id = run_of(conn, user_id, key)
            return None if run_id is None else _mine_of_run(conn, run_id)

    def all_mine(self, user_id: int, reads: Reads = EVERYTHING) -> MyDrawingsBody:
        """The drawings of the account's runs, of the activities `reads`
        shows."""
        # A run under sail on a route only for an app that reads it (TASK-533).
        shown = reads.routes_sql(
            "r.activity", "r.route IS NOT NULL", "r.track IS NOT NULL"
        )
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT {MINE_COLUMNS} FROM drawings d"
                " JOIN runs r ON r.id = d.run_id WHERE r.user_id = %s"
                f" AND {shown}"
                " ORDER BY r.started_at DESC, r.id DESC",
                (user_id,),
            ).fetchall()
            return MyDrawingsBody(drawings=_mine(conn, rows))

    def sport_of(self, user_id: int, key: str) -> str | None:
        """What the run is now, before its drawing changes it; None: no run."""
        with self.database.connect() as conn:
            run = conn.execute(
                "SELECT activity FROM runs WHERE user_id = %s AND key = %s",
                (user_id, key),
            ).fetchone()
        return None if run is None else run["activity"]

    def keep(
        self, user_id: int, key: str, body: DrawingRequestBody
    ) -> MyDrawingBody | None:
        """The run's drawing as `body` wants it; None: no such run. 422 for a
        field refused, or a run too short to publish."""
        title = checked_title(body.title)
        visibility = body.chosen()
        description = checked_description(body.description)
        # An app before TASK-208 sends no description: it stays.
        set_description = (
            ", description = EXCLUDED.description"
            if "description" in body.model_fields_set
            else ""
        )
        now = self.now()
        try:
            with self.database.connect() as conn:
                run = conn.execute(RUN_TO_DRAW, (user_id, key)).fetchone()
                if run is None:
                    return None
                tagged = (
                    None if body.tags is None else _tagged(conn, user_id, body.tags)
                )
                # Again on every change, from the run as it is kept: the
                # same run, the same line.
                shown = shown_track(_line(run["track"]))
                # A workout at the gym has no track (TASK-385, ADR-0327):
                # published without a line, to the apps that read it.
                trackless = run["track"] is None
                if visibility != "only_me" and not shown and not trackless:
                    raise AccountError(422, "invalid_request", TOO_SHORT)
                # A swim in a pool (TASK-400) stays `swimming`, a match
                # indoors (TASK-552 part B6a) its own sport; no other run
                # without a track becomes an activity with one: an app that
                # reads only `trackless` could not show it.
                indoor = trackless and run["activity"] in (
                    *INDOOR_ACTIVITIES,
                    *INDOOR_RUN_ACTIVITIES,
                )
                if body.activity is not None and (
                    body.activity != "swimming"
                    if run["pool"]
                    else (
                        body.activity != run["activity"]
                        if indoor
                        else (body.activity in TRACKLESS_ACTIVITIES) != trackless
                    )
                ):
                    raise AccountError(422, "invalid_request", NOT_TRACKLESS)
                before = conn.execute(
                    "SELECT published_at FROM drawings"
                    " WHERE run_id = %s AND visibility <> 'only_me'",
                    (run["id"],),
                ).fetchone()
                # A title changed on a published drawing, or who among the
                # others sees it, does not publish it again.
                published_at = None
                if visibility != "only_me":
                    published_at = now if before is None else before["published_at"]
                drawing = conn.execute(
                    "INSERT INTO drawings (run_id, user_id, title, visibility,"
                    " description, track, trackless, published_at, updated_at)"
                    " VALUES (%s, %s, %s, %s, %s, ST_GeomFromText(%s, 4326), %s, %s,"
                    " %s)"
                    " ON CONFLICT (run_id) DO UPDATE SET title = EXCLUDED.title,"
                    " visibility = EXCLUDED.visibility, track = EXCLUDED.track,"
                    " trackless = EXCLUDED.trackless,"
                    " published_at = EXCLUDED.published_at,"
                    f" updated_at = EXCLUDED.updated_at{set_description}"
                    " RETURNING id",
                    (
                        run["id"],
                        user_id,
                        title,
                        visibility,
                        description,
                        _line_wkt(shown) if shown else None,
                        trackless,
                        published_at,
                        now,
                    ),
                ).fetchone()
                assert drawing is not None
                if visibility == "only_me":
                    # Seen by its owner only, its photos are the phone's,
                    # and their order.
                    conn.execute(
                        "DELETE FROM drawing_photos WHERE drawing_id = %s",
                        (drawing["id"],),
                    )
                    conn.execute(
                        "UPDATE drawings SET item_order = NULL WHERE id = %s",
                        (drawing["id"],),
                    )
                if body.activity is not None:
                    conn.execute(
                        "UPDATE runs SET activity = %s WHERE id = %s",
                        (body.activity, run["id"]),
                    )
                    # A run that becomes or stops being a flight (TASK-544).
                    refresh_takeoff(conn, run["id"])
                if tagged is not None:
                    conn.execute(
                        "DELETE FROM drawing_tags WHERE drawing_id = %s",
                        (drawing["id"],),
                    )
                if tagged:
                    conn.cursor().executemany(
                        "INSERT INTO drawing_tags (drawing_id, user_id, position)"
                        " VALUES (%s, %s, %s)",
                        [
                            (drawing["id"], tagged_id, position)
                            for position, tagged_id in enumerate(tagged, start=1)
                        ],
                    )
                return _mine_of_run(conn, run["id"])
        except pg_errors.ForeignKeyViolation:
            # A member tagged deleted its account while this was written.
            raise AccountError(422, "invalid_request", TAG_UNKNOWN) from None

    def of_profile(
        self,
        viewer_id: int,
        public_id: str,
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
        reads: Reads = EVERYTHING,
    ) -> DrawingsBody | None:
        """A page of the drawings of a profile that `viewer_id` sees, of the
        activities `reads` shows, the latest run first; `total` counts them
        all. None: no such profile, or one a block keeps apart from
        `viewer_id` (TASK-121), as its profile."""
        try:
            wanted = UUID(public_id)
        except ValueError:
            return None
        with self.database.connect() as conn:
            user = conn.execute(
                "SELECT u.id FROM users u WHERE u.public_id = %s"
                f" AND NOT {apart_sql('%s', 'u.id')}",
                (wanted, viewer_id),
            ).fetchone()
            if user is None:
                return None
            where = f"d.user_id = %s AND {shown_sql('%s')} AND {reads.drawings_sql()}"
            values: list[Any] = [user["id"], viewer_id]
            if cursor is not None:
                where += f" AND ({DRAWN_AT_SQL}, d.id) < (%s, %s)"
                values += _after_cursor(cursor)
            rows = conn.execute(
                f"SELECT {LISTED_COLUMNS} FROM {WITH_RUN_SQL} WHERE {where}"
                f" ORDER BY {DRAWN_AT_SQL} DESC, d.id DESC LIMIT %s",
                (*values, limit + 1),
            ).fetchall()
            count = conn.execute(
                f"SELECT {published_count_sql('%s', '%s')} AS n",
                (user["id"], viewer_id),
            ).fetchone()
            page, more = rows[:limit], len(rows) > limit
            details = _details(conn, [row["id"] for row in page], viewer_id)
        assert count is not None
        return DrawingsBody(
            drawings=[
                DrawingBody(
                    **_seen(row, details), track_preview=preview(_line(row["track"]))
                )
                for row in page
            ],
            next=_cursor(page[-1]) if more else None,
            total=count["n"],
        )

    def seen(
        self, viewer_id: int, drawing_id: str, reads: Reads = EVERYTHING
    ) -> DrawingDetailBody | None:
        """The drawing as `viewer_id` may see it (drawing_seen_sql), of an
        activity `reads` shows; None otherwise, as for an id that is not
        there."""
        try:
            wanted = UUID(drawing_id)
        except ValueError:
            return None
        with self.database.connect() as conn:
            row = conn.execute(
                f"SELECT {SEEN_COLUMNS}, u.public_id, u.username,"
                f" r.id AS run_id, d.user_id AS author_id FROM {WITH_RUN_SQL}"
                " JOIN users u ON u.id = d.user_id"
                f" WHERE d.id = %s AND {drawing_seen_sql('%s')}"
                f" AND {reads.drawings_sql()}",
                (wanted, viewer_id),
            ).fetchone()
            if row is None:
                return None
            details = _details(conn, [row["id"]], viewer_id)
            # A post of photos only has no run, and no statistics.
            stats = (
                None
                if row["run_id"] is None
                else seen_stats(
                    conn, row["run_id"], author=row["author_id"] == viewer_id
                )
            )
            # Six decimals a coordinate (answer_lines): as many points.
            track = short_line(_line(row["track"]))
            # A race's parts in the air on the line shown (TASK-305 R6e).
            flight = (
                flight_of(conn, row["run_id"], len(track))
                if row["run_id"] is not None
                and row["activity"] == "paragliding"
                and track
                else None
            )
        return DrawingDetailBody(
            **_seen(row, details),
            author=AuthorBody(public_id=row["public_id"], username=row["username"]),
            public=row["visibility"] == "everyone",
            track=track,
            stats=stats,
            flight=flight,
        )

    def untag(self, viewer_id: int, drawing_id: str) -> bool:
        """«Remove my tag» (TASK-567 part F1): `viewer_id` no longer among
        the people tagged in the drawing, the others kept in their order.
        True also when it was not tagged; False when the drawing is not
        one `viewer_id` may see (drawing_seen_sql), as for an id that is
        not there. Nobody is told; the author may tag it again."""
        try:
            wanted = UUID(drawing_id)
        except ValueError:
            return False
        with self.database.connect() as conn:
            seen = conn.execute(
                "SELECT 1 FROM drawings d"
                f" WHERE d.id = %s AND {drawing_seen_sql('%s')}",
                (wanted, viewer_id),
            ).fetchone()
            if seen is None:
                return False
            rows = conn.execute(
                "SELECT user_id FROM drawing_tags WHERE drawing_id = %s"
                " ORDER BY position FOR UPDATE",
                (wanted,),
            ).fetchall()
            others = [int(row["user_id"]) for row in rows]
            if viewer_id not in others:
                return True
            others.remove(viewer_id)
            # Written again, not shifted: (drawing_id, position) is unique
            # row by row.
            conn.execute("DELETE FROM drawing_tags WHERE drawing_id = %s", (wanted,))
            if others:
                conn.cursor().executemany(
                    "INSERT INTO drawing_tags (drawing_id, user_id, position)"
                    " VALUES (%s, %s, %s)",
                    [
                        (wanted, user_id, position)
                        for position, user_id in enumerate(others, start=1)
                    ],
                )
        return True


def drawings_of(accounts: Annotated[Accounts, Depends(accounts_of)]) -> Drawings:
    """In the database of the accounts, on the same clock."""
    return Drawings(accounts.database, accounts.now)


def drawing_routes() -> APIRouter:
    router = APIRouter(tags=["drawings"], responses=ACCOUNT_ERRORS)

    @router.get("/me/drawings")
    def my_drawings(
        drawings: Annotated[Drawings, Depends(drawings_of)],
        user: Annotated[UserBody, Depends(current_user)],
        reads: Shown,
    ) -> MyDrawingsBody:
        return drawings.all_mine(user.id, reads)

    @router.get("/me/activities/{key}/drawing", responses={404: {"model": ErrorBody}})
    def my_drawing(
        key: Key,
        drawings: Annotated[Drawings, Depends(drawings_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> MyDrawingBody:
        found = drawings.mine(user.id, key)
        if found is None:
            raise HTTPException(404, UNKNOWN_ACTIVITY)
        return found

    # The whole choice every time: the app may send it again after a phone
    # without network, and the second time changes nothing.
    @router.put("/me/activities/{key}/drawing", responses={404: {"model": ErrorBody}})
    def keep_drawing(
        key: Key,
        body: DrawingRequestBody,
        drawings: Annotated[Drawings, Depends(drawings_of)],
        user: Annotated[UserBody, Depends(current_user)],
        request: Request,
        background: BackgroundTasks,
    ) -> MyDrawingBody:
        before = tagged_before(request, user.id, key)
        sport = None if body.activity is None else drawings.sport_of(user.id, key)
        kept = drawings.keep(user.id, key, body)
        if kept is None:
            raise HTTPException(404, UNKNOWN_ACTIVITY)
        pushed_tags(request, user, kept, before)
        # A fast sport that comes only now, or is corrected: its run is counted
        # again, whole, once this answer has gone (TASK-707, ADR-0511).
        if body.activity is not None:
            background.add_task(
                count_again,
                request,
                drawings.database,
                drawings.now,
                user.id,
                key,
                body.activity,
            )
        # And what its first sport made of it: «Play», its bests.
        if body.activity != sport:
            background.add_task(
                sport_changed, drawings.database, drawings.now, user.id, key
            )
        return kept

    @router.get("/users/{public_id}/drawings", responses={404: {"model": ErrorBody}})
    def profile_drawings(
        public_id: str,
        drawings: Annotated[Drawings, Depends(drawings_of)],
        user: Annotated[UserBody, Depends(current_user)],
        reads: Shown,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
    ) -> DrawingsBody:
        found = drawings.of_profile(user.id, public_id, limit, cursor, reads)
        if found is None:
            raise HTTPException(404, NO_PROFILE)
        return found

    @router.get("/drawings/{drawing_id}", responses={404: {"model": ErrorBody}})
    def drawing(
        drawing_id: str,
        drawings: Annotated[Drawings, Depends(drawings_of)],
        user: Annotated[UserBody, Depends(current_user)],
        reads: Shown,
    ) -> DrawingDetailBody:
        found = drawings.seen(user.id, drawing_id, reads)
        if found is None:
            raise HTTPException(404, NO_DRAWING)
        return found

    # «Remove my tag» (TASK-567 part F1).
    @router.delete(
        "/drawings/{drawing_id}/tags/me",
        status_code=204,
        responses={404: {"model": ErrorBody}},
    )
    def remove_my_tag(
        drawing_id: str,
        drawings: Annotated[Drawings, Depends(drawings_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> Response:
        if not drawings.untag(user.id, drawing_id):
            raise HTTPException(404, NO_DRAWING)
        return Response(status_code=204)

    return router


def install_drawings(app: FastAPI) -> None:
    """The drawings of the accounts; after install_accounts, which sets the
    database and the errors."""
    app.include_router(drawing_routes())


# --- Push notifications (TASK-262, ADR-0226) ---


def pushed_tags(
    request: Request, user: UserBody, kept: MyDrawingBody, before: frozenset[int]
) -> None:
    """After a drawing is kept: each member tagged in it now, and not before,
    is told (push.py), when they may see it."""
    if kept.id is not None:
        notify_tagged(request, user.id, kept.id, before)
