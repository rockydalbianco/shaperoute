"""A match of basketball, tennis or padel (TASK-552 parts D1 and H1,
ADR-0436, docs/API.md «Court match»): what it has besides its run.

As a match of football (matches.py) it is kept for a run saved first, in
the same table, one row a run; but it has its own endpoints and its own
bodies, so that football and five-a-side answer as they did and an app of
before, which knows those two alone, is never given what it cannot read.

PUT /me/court-matches/{key}, for a run of one of the three sports, keeps:

- the two teams (or players, or pairs) as written, and the final score:
  the points for basketball, the sets won for tennis and padel;
- the periods in seconds since the run began: the quarters of basketball
  and its overtimes, the sets of tennis and padel;
- the taps, each in its period or added at the end: for basketball two
  points, three points, a free throw, a rebound, an assist, a foul; for
  tennis and padel an ace, a double fault, a winner, an error;
- basketball: the position; tennis: «singles» or «doubles»; padel, always
  doubles: the side, left or right;
- tennis and padel: the games of each set.

Sent again it replaces what was there (201 the first time, then 200).
GET /me/court-matches/{key} gives it back to its owner; a run that is not
there, not the owner's, or of another sport answers 404, for both.

GET /me/court-matches?sport=&from=YYYY-MM-DD&to=YYYY-MM-DD lists the
owner's runs of the sport in the days, the latest first, as GET /me/matches
does: each with its match when it has one and its taps counted, their
totals, and the records.

The court and where the player was on it (part J1, from the measures of
part J): a match of basketball or tennis played outdoors may keep its
court, the four corners of a rectangle from OpenStreetMap (GET /courts,
courts.py) or from two taps, and its heat map: the seconds in a few large
zones of half the court, the two ends brought onto one (COURT_HEAT_ZONES;
a court is as small as the error of the GPS, so no finer). Padel keeps no
heat map: its court is too narrow for the GPS to tell the net from the
back. A request that says neither `court` nor `heat` leaves the ones kept
as they are (an app of before sends neither); `null` takes them away. Both
are given back only to an app that says READS_COURT_HEAT in X-MuW-Reads:
an app of before never meets them.
"""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Depends, Query, Request, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SerializerFunctionWrapHandler,
    model_serializer,
    model_validator,
)
from route_engine.geo import latlon_to_local

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import Key
from shaperoute_api.courts import COURT_SIDE_MAX_M, COURT_SIDE_MIN_M
from shaperoute_api.day_range import MAX_RANGE_DAYS, day_bounds
from shaperoute_api.db import Database
from shaperoute_api.matches import (
    HALVES_AFTER,
    MAX_EVENTS,
    PITCH_ANGLE_SLACK_DEG,
    RUN_OF_MATCH,
    TRACK_SLACK_S,
    WRONG_POSITION,
    Latitude,
    Longitude,
    MatchRecordBody,
    Name,
    PitchSource,
)
from shaperoute_api.reads import EVERYTHING, READS_HEADER, Reads, Shown
from shaperoute_api.schemas import ErrorBody

CourtSport = Literal["basketball", "tennis", "padel"]
CourtFormat = Literal["singles", "doubles"]
"""Tennis only. Padel is always doubles and has none."""
CourtPosition = Literal[
    "point_guard",
    "shooting_guard",
    "small_forward",
    "power_forward",
    "center",
    "left_side",
    "right_side",
]
CourtEventKind = Literal[
    "two",
    "three",
    "free_throw",
    "rebound",
    "assist",
    "foul",
    "ace",
    "double_fault",
    "winner",
    "error",
]

COURT_SPORTS: tuple[str, ...] = get_args(CourtSport)
# The points of a long match with its overtimes; for tennis and padel the
# score is the sets won. The same as the table's check (0124).
MAX_COURT_SCORE = 250
# A set without a tie-break can go on: 70–68 was played.
MAX_GAMES = 99
# A set closes at 6 games with two ahead, or at 7-6 after the tie-break.
SET_GAMES = 6
TIE_BREAK_GAMES = 7
# The fouls that send a player off, where the rule gives the most.
MAX_FOULS = 6
# What a basket is worth.
POINTS = {"two": 2, "three": 3, "free_throw": 1}


