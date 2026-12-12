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

The pitch and its heat map are football's for now: a court is smaller than
the pitches matches.py takes.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Depends, Query, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, model_validator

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
from shaperoute_api.matches import (
    HALVES_AFTER,
    MAX_EVENTS,
    RUN_OF_MATCH,
    TRACK_SLACK_S,
    WRONG_POSITION,
    MatchRecordBody,
    Name,
)
from shaperoute_api.reads import EVERYTHING, Reads, Shown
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

UNKNOWN_COURT_MATCH = "No basketball, tennis or padel match with this key."
WRONG_FORMAT = "Only tennis has a format, singles or doubles."
WRONG_KIND = "This tap is not one of this sport."
TOO_MANY_PERIODS = "More periods than a match of this sport has."
PERIOD_TOO_LONG = "A period longer than one of this sport."
WRONG_SETS = "Only tennis and padel have sets, five and three at most."
MORE_THAN_SCORED = "More points of one player than the team scored."
TOO_MANY_FOULS = f"At most {MAX_FOULS} fouls in a match."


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
        won = sum(one.us > one.them for one in self.sets)
        lost = sum(one.us < one.them for one in self.sets)
        if (self.score_us, self.score_them) != (won, lost):
            raise ValueError("with its sets, the score is the sets won and lost")
        return self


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
    " m.score_us, m.score_them, m.halves, m.events, m.sets, m.updated_at"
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


def _body(row: DictRow) -> CourtMatchBody:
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
    )


@dataclass
class CourtMatches:
    """The court matches, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def get(self, user_id: int, key: str) -> CourtMatchBody | None:
        with self.database.connect() as conn:
            row = conn.execute(COURT_SQL, (user_id, key, list(COURT_SPORTS))).fetchone()
            return None if row is None else _body(row)

    def save(
        self, user_id: int, key: str, body: CourtMatchRequestBody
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
            sets = (
                None
                if body.sets is None
                else Jsonb([{"us": one.us, "them": one.them} for one in body.sets])
            )
            created = conn.execute(
                "INSERT INTO run_matches (run_id, format, team, opponent,"
                " position, score_us, score_them, halves, events, sets,"
                " updated_at)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (run_id) DO UPDATE SET format = EXCLUDED.format,"
                " team = EXCLUDED.team, opponent = EXCLUDED.opponent,"
                " position = EXCLUDED.position, score_us = EXCLUDED.score_us,"
                " score_them = EXCLUDED.score_them, halves = EXCLUDED.halves,"
                " events = EXCLUDED.events, sets = EXCLUDED.sets,"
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
                    self.now(),
                ),
            ).fetchone()
            assert created is not None
            row = conn.execute(COURT_SQL, (user_id, key, list(COURT_SPORTS))).fetchone()
            assert row is not None
            return _body(row), bool(created["created"])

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
    def get_court_match(key: Key, matches: Kept, user: Me) -> CourtMatchBody:
        match = matches.get(user.id, key)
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
        response: Response,
        matches: Kept,
        user: Me,
    ) -> CourtMatchBody:
        match, created = matches.save(user.id, key, body)
        if created:
            response.status_code = 201
        return match

    return router
