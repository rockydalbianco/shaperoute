"""A football or five-a-side match (TASK-552 part B2, ADR-0436, docs/API.md,
«Match»): what a match has besides its run.

The run is saved first, as any run with its track (PUT /me/activities/{key},
activity `football` or `futsal`). PUT /me/matches/{key} then keeps, for that
run, what the phone wrote around it: the format (football only: eleven or
seven a side), the two teams as the player wrote them, the position, the
final score, the two halves in seconds since the run began and the events of
one tap (a goal, an assist, a yellow or red card) in their half, or without
one when added at the end. Sent again it replaces what was there: the
summary at the end, or a correction later (201 the first time, then 200).

GET /me/matches/{key} gives it back to its owner. A run that is not there,
not the owner's, or of another sport answers 404, for both. Deleting the
run, or the account, deletes the match.

GET /me/matches?sport=&from=YYYY-MM-DD&to=YYYY-MM-DD (part B4a) lists the
owner's runs of that sport begun between the two days (both counted, by
UTC, as the outings of sport_outings.py), the latest first, each with its
match when it has one, and what the «Matches» page sums: the matches, the
wins, draws and losses, the goals, the assists, the metres; and the records,
the most goals and the most metres in one match. The app says the season.

A match keeps its pitch (part B5a), the rectangle the app draws the heat
map of the track on: four corners and where they come from, OpenStreetMap
(GET /pitches, pitches.py) or two taps on the corners. With it, the heat
map (part B5d): the seconds in each of its 12 x 8 zones, worked out by the
app at the end of the match from the fixes and their times, within the
halves; the activity page, which gets the track short and without its
times, draws it as the end of the match did.

A match indoors (part B6a) is of a run without a track
(PUT /me/indoor-matches/{key}, indoor_matches.py): its halves are inside the
run's time, and it has no pitch and no heat map, as indoors there is no map.

Basketball, tennis and padel have their own endpoints and bodies, in the
same table (parts D1 and H1, court_matches.py): what is here stays of
football and five-a-side alone.
"""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Depends, FastAPI, Query, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from route_engine.geo import latlon_to_local

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import Key
from shaperoute_api.day_range import MAX_RANGE_DAYS, day_bounds
from shaperoute_api.db import Database
from shaperoute_api.pitches import (
    LOOKS_PER_MINUTE,
    PITCH_SIDE_MAX_M,
    PITCH_SIDE_MIN_M,
    TOO_MANY_LOOKS,
    Pitches,
    PitchesBody,
    pitches_dependency,
    pitches_near,
)
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.schemas import ErrorBody

MatchSport = Literal["football", "futsal"]
MatchFormat = Literal["eleven", "seven"]
"""Football only: «11-a-side» or «7-a-side». Five-a-side has none."""
Position = Literal[
    "goalkeeper",
    "defender",
    "midfielder",
    "forward",
    "winger",
    "pivot",
    "universal",
]
EventKind = Literal["goal", "assist", "yellow", "red"]
PitchSource = Literal["osm", "taps"]

# The positions each sport lets choose before the whistle (part 0, choice 6).
POSITIONS: dict[str, tuple[str, ...]] = {
    "football": ("goalkeeper", "defender", "midfielder", "forward"),
    "futsal": ("goalkeeper", "winger", "pivot", "universal"),
}
MATCH_SPORTS: tuple[str, ...] = get_args(MatchSport)
MAX_NAME = 60
MAX_SCORE = 99
MAX_HALVES = 2
# A half of 45 minutes and all the time added a referee may give.
MAX_HALF_S = 3_600
# A goal a minute for a long match: more is not a match.
MAX_EVENTS = 200
# The last fix of a track may come a little before the whistle that ends it.
TRACK_SLACK_S = 120
# Two yellows make the red; one red ends a player's match.
MAX_CARDS = {"yellow": 2, "red": 1}