@dataclass(frozen=True)
class CourtRules:
    """What one sport lets a match have."""

    formats: tuple[str, ...]
    positions: tuple[str, ...]
    kinds: tuple[str, ...]
    max_periods: int
    max_period_s: int
    max_sets: int


# Part 0, choices 1 bis, 4 and 6. Basketball: four quarters and at most two
# overtimes, each within an hour whistle to whistle. Tennis: five sets at
# most, padel three, each within three hours.
RULES: dict[str, CourtRules] = {
    "basketball": CourtRules(
        formats=(),
        positions=(
            "point_guard",
            "shooting_guard",
            "small_forward",
            "power_forward",
            "center",
        ),
        kinds=("two", "three", "free_throw", "rebound", "assist", "foul"),
        max_periods=6,
        max_period_s=3_600,
        max_sets=0,
    ),
    "tennis": CourtRules(
        formats=("singles", "doubles"),
        positions=(),
        kinds=("ace", "double_fault", "winner", "error"),
        max_periods=5,
        max_period_s=10_800,
        max_sets=5,
    ),
    "padel": CourtRules(
        formats=(),
        positions=("left_side", "right_side"),
        kinds=("ace", "double_fault", "winner", "error"),
        max_periods=3,
        max_period_s=10_800,
        max_sets=3,
    ),
}
MAX_PERIODS = max(rules.max_periods for rules in RULES.values())
MAX_PERIOD_S = max(rules.max_period_s for rules in RULES.values())
MAX_SETS = max(rules.max_sets for rules in RULES.values())

MAX_LIST_DAYS = MAX_RANGE_DAYS

# The zones of the heat map on half the court, the two ends brought onto
# one (part J): tennis three from the baseline to the net by two sides,
# basketball three from the basket to the half-way line. Padel none.
COURT_HEAT_ZONES: dict[str, int] = {"basketball": 3, "tennis": 6}
# A zone holds no more than the longest match there is (five sets of three
# hours); and no more than the match's own periods, checked with the run.
COURT_HEAT_ZONE_MAX_S = 54_000
# The app says this in X-MuW-Reads when it reads a court and a heat map.
READS_COURT_HEAT = "court_heat"

UNKNOWN_COURT_MATCH = "No basketball, tennis or padel match with this key."
WRONG_FORMAT = "Only tennis has a format, singles or doubles."
WRONG_KIND = "This tap is not one of this sport."
TOO_MANY_PERIODS = "More periods than a match of this sport has."
PERIOD_TOO_LONG = "A period longer than one of this sport."
WRONG_SETS = "Only tennis and padel have sets, five and three at most."
MORE_THAN_SCORED = "More points of one player than the team scored."
TOO_MANY_FOULS = f"At most {MAX_FOULS} fouls in a match."
NO_HEAT_MAP = "Only basketball and tennis have a heat map, on half the court."
WRONG_ZONES = "Not the number of zones of this sport's heat map."
HEAT_LONGER = "More time in the zones than in the match."
NO_COURT_INDOORS = "A match indoors has no court and no heat map."

HeatZone = Annotated[int, Field(ge=0, le=COURT_HEAT_ZONE_MAX_S, strict=True)]


class CourtPitchBody(BaseModel):
    """The court of a match (part J1): four (lat, lon) around a rectangle,
    and where they come from."""

    model_config = ConfigDict(extra="forbid")

    corners: list[tuple[Latitude, Longitude]] = Field(min_length=4, max_length=4)
    source: PitchSource

    @model_validator(mode="after")
    def a_court(self) -> CourtPitchBody:
        origin = self.corners[0]
        xy = [latlon_to_local(origin, corner) for corner in self.corners]
        # The four sides first: a corner given twice is a side of 0 m,
        # refused here before an angle is divided by it.
        for i in range(4):
            side = math.dist(xy[i], xy[(i + 1) % 4])
            if not COURT_SIDE_MIN_M <= side <= COURT_SIDE_MAX_M:
                raise ValueError(
                    f"a court's sides are {COURT_SIDE_MIN_M:g}"
                    f" to {COURT_SIDE_MAX_M:g} m"
                )
        for i in range(4):
            before, here, after = xy[i - 1], xy[i], xy[(i + 1) % 4]
            a = (before[0] - here[0], before[1] - here[1])
            b = (after[0] - here[0], after[1] - here[1])
            lengths = math.hypot(*a) * math.hypot(*b)
            if lengths == 0:
                raise ValueError("a court's corners are four points")
            cos = (a[0] * b[0] + a[1] * b[1]) / lengths
            angle = math.degrees(math.acos(max(-1.0, min(1.0, cos))))
            if abs(angle - 90) > PITCH_ANGLE_SLACK_DEG:
                raise ValueError("a court's corners are right angles")
        return self