# A pitch's corners are right angles, within what two taps on a phone's
# map or OpenStreetMap's outline give.
PITCH_ANGLE_SLACK_DEG = 10.0

# The heat map of a match (part B5d): the seconds in each zone of its
# pitch, row by row from the top as the app draws it, each row along the
# long side. No zone holds more than a long match.
HEAT_COLUMNS = 12
HEAT_ROWS = 8
HEAT_ZONE_MAX_S = 10_800
HEAT_ZONES = HEAT_COLUMNS * HEAT_ROWS

# As the outings (sport_outings.py): a season is a year at most. The checks
# and their words are day_range.py's (TASK-573 part C2).
MAX_LIST_DAYS = MAX_RANGE_DAYS

UNKNOWN_MATCH = "No football or five-a-side match with this key."
NO_FORMAT = "Only football has a format, eleven or seven a side."
WRONG_POSITION = "This position is not one of this sport."
HALVES_AFTER = "The halves are not inside the run."
NO_PITCH_INDOORS = "A match indoors has no pitch: there is no map."

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NAME)
]


# The whole seconds in a zone of the heat map; a JSON number with a
# fraction, or a string, is refused rather than rounded.
HeatZone = Annotated[int, Field(ge=0, le=HEAT_ZONE_MAX_S, strict=True)]


class HalfBody(BaseModel):
    """A half, from its whistle to its whistle, in seconds since the run
    began: the break between two halves is in neither."""

    model_config = ConfigDict(extra="forbid")

    from_s: float = Field(ge=0, allow_inf_nan=False)
    to_s: float = Field(ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def in_order(self) -> HalfBody:
        if not 0 < self.to_s - self.from_s <= MAX_HALF_S:
            raise ValueError("a half ends after it begins, within an hour")
        return self


class MatchEventBody(BaseModel):
    """One tap: its kind, and when, in seconds since its half's whistle; a
    tap added at the end, on the summary's + / −, has neither."""

    model_config = ConfigDict(extra="forbid")

    kind: EventKind
    half: Literal[1, 2] | None = None
    second: float | None = Field(None, ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def both_or_neither(self) -> MatchEventBody:
        if (self.half is None) != (self.second is None):
            raise ValueError("an event has both its half and its second, or neither")
        return self


Latitude = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]


class MatchPitchBody(BaseModel):
    """The pitch of a match (part B5a): four (lat, lon) around a rectangle,
    and where they come from."""

    model_config = ConfigDict(extra="forbid")

    corners: list[tuple[Latitude, Longitude]] = Field(min_length=4, max_length=4)
    source: PitchSource

    @model_validator(mode="after")
    def a_pitch(self) -> MatchPitchBody:
        origin = self.corners[0]
        xy = [latlon_to_local(origin, corner) for corner in self.corners]
        # The four sides first: a corner given twice is a side of 0 m,
        # refused here before an angle is divided by it.
        for i in range(4):
            side = math.dist(xy[i], xy[(i + 1) % 4])
            if not PITCH_SIDE_MIN_M <= side <= PITCH_SIDE_MAX_M:
                raise ValueError(
                    f"a pitch's sides are {PITCH_SIDE_MIN_M:g}"
                    f" to {PITCH_SIDE_MAX_M:g} m"
                )
        for i in range(4):
            before, here, after = xy[i - 1], xy[i], xy[(i + 1) % 4]
            a = (before[0] - here[0], before[1] - here[1])
            b = (after[0] - here[0], after[1] - here[1])
            lengths = math.hypot(*a) * math.hypot(*b)
            if lengths == 0:
                raise ValueError("a pitch's corners are four points")
            cos = (a[0] * b[0] + a[1] * b[1]) / lengths
            angle = math.degrees(math.acos(max(-1.0, min(1.0, cos))))
            if abs(angle - 90) > PITCH_ANGLE_SLACK_DEG:
                raise ValueError("a pitch's corners are right angles")
        return self


class MatchRequestBody(BaseModel):
    """PUT /me/matches/{key}: packages/shared-types/fixtures/match.json."""

    model_config = ConfigDict(extra="forbid")

    format: MatchFormat | None = None
    team: Name | None = None
    opponent: Name | None = None
    position: Position | None = None
    score_us: int = Field(ge=0, le=MAX_SCORE)
    score_them: int = Field(ge=0, le=MAX_SCORE)
    halves: list[HalfBody] = Field(default_factory=list, max_length=MAX_HALVES)
    events: list[MatchEventBody] = Field(default_factory=list, max_length=MAX_EVENTS)
    pitch: MatchPitchBody | None = None
    heat: list[HeatZone] | None = Field(
        default=None, min_length=HEAT_ZONES, max_length=HEAT_ZONES
    )

    @model_validator(mode="after")
    def heat_on_its_pitch(self) -> MatchRequestBody:
        if self.heat is not None and self.pitch is None:
            raise ValueError("a heat map is drawn on its pitch")
        return self

    @model_validator(mode="after")
    def halves_one_after_the_other(self) -> MatchRequestBody:
        for first, then in zip(self.halves, self.halves[1:], strict=False):
            if then.from_s < first.to_s:
                raise ValueError("the second half begins after the first ends")
        return self

    @model_validator(mode="after")
    def events_in_their_half(self) -> MatchRequestBody:
        for event in self.events:
            if event.half is None or event.second is None:
                continue
            if event.half > len(self.halves):
                raise ValueError("an event is in a half the match had")
            half = self.halves[event.half - 1]
            if event.second > half.to_s - half.from_s:
                raise ValueError("an event is inside its half")
        return self

    @model_validator(mode="after")
    def events_the_score_allows(self) -> MatchRequestBody:
        counts = Counter(event.kind for event in self.events)
        # A goal of the team has one scorer and at most one assist: one
        # player cannot have more of either than the team scored.
        if counts["goal"] + counts["assist"] > self.score_us:
            raise ValueError("goals and assists are no more than the team scored")
        for kind, most in MAX_CARDS.items():
            if counts[kind] > most:
                raise ValueError(f"at most {most} {kind} card(s) in a match")
        return self


class MatchHalfBody(BaseModel):
    from_s: float
    to_s: float


class MatchEventSavedBody(BaseModel):
    kind: EventKind
    half: int | None = None
    second: float | None = None


class MatchPitchSavedBody(BaseModel):
    corners: list[tuple[float, float]]
    source: PitchSource


class MatchBody(BaseModel):
    """A match as saved: packages/shared-types src/match.ts."""

    id: str
    """The key of its run."""
    activity: MatchSport
    format: MatchFormat | None = None
    team: str | None = None
    opponent: str | None = None
    position: Position | None = None
    score_us: int
    score_them: int
    halves: list[MatchHalfBody]
    events: list[MatchEventSavedBody]
    pitch: MatchPitchSavedBody | None = None
    heat: list[int] | None = None
    updated_at: datetime


class MatchRowBody(BaseModel):
    """A match of the list: packages/shared-types/fixtures/match-list.json.
    The run's numbers always; the match's null for a run saved without
    one."""

    id: str
    """The key of its run."""
    started_at: datetime
    distance_m: float = Field(ge=0)
    duration_s: int = Field(ge=0)
    indoor: bool = False
    """A match indoors (part B6a): no track, its metres estimated from the
    steps. Only to an app that reads one (reads.py `indoor`)."""
    format: MatchFormat | None = None
    team: str | None = None
    opponent: str | None = None
    position: Position | None = None
    score_us: int | None = None
    score_them: int | None = None
    goals: int = 0
    assists: int = 0


class MatchTotalsBody(BaseModel):
    played: int
    """Every run of the sport in the days, with its match or not."""
    wins: int
    draws: int
    losses: int
    """Of the matches with their score."""
    goals: int
    assists: int
    distance_m: float


class MatchRecordBody(BaseModel):
    """The match of a record, by its run's key, and what it reached."""

    id: str
    value: float


class MatchRecordsBody(BaseModel):
    goals: MatchRecordBody | None = None
    """The most goals in one match; none without a goal."""
    distance: MatchRecordBody | None = None
    """The most metres in one match; none without a match."""


class MatchListBody(BaseModel):
    activity: MatchSport
    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    matches: list[MatchRowBody]
    totals: MatchTotalsBody
    records: MatchRecordsBody


# A match's own goals and assists, counted from its taps.
_COUNT_SQL = (
    "(SELECT count(*) FROM jsonb_array_elements(m.events) e" " WHERE e ->> 'kind' = %s)"
)
LIST_SQL = (
    "SELECT r.key, r.started_at, r.distance_m, r.duration_s,"
    " r.track IS NULL AS indoor, m.format,"
    " m.team, m.opponent, m.position, m.score_us, m.score_them,"
    f" coalesce({_COUNT_SQL}, 0) AS goals,"
    f" coalesce({_COUNT_SQL}, 0) AS assists"
    " FROM runs r LEFT JOIN run_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.activity = %s"
    " AND r.started_at >= %s AND r.started_at < %s"
    " AND (r.track IS NOT NULL OR %s)"
    " ORDER BY r.started_at DESC, r.id DESC"
)


def _row(row: Mapping[str, Any]) -> MatchRowBody:
    return MatchRowBody(
        id=row["key"],
        started_at=row["started_at"],
        distance_m=float(row["distance_m"]),
        duration_s=row["duration_s"],
        indoor=row["indoor"],
        format=row["format"],
        team=row["team"],
        opponent=row["opponent"],
        position=row["position"],
        score_us=row["score_us"],
        score_them=row["score_them"],
        goals=row["goals"],
        assists=row["assists"],
    )


def match_totals(rows: list[MatchRowBody]) -> MatchTotalsBody:
    """What the «Matches» page sums of `rows`."""
    scored = [
        (row.score_us, row.score_them)
        for row in rows
        if row.score_us is not None and row.score_them is not None
    ]
    return MatchTotalsBody(
        played=len(rows),
        wins=sum(us > them for us, them in scored),
        draws=sum(us == them for us, them in scored),
        losses=sum(us < them for us, them in scored),
        goals=sum(row.goals for row in rows),
        assists=sum(row.assists for row in rows),
        distance_m=sum(row.distance_m for row in rows),
    )


def match_records(rows: list[MatchRowBody]) -> MatchRecordsBody:
    """The most goals and the most metres in one match; on a tie, the
    earlier match keeps it (`rows` are the latest first)."""
    goals = max(reversed(rows), key=lambda row: row.goals, default=None)
    far = max(reversed(rows), key=lambda row: row.distance_m, default=None)
    return MatchRecordsBody(
        goals=(
            None
            if goals is None or goals.goals == 0
            else MatchRecordBody(id=goals.id, value=goals.goals)
        ),
        distance=(
            None if far is None else MatchRecordBody(id=far.id, value=far.distance_m)
        ),
    )


def _sport_checked(activity: str, body: MatchRequestBody) -> None:
    """What only the run's sport can say: 422 otherwise."""
    if body.format is not None and activity != "football":
        raise AccountError(422, "invalid_request", NO_FORMAT)
    if body.position is not None and body.position not in POSITIONS[activity]:
        raise AccountError(422, "invalid_request", WRONG_POSITION)


def _events(body: MatchRequestBody) -> list[dict[str, Any]]:
    return [
        {
            "kind": event.kind,
            "half": event.half,
            "second": None if event.second is None else round(event.second, 3),
        }
        for event in body.events
    ]


def _pitch(body: MatchRequestBody) -> dict[str, Any] | None:
    if body.pitch is None:
        return None
    return {
        "corners": [[round(lat, 7), round(lon, 7)] for lat, lon in body.pitch.corners],
        "source": body.pitch.source,
    }


def _halves(body: MatchRequestBody) -> list[dict[str, float]]:
    return [
        {"from_s": round(half.from_s, 3), "to_s": round(half.to_s, 3)}
        for half in body.halves
    ]


MATCH_SQL = (
    "SELECT r.key, r.activity, m.format, m.team, m.opponent, m.position,"
    " m.score_us, m.score_them, m.halves, m.events, m.pitch, m.heat,"
    " m.updated_at"
    " FROM runs r JOIN run_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.key = %s AND r.activity = ANY(%s)"
)
# The run of a match, locked while its match changes; how long it lasts, in
# seconds since it began: its track, or its time for a match indoors, which
# has none (part B6a).
RUN_OF_MATCH = (
    "SELECT id, activity, track IS NULL AS indoor,"
    " CASE WHEN track IS NULL THEN duration_s"
    " ELSE ST_M(ST_EndPoint(track)) END AS last_s FROM runs"
    " WHERE user_id = %s AND key = %s AND activity = ANY(%s) FOR UPDATE"
)


def _body(row: DictRow) -> MatchBody:
    return MatchBody(
        id=row["key"],
        activity=row["activity"],
        format=row["format"],
        team=row["team"],
        opponent=row["opponent"],
        position=row["position"],
        score_us=row["score_us"],
        score_them=row["score_them"],
        halves=[MatchHalfBody(**half) for half in row["halves"]],
        events=[MatchEventSavedBody(**event) for event in row["events"]],
        pitch=None if row["pitch"] is None else MatchPitchSavedBody(**row["pitch"]),
        heat=row["heat"],
        updated_at=row["updated_at"],
    )


@dataclass
class Matches:
    """The matches, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def get(self, user_id: int, key: str) -> MatchBody | None:
        with self.database.connect() as conn:
            row = conn.execute(MATCH_SQL, (user_id, key, list(MATCH_SPORTS))).fetchone()
            return None if row is None else _body(row)

    def save(
        self, user_id: int, key: str, body: MatchRequestBody
    ) -> tuple[MatchBody, bool]:
        """The match, and whether it is new; one already there is replaced.
        404 for a run that is not there, not of `user_id` or of another
        sport; 422 for what its sport or its track does not allow."""
        with self.database.connect() as conn:
            run = conn.execute(
                RUN_OF_MATCH, (user_id, key, list(MATCH_SPORTS))
            ).fetchone()
            if run is None:
                raise AccountError(404, "http_error", UNKNOWN_MATCH)
            _sport_checked(run["activity"], body)
            if run["indoor"] and (body.pitch is not None or body.heat is not None):
                raise AccountError(422, "invalid_request", NO_PITCH_INDOORS)
            last_s = float(run["last_s"] or 0)
            if any(half.to_s > last_s + TRACK_SLACK_S for half in body.halves):
                raise AccountError(422, "invalid_request", HALVES_AFTER)
            values = (
                body.format,
                body.team,
                body.opponent,
                body.position,
                body.score_us,
                body.score_them,
                Jsonb(_halves(body)),
                Jsonb(_events(body)),
                None if body.pitch is None else Jsonb(_pitch(body)),
                body.heat,
                self.now(),
            )
            created = conn.execute(
                "INSERT INTO run_matches (run_id, format, team, opponent,"
                " position, score_us, score_them, halves, events, pitch,"
                " heat, updated_at)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (run_id) DO UPDATE SET format = EXCLUDED.format,"
                " team = EXCLUDED.team, opponent = EXCLUDED.opponent,"
                " position = EXCLUDED.position, score_us = EXCLUDED.score_us,"
                " score_them = EXCLUDED.score_them, halves = EXCLUDED.halves,"
                " events = EXCLUDED.events, pitch = EXCLUDED.pitch,"
                " heat = EXCLUDED.heat, updated_at = EXCLUDED.updated_at"
                " RETURNING (xmax = 0) AS created",
                (run["id"], *values),
            ).fetchone()
            assert created is not None
            row = conn.execute(MATCH_SQL, (user_id, key, list(MATCH_SPORTS))).fetchone()
            assert row is not None
            return _body(row), bool(created["created"])

    def season(
        self,
        user_id: int,
        sport: MatchSport,
        from_day: date,
        to_day: date,
        reads: Reads = EVERYTHING,
    ) -> MatchListBody:
        """The runs of `sport` in the days; the matches indoors only for an
        app that reads them. 422 for days that make no season (day_range.py)."""
        since, until = day_bounds(from_day, to_day, MAX_LIST_DAYS)
        with self.database.connect() as conn:
            found = conn.execute(
                LIST_SQL,
                (
                    "goal",
                    "assist",
                    user_id,
                    sport,
                    since,
                    until,
                    reads.shows(sport, tracked=False),
                ),
            ).fetchall()
        rows = [_row(row) for row in found]
        return MatchListBody(
            activity=sport,
            from_day=from_day,
            to_day=to_day,
            matches=rows,
            totals=match_totals(rows),
            records=match_records(rows),
        )


# --- The endpoints ---


def matches_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> Matches:
    """In the database of the accounts, on the same clock."""
    return Matches(accounts.database, accounts.now)


Kept = Annotated[Matches, Depends(matches_of)]
Me = Annotated[UserBody, Depends(current_user)]
Near = Annotated[Pitches, Depends(pitches_dependency)]


def match_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/me/matches/{key}",
        responses={404: {"model": ErrorBody}},
    )
    def get_match(key: Key, matches: Kept, user: Me) -> MatchBody:
        match = matches.get(user.id, key)
        if match is None:
            raise AccountError(404, "http_error", UNKNOWN_MATCH)
        return match

    # The season of the «Matches» page (part B4a).
    @router.get(
        "/me/matches",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def list_matches(
        sport: MatchSport,
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        matches: Kept,
        user: Me,
        reads: Shown,
    ) -> MatchListBody:
        return matches.season(user.id, sport, from_day, to_day, reads)

    # The football pitches of OpenStreetMap near the end of a match (part
    # B5a, pitches.py): signed in only, LOOKS_PER_MINUTE an account (B8).
    looks = RateLimiter(LOOKS_PER_MINUTE)

    @router.get(
        "/pitches",
        responses={429: {"model": ErrorBody}, 503: {"model": ErrorBody}},
    )
    def near_pitches(
        lat: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
        lon: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
        pitches: Near,
        user: Me,
    ) -> PitchesBody:
        wait = looks.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_LOOKS, math.ceil(wait)
            )
        return pitches_near(pitches, (lat, lon))

    # The first time 201, then 200 with what was sent in place of what was.
    @router.put(
        "/me/matches/{key}",
        responses={201: {"model": MatchBody}, 404: {"model": ErrorBody}},
    )
    def save_match(
        key: Key,
        body: MatchRequestBody,
        response: Response,
        matches: Kept,
        user: Me,
    ) -> MatchBody:
        match, created = matches.save(user.id, key, body)
        if created:
            response.status_code = 201
        return match

    return router


def install_matches(app: FastAPI) -> None:
    """Without a database the endpoints answer 503, as the others of the
    accounts. With them the matches of basketball, tennis and padel
    (court_matches.py), their courts (courts.py) and the rounds of golf
    (golf_rounds.py), and a drawing on a pitch (pitch_shapes.py), which
    build on this module."""
    from shaperoute_api.court_matches import court_match_routes
    from shaperoute_api.courts import court_routes
    from shaperoute_api.golf_rounds import golf_round_routes
    from shaperoute_api.pitch_shapes import pitch_shape_routes

    app.include_router(match_routes())
    app.include_router(court_match_routes())
    app.include_router(court_routes())
    app.include_router(golf_round_routes())
    app.include_router(pitch_shape_routes())