class PeriodBody(BaseModel):
    """A quarter or a set, from its beginning to its end, in seconds since
    the run began: the breaks are in none."""

    model_config = ConfigDict(extra="forbid")

    from_s: float = Field(ge=0, allow_inf_nan=False)
    to_s: float = Field(ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def in_order(self) -> PeriodBody:
        if not 0 < self.to_s - self.from_s <= MAX_PERIOD_S:
            raise ValueError("a period ends after it begins, within three hours")
        return self


class CourtEventBody(BaseModel):
    """One tap: its kind, and when, in seconds since its period began; a
    tap added at the end, on the summary's + / −, has neither."""

    model_config = ConfigDict(extra="forbid")

    kind: CourtEventKind
    period: int | None = Field(None, ge=1, le=MAX_PERIODS, strict=True)
    second: float | None = Field(None, ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def both_or_neither(self) -> CourtEventBody:
        if (self.period is None) != (self.second is None):
            raise ValueError("an event has both its period and its second, or neither")
        return self


class SetBody(BaseModel):
    """The games of one set, ours and theirs; one left unfinished may be
    level."""

    model_config = ConfigDict(extra="forbid")

    us: int = Field(ge=0, le=MAX_GAMES, strict=True)
    them: int = Field(ge=0, le=MAX_GAMES, strict=True)


class CourtMatchRequestBody(BaseModel):
    """PUT /me/court-matches/{key}: packages/shared-types/fixtures
    court-match-request-basketball.json and court-match-request-tennis.json."""

    model_config = ConfigDict(extra="forbid")

    format: CourtFormat | None = None
    team: Name | None = None
    opponent: Name | None = None
    position: CourtPosition | None = None
    score_us: int = Field(ge=0, le=MAX_COURT_SCORE)
    score_them: int = Field(ge=0, le=MAX_COURT_SCORE)
    periods: list[PeriodBody] = Field(default_factory=list, max_length=MAX_PERIODS)
    events: list[CourtEventBody] = Field(default_factory=list, max_length=MAX_EVENTS)
    sets: list[SetBody] | None = Field(default=None, max_length=MAX_SETS)
    court: CourtPitchBody | None = None
    heat: list[HeatZone] | None = Field(
        default=None, max_length=max(COURT_HEAT_ZONES.values())
    )

    @model_validator(mode="after")
    def heat_on_its_court(self) -> CourtMatchRequestBody:
        if self.heat is not None and self.court is None:
            raise ValueError("a heat map is drawn on its court")
        return self

    def says_the_court(self) -> bool:
        """Whether the request says its court and heat map, even as null:
        an app of before says neither, and keeps what is there."""
        return bool({"court", "heat"} & self.model_fields_set)

    @model_validator(mode="after")
    def periods_one_after_the_other(self) -> CourtMatchRequestBody:
        for first, then in zip(self.periods, self.periods[1:], strict=False):
            if then.from_s < first.to_s:
                raise ValueError("a period begins after the one before ends")
        return self

    @model_validator(mode="after")
    def events_in_their_period(self) -> CourtMatchRequestBody:
        for event in self.events:
            if event.period is None or event.second is None:
                continue
            if event.period > len(self.periods):
                raise ValueError("an event is in a period the match had")
            period = self.periods[event.period - 1]
            if event.second > period.to_s - period.from_s:
                raise ValueError("an event is inside its period")
        return self

    @model_validator(mode="after")
    def the_score_is_the_sets_won(self) -> CourtMatchRequestBody:
        if self.sets is None:
            return self
        # The finished sets (the user, 2026-12-21), or every set ahead as
        # an app of before counted them.
        if (self.score_us, self.score_them) not in (
            sets_won(self.sets),
            sets_ahead(self.sets),
        ):
            raise ValueError("with its sets, the score is the sets won and lost")
        return self


def is_set_finished(one: SetBody) -> bool:
    """A set closes at 6 games with two ahead (a long one too, 8-6 or
    70-68) or at 7-5 and 7-6, the tie-break: apps/mobile src/match/
    setsWon.ts."""
    most, least = max(one.us, one.them), min(one.us, one.them)
    return (most >= SET_GAMES and most - least >= 2) or (
        most == TIE_BREAK_GAMES and least == TIE_BREAK_GAMES - 1
    )


def sets_won(sets: list[SetBody]) -> tuple[int, int]:
    """The finished sets each side won: a set stopped in the middle counts
    for neither (the user, 2026-12-21)."""
    finished = [one for one in sets if is_set_finished(one)]
    return (
        sum(one.us > one.them for one in finished),
        sum(one.us < one.them for one in finished),
    )


def sets_ahead(sets: list[SetBody]) -> tuple[int, int]:
    """Every set ahead, finished or not: the count of an app of before."""
    return (
        sum(one.us > one.them for one in sets),
        sum(one.us < one.them for one in sets),
    )


class CourtPeriodBody(BaseModel):
    from_s: float
    to_s: float


class CourtEventSavedBody(BaseModel):
    kind: CourtEventKind
    period: int | None = None
    second: float | None = None


class CourtSetBody(BaseModel):
    us: int
    them: int


class CourtPitchSavedBody(BaseModel):
    corners: list[tuple[float, float]]
    source: PitchSource


class CourtMatchBody(BaseModel):
    """A court match as saved: packages/shared-types src/match.ts."""

    id: str
    """The key of its run."""
    activity: CourtSport
    format: CourtFormat | None = None
    team: str | None = None
    opponent: str | None = None
    position: CourtPosition | None = None
    score_us: int
    score_them: int
    periods: list[CourtPeriodBody]
    events: list[CourtEventSavedBody]
    sets: list[CourtSetBody] | None = None
    """Tennis and padel; null without them, and always for basketball."""
    updated_at: datetime
    court: CourtPitchSavedBody | None = Field(
        default=None,
        description=(
            "Part J1: for an app that says 'court_heat' in X-MuW-Reads, the"
            " court, when the match keeps one. Left out otherwise."
        ),
    )
    heat: list[int] | None = Field(
        default=None,
        description=(
            "Part J1: for an app that says 'court_heat' in X-MuW-Reads, the"
            " seconds in each zone of half the court (COURT_HEAT_ZONES), when"
            " the match keeps them. Left out otherwise."
        ),
    )

    @model_serializer(mode="wrap")
    def _without_the_court(self, handler: SerializerFunctionWrapHandler):  # type: ignore[no-untyped-def]
        # No return type, so the answer's schema stays the fields'. Without
        # `court_heat`, or without a court, the answer is the one of before.
        answer: dict[str, Any] = handler(self)
        for name in ("court", "heat"):
            if answer.get(name) is None:
                answer.pop(name, None)
        return answer


class CourtMatchRowBody(BaseModel):
    """A match of the list: fixtures/court-match-list.json. The run's
    numbers always; the match's null, and no tap, for a run saved without
    one."""

    id: str
    started_at: datetime
    distance_m: float = Field(ge=0)
    duration_s: int = Field(ge=0)
    indoor: bool = False
    """A run without a track; only to an app that reads one (reads.py)."""
    format: CourtFormat | None = None
    team: str | None = None
    opponent: str | None = None
    position: CourtPosition | None = None
    score_us: int | None = None
    score_them: int | None = None
    sets: list[CourtSetBody] | None = None
    taps: dict[str, int]
    """The player's own taps, counted: every kind of the sport, 0 without."""
    points: int | None = None
    """Basketball: the player's own points, from the taps. Null otherwise."""


class CourtTotalsBody(BaseModel):
    played: int
    """Every run of the sport in the days, with its match or not."""
    wins: int
    draws: int
    losses: int
    """Of the matches with their score."""
    taps: dict[str, int]
    points: int | None = None
    distance_m: float


class CourtRecordsBody(BaseModel):
    points: MatchRecordBody | None = None
    """Basketball: the most own points in one match; none without one."""
    distance: MatchRecordBody | None = None
    """The most metres in one match; none without a match."""


class CourtMatchListBody(BaseModel):
    activity: CourtSport
    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    matches: list[CourtMatchRowBody]
    totals: CourtTotalsBody
    records: CourtRecordsBody


def own_points(taps: Mapping[str, int]) -> int:
    """What a player's baskets are worth."""
    return sum(worth * taps.get(kind, 0) for kind, worth in POINTS.items())


def sport_checked(activity: str, body: CourtMatchRequestBody) -> None:
    """What only the run's sport can say: 422 otherwise."""
    rules = RULES[activity]

    def refuse(message: str) -> AccountError:
        return AccountError(422, "invalid_request", message)

    if body.format is not None and body.format not in rules.formats:
        raise refuse(WRONG_FORMAT)
    if body.position is not None and body.position not in rules.positions:
        raise refuse(WRONG_POSITION)
    if len(body.periods) > rules.max_periods:
        raise refuse(TOO_MANY_PERIODS)
    if any(one.to_s - one.from_s > rules.max_period_s for one in body.periods):
        raise refuse(PERIOD_TOO_LONG)
    if body.sets is not None and len(body.sets) > rules.max_sets:
        raise refuse(WRONG_SETS)
    taps = Counter(event.kind for event in body.events)
    if any(kind not in rules.kinds for kind in taps):
        raise refuse(WRONG_KIND)
    if activity == "basketball":
        if own_points(taps) > body.score_us:
            raise refuse(MORE_THAN_SCORED)
        if taps["foul"] > MAX_FOULS:
            raise refuse(TOO_MANY_FOULS)
    if body.heat is not None:
        zones = COURT_HEAT_ZONES.get(activity)
        if zones is None:
            raise refuse(NO_HEAT_MAP)
        if len(body.heat) != zones:
            raise refuse(WRONG_ZONES)


def reads_court_heat(request: Request) -> bool:
    """True when the app of the request says READS_COURT_HEAT, whatever
    the case and the spaces."""
    return any(
        value.strip().lower() == READS_COURT_HEAT
        for line in request.headers.getlist(READS_HEADER)
        for value in line.split(",")
    )


def _row(activity: str, row: Mapping[str, Any]) -> CourtMatchRowBody:
    counted = Counter(event["kind"] for event in row["events"] or [])
    taps = {kind: counted[kind] for kind in RULES[activity].kinds}
    return CourtMatchRowBody(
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
        sets=row["sets"],
        taps=taps,
        points=own_points(taps) if activity == "basketball" else None,
    )


def court_totals(activity: str, rows: list[CourtMatchRowBody]) -> CourtTotalsBody:
    """What the page of the sport sums of `rows`."""
    scored = [
        (row.score_us, row.score_them)
        for row in rows
        if row.score_us is not None and row.score_them is not None
    ]
    taps = {kind: sum(row.taps[kind] for row in rows) for kind in RULES[activity].kinds}
    return CourtTotalsBody(
        played=len(rows),
        wins=sum(us > them for us, them in scored),
        draws=sum(us == them for us, them in scored),
        losses=sum(us < them for us, them in scored),
        taps=taps,
        points=own_points(taps) if activity == "basketball" else None,
        distance_m=sum(row.distance_m for row in rows),
    )


def court_records(rows: list[CourtMatchRowBody]) -> CourtRecordsBody:
    """The most own points and the most metres in one match; on a tie, the
    earlier match keeps it (`rows` are the latest first)."""
    best = max(reversed(rows), key=lambda row: row.points or 0, default=None)
    far = max(reversed(rows), key=lambda row: row.distance_m, default=None)
    return CourtRecordsBody(
        points=(
            None
            if best is None or not best.points
            else MatchRecordBody(id=best.id, value=best.points)
        ),
        distance=(
            None if far is None else MatchRecordBody(id=far.id, value=far.distance_m)
        ),
    )


# In the table a period is a «half» and a tap's period its «half», as
# football wrote them first (0102).
COURT_SQL = (
    "SELECT r.key, r.activity, m.format, m.team, m.opponent, m.position,"
    " m.score_us, m.score_them, m.halves, m.events, m.sets, m.pitch, m.heat,"
    " m.updated_at"
    " FROM runs r JOIN run_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.key = %s AND r.activity = ANY(%s)"
)
LIST_SQL = (
    "SELECT r.key, r.started_at, r.distance_m, r.duration_s,"
    " r.track IS NULL AS indoor, m.format, m.team, m.opponent, m.position,"
    " m.score_us, m.score_them, m.sets, m.events"
    " FROM runs r LEFT JOIN run_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.activity = %s"
    " AND r.started_at >= %s AND r.started_at < %s"
    " AND (r.track IS NOT NULL OR %s)"
    " ORDER BY r.started_at DESC, r.id DESC"
)


def _events(body: CourtMatchRequestBody) -> list[dict[str, Any]]:
    return [
        {
            "kind": event.kind,
            "half": event.period,
            "second": None if event.second is None else round(event.second, 3),
        }
        for event in body.events
    ]


def _periods(body: CourtMatchRequestBody) -> list[dict[str, float]]:
    return [
        {"from_s": round(one.from_s, 3), "to_s": round(one.to_s, 3)}
        for one in body.periods
    ]


def _court(body: CourtMatchRequestBody) -> dict[str, Any] | None:
    if body.court is None:
        return None
    return {
        "corners": [[round(lat, 7), round(lon, 7)] for lat, lon in body.court.corners],
        "source": body.court.source,
    }


def _body(row: DictRow, court: bool = False) -> CourtMatchBody:
    """The match of `row`; its court and heat map only with `court`."""
    kept = court and row["pitch"] is not None
    return CourtMatchBody(
        id=row["key"],
        activity=row["activity"],
        format=row["format"],
        team=row["team"],
        opponent=row["opponent"],
        position=row["position"],
        score_us=row["score_us"],
        score_them=row["score_them"],
        periods=[CourtPeriodBody(**one) for one in row["halves"]],
        events=[
            CourtEventSavedBody(
                kind=event["kind"], period=event["half"], second=event["second"]
            )
            for event in row["events"]
        ],
        sets=row["sets"],
        updated_at=row["updated_at"],
        court=CourtPitchSavedBody(**row["pitch"]) if kept else None,
        heat=row["heat"] if kept else None,
    )


@dataclass
class CourtMatches:
    """The court matches, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def get(self, user_id: int, key: str, court: bool = False) -> CourtMatchBody | None:
        """The match; its court and heat map only with `court` (an app that
        reads them)."""
        with self.database.connect() as conn:
            row = conn.execute(COURT_SQL, (user_id, key, list(COURT_SPORTS))).fetchone()
            return None if row is None else _body(row, court)

    def save(
        self,
        user_id: int,
        key: str,
        body: CourtMatchRequestBody,
        court: bool = False,
    ) -> tuple[CourtMatchBody, bool]:
        """The match, and whether it is new; one already there is replaced.
        404 for a run that is not there, not of `user_id` or of another
        sport; 422 for what its sport or its length does not allow."""
        with self.database.connect() as conn:
            run = conn.execute(
                RUN_OF_MATCH, (user_id, key, list(COURT_SPORTS))
            ).fetchone()
            if run is None:
                raise AccountError(404, "http_error", UNKNOWN_COURT_MATCH)
            sport_checked(run["activity"], body)
            last_s = float(run["last_s"] or 0)
            if any(one.to_s > last_s + TRACK_SLACK_S for one in body.periods):
                raise AccountError(422, "invalid_request", HALVES_AFTER)
            if run["indoor"] and (body.court is not None or body.heat is not None):
                raise AccountError(422, "invalid_request", NO_COURT_INDOORS)
            if body.heat is not None:
                played = (
                    sum(one.to_s - one.from_s for one in body.periods)
                    if body.periods
                    else last_s
                )
                if sum(body.heat) > played + TRACK_SLACK_S:
                    raise AccountError(422, "invalid_request", HEAT_LONGER)
            sets = (
                None
                if body.sets is None
                else Jsonb([{"us": one.us, "them": one.them} for one in body.sets])
            )
            created = conn.execute(
                "INSERT INTO run_matches (run_id, format, team, opponent,"
                " position, score_us, score_them, halves, events, sets,"
                " pitch, heat, updated_at)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (run_id) DO UPDATE SET format = EXCLUDED.format,"
                " team = EXCLUDED.team, opponent = EXCLUDED.opponent,"
                " position = EXCLUDED.position, score_us = EXCLUDED.score_us,"
                " score_them = EXCLUDED.score_them, halves = EXCLUDED.halves,"
                " events = EXCLUDED.events, sets = EXCLUDED.sets,"
                # A request that says neither keeps the court kept.
                " pitch = CASE WHEN %s THEN EXCLUDED.pitch"
                " ELSE run_matches.pitch END,"
                " heat = CASE WHEN %s THEN EXCLUDED.heat"
                " ELSE run_matches.heat END,"
                " updated_at = EXCLUDED.updated_at"
                " RETURNING (xmax = 0) AS created",
                (
                    run["id"],
                    body.format,
                    body.team,
                    body.opponent,
                    body.position,
                    body.score_us,
                    body.score_them,
                    Jsonb(_periods(body)),
                    Jsonb(_events(body)),
                    sets,
                    None if body.court is None else Jsonb(_court(body)),
                    body.heat,
                    self.now(),
                    body.says_the_court(),
                    body.says_the_court(),
                ),
            ).fetchone()
            assert created is not None
            row = conn.execute(COURT_SQL, (user_id, key, list(COURT_SPORTS))).fetchone()
            assert row is not None
            return _body(row, court), bool(created["created"])

    def season(
        self,
        user_id: int,
        sport: CourtSport,
        from_day: date,
        to_day: date,
        reads: Reads = EVERYTHING,
    ) -> CourtMatchListBody:
        """The runs of `sport` in the days; those without a track only for
        an app that reads them. 422 for days that make no season."""
        since, until = day_bounds(from_day, to_day, MAX_LIST_DAYS)
        with self.database.connect() as conn:
            found = conn.execute(
                LIST_SQL,
                (user_id, sport, since, until, reads.shows(sport, tracked=False)),
            ).fetchall()
        rows = [_row(sport, row) for row in found]
        return CourtMatchListBody(
            activity=sport,
            from_day=from_day,
            to_day=to_day,
            matches=rows,
            totals=court_totals(sport, rows),
            records=court_records(rows),
        )


# --- The endpoints ---


def court_matches_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> CourtMatches:
    """In the database of the accounts, on the same clock."""
    return CourtMatches(accounts.database, accounts.now)


Kept = Annotated[CourtMatches, Depends(court_matches_of)]
Me = Annotated[UserBody, Depends(current_user)]


def court_match_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/me/court-matches/{key}",
        responses={404: {"model": ErrorBody}},
    )
    def get_court_match(
        key: Key, request: Request, matches: Kept, user: Me
    ) -> CourtMatchBody:
        match = matches.get(user.id, key, reads_court_heat(request))
        if match is None:
            raise AccountError(404, "http_error", UNKNOWN_COURT_MATCH)
        return match

    @router.get(
        "/me/court-matches",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def list_court_matches(
        sport: CourtSport,
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        matches: Kept,
        user: Me,
        reads: Shown,
    ) -> CourtMatchListBody:
        return matches.season(user.id, sport, from_day, to_day, reads)

    # The first time 201, then 200 with what was sent in place of what was.
    @router.put(
        "/me/court-matches/{key}",
        responses={201: {"model": CourtMatchBody}, 404: {"model": ErrorBody}},
    )
    def save_court_match(
        key: Key,
        body: CourtMatchRequestBody,
        request: Request,
        response: Response,
        matches: Kept,
        user: Me,
    ) -> CourtMatchBody:
        match, created = matches.save(user.id, key, body, reads_court_heat(request))
        if created:
            response.status_code = 201
        return match

    return router
