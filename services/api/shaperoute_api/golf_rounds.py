"""A round of golf (TASK-552 part C1, ADR-0436, part 0 choices 8 and 9;
docs/API.md «Golf round»): the scorecard of a run of golf.

As a match (matches.py, court_matches.py) it is kept for a run saved first,
one row a run, in a table of its own (0125) and with its own endpoints: the
matches answer as they did, and an app of before, which never asks for
/me/golf-rounds, is never given a round it cannot read.

PUT /me/golf-rounds/{key}, for a run of golf, keeps:

- 9 or 18 holes, and the holes played, each once: its number, its par, the
  strokes, the putts and, on a par 4 or 5, whether the drive found the
  fairway (null when not marked). A round left half way keeps the holes
  played; a round of nine may be the back nine;
- the course, its name and its id in OpenStreetMap, when it came from
  there; neither otherwise.

Sent again it replaces what was there (201 the first time, then 200).
GET /me/golf-rounds/{key} gives it back to its owner with its score: the
green in regulation of each hole (strokes − putts ≤ par − 2: never
tapped), the strokes, the par of the holes played, over or under it,
putts, fairways, greens, and the holes at birdie or better, par, bogey,
double bogey or worse. A run that is not there, not the owner's, or of
another sport answers 404, for both.

GET /me/golf-rounds?from=YYYY-MM-DD&to=YYYY-MM-DD lists the owner's runs of
golf in the days, the latest first, each with its score when it has a
round; their totals; the best round and the average to par, of the rounds
finished alone, and of those of 18 holes when there is one (a round of
nine is not set against one of eighteen).
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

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
from shaperoute_api.matches import RUN_OF_MATCH
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.schemas import ErrorBody

GOLF = "golf"
HOLE_COUNTS = (9, 18)
MAX_HOLES = 18
MIN_PAR = 3
MAX_PAR = 6
# The strokes one hole takes at most: past them a player picks the ball up.
MAX_STROKES = 20
MAX_COURSE_NAME = 80
OSM_ID_PATTERN = r"^(way|relation)/[0-9]{1,15}$"
# A name on one line: no line break, tab or other control character.
COURSE_NAME_PATTERN = r"^[^\x00-\x1f\x7f-\x9f\u2028\u2029]+$"
MAX_LIST_DAYS = MAX_RANGE_DAYS

UNKNOWN_ROUND = "No round of golf with this key."

HoleCount = Literal[9, 18]
CourseName = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=MAX_COURSE_NAME,
        pattern=COURSE_NAME_PATTERN,
    ),
]
OsmId = Annotated[str, StringConstraints(pattern=OSM_ID_PATTERN)]


class GolfHoleBody(BaseModel):
    """One hole played, as the player marked it."""

    model_config = ConfigDict(extra="forbid")

    number: int = Field(ge=1, le=MAX_HOLES, strict=True)
    par: int = Field(ge=MIN_PAR, le=MAX_PAR, strict=True)
    strokes: int = Field(ge=1, le=MAX_STROKES, strict=True)
    putts: int = Field(ge=0, le=MAX_STROKES, strict=True)
    fairway_hit: bool | None = Field(None, strict=True)
    """Par 4 and 5 only; null when not marked."""

    @model_validator(mode="after")
    def putts_are_strokes(self) -> GolfHoleBody:
        if self.putts > self.strokes:
            raise ValueError("the putts are some of the strokes")
        if self.par == MIN_PAR and self.fairway_hit is not None:
            raise ValueError("a par 3 has no fairway to hit")
        return self


class GolfRoundRequestBody(BaseModel):
    """PUT /me/golf-rounds/{key}: packages/shared-types/fixtures/
    golf-round-request.json."""

    model_config = ConfigDict(extra="forbid")

    holes_count: HoleCount
    course_name: CourseName | None = None
    course_osm: OsmId | None = None
    holes: list[GolfHoleBody] = Field(default_factory=list, max_length=MAX_HOLES)

    @model_validator(mode="after")
    def each_hole_once_within_the_round(self) -> GolfRoundRequestBody:
        numbers = [hole.number for hole in self.holes]
        if len(set(numbers)) != len(numbers):
            raise ValueError("each hole is played once")
        if len(numbers) > self.holes_count:
            raise ValueError("no more holes than the round has")
        return self


class GolfHoleSavedBody(BaseModel):
    number: int
    par: int
    strokes: int
    putts: int
    fairway_hit: bool | None = None
    green_in_regulation: bool
    """Strokes − putts ≤ par − 2: worked out, never tapped."""


class GolfScoreBody(BaseModel):
    """What the holes played add up to."""

    holes_played: int
    finished: bool
    """Every hole of the round played."""
    strokes: int
    par: int
    """Of the holes played."""
    to_par: int
    """Strokes − par: below 0 under par."""
    putts: int
    fairways_hit: int
    fairways: int
    """The par 4 and 5 whose fairway was marked, hit or not."""
    greens_in_regulation: int
    birdies_or_better: int
    pars: int
    bogeys: int
    double_bogeys_or_worse: int


class GolfRoundBody(BaseModel):
    """A round as saved: packages/shared-types src/golf.ts."""

    id: str
    """The key of its run."""
    holes_count: int
    course_name: str | None = None
    course_osm: str | None = None
    holes: list[GolfHoleSavedBody]
    score: GolfScoreBody
    updated_at: datetime


class GolfRoundRowBody(BaseModel):
    """A round of the list: fixtures/golf-round-list.json. The run's numbers
    always; the round's null for a run saved without one."""

    id: str
    started_at: datetime
    distance_m: float = Field(ge=0)
    duration_s: int = Field(ge=0)
    indoor: bool = False
    """A run without a track; only to an app that reads one (reads.py)."""
    holes_count: int | None = None
    course_name: str | None = None
    score: GolfScoreBody | None = None


class GolfTotalsBody(BaseModel):
    rounds: int
    """Every run of golf in the days, with its round or not."""
    holes_played: int
    birdies_or_better: int
    pars: int
    bogeys: int
    distance_m: float


class GolfBestBody(BaseModel):
    """The best round: the fewest strokes over par, the earlier on a tie."""

    id: str
    strokes: int
    to_par: int


class GolfBestsBody(BaseModel):
    holes_count: int | None = None
    """The rounds the best and the average are of: 18 when one of 18 was
    finished, else 9; null without a round finished."""
    best: GolfBestBody | None = None
    average_to_par: float | None = None
    """Rounded to a tenth."""


class GolfRoundListBody(BaseModel):
    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    rounds: list[GolfRoundRowBody]
    totals: GolfTotalsBody
    bests: GolfBestsBody


def in_regulation(hole: Mapping[str, Any]) -> bool:
    """On the green with two putts for par to come."""
    return int(hole["strokes"]) - int(hole["putts"]) <= int(hole["par"]) - 2


def golf_score(holes_count: int, holes: Sequence[Mapping[str, Any]]) -> GolfScoreBody:
    """What `holes`, as kept, add up to."""
    over = [int(hole["strokes"]) - int(hole["par"]) for hole in holes]
    strokes = sum(int(hole["strokes"]) for hole in holes)
    par = sum(int(hole["par"]) for hole in holes)
    marked = [hole["fairway_hit"] for hole in holes if hole["fairway_hit"] is not None]
    return GolfScoreBody(
        holes_played=len(holes),
        finished=len(holes) == holes_count,
        strokes=strokes,
        par=par,
        to_par=strokes - par,
        putts=sum(int(hole["putts"]) for hole in holes),
        fairways_hit=sum(bool(hit) for hit in marked),
        fairways=len(marked),
        greens_in_regulation=sum(in_regulation(hole) for hole in holes),
        birdies_or_better=sum(one <= -1 for one in over),
        pars=sum(one == 0 for one in over),
        bogeys=sum(one == 1 for one in over),
        double_bogeys_or_worse=sum(one >= 2 for one in over),
    )


def golf_totals(rows: Sequence[GolfRoundRowBody]) -> GolfTotalsBody:
    """What the page «Rounds» sums of `rows`."""
    scores = [row.score for row in rows if row.score is not None]
    return GolfTotalsBody(
        rounds=len(rows),
        holes_played=sum(score.holes_played for score in scores),
        birdies_or_better=sum(score.birdies_or_better for score in scores),
        pars=sum(score.pars for score in scores),
        bogeys=sum(score.bogeys for score in scores),
        distance_m=sum(row.distance_m for row in rows),
    )


def golf_bests(rows: Sequence[GolfRoundRowBody]) -> GolfBestsBody:
    """The best round and the average to par of the rounds finished, of 18
    holes when there is one; `rows` are the latest first."""
    finished = [row for row in rows if row.score is not None and row.score.finished]
    if not finished:
        return GolfBestsBody()
    holes = 18 if any(row.holes_count == 18 for row in finished) else 9
    counted = [row for row in finished if row.holes_count == holes]
    best = min(reversed(counted), key=lambda row: row.score.to_par if row.score else 0)
    assert best.score is not None
    average = sum(row.score.to_par for row in counted if row.score) / len(counted)
    return GolfBestsBody(
        holes_count=holes,
        best=GolfBestBody(
            id=best.id, strokes=best.score.strokes, to_par=best.score.to_par
        ),
        average_to_par=round(average, 1),
    )


ROUND_SQL = (
    "SELECT r.key, g.holes_count, g.course_name, g.course_osm, g.holes,"
    " g.updated_at FROM runs r JOIN run_golf_rounds g ON g.run_id = r.id"
    " WHERE r.user_id = %s AND r.key = %s AND r.activity = %s"
)
LIST_SQL = (
    "SELECT r.key, r.started_at, r.distance_m, r.duration_s,"
    " r.track IS NULL AS indoor, g.holes_count, g.course_name, g.holes"
    " FROM runs r LEFT JOIN run_golf_rounds g ON g.run_id = r.id"
    " WHERE r.user_id = %s AND r.activity = %s"
    " AND r.started_at >= %s AND r.started_at < %s"
    " AND (r.track IS NOT NULL OR %s)"
    " ORDER BY r.started_at DESC, r.id DESC"
)


def _holes(body: GolfRoundRequestBody) -> list[dict[str, Any]]:
    return [
        {
            "number": hole.number,
            "par": hole.par,
            "strokes": hole.strokes,
            "putts": hole.putts,
            "fairway_hit": hole.fairway_hit,
        }
        for hole in sorted(body.holes, key=lambda one: one.number)
    ]


def _body(row: DictRow) -> GolfRoundBody:
    holes = row["holes"]
    return GolfRoundBody(
        id=row["key"],
        holes_count=row["holes_count"],
        course_name=row["course_name"],
        course_osm=row["course_osm"],
        holes=[
            GolfHoleSavedBody(**hole, green_in_regulation=in_regulation(hole))
            for hole in holes
        ],
        score=golf_score(row["holes_count"], holes),
        updated_at=row["updated_at"],
    )


def _row(row: Mapping[str, Any]) -> GolfRoundRowBody:
    played = row["holes_count"] is not None
    return GolfRoundRowBody(
        id=row["key"],
        started_at=row["started_at"],
        distance_m=float(row["distance_m"]),
        duration_s=row["duration_s"],
        indoor=row["indoor"],
        holes_count=row["holes_count"],
        course_name=row["course_name"],
        score=golf_score(row["holes_count"], row["holes"]) if played else None,
    )


@dataclass
class GolfRounds:
    """The rounds of golf, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def get(self, user_id: int, key: str) -> GolfRoundBody | None:
        with self.database.connect() as conn:
            row = conn.execute(ROUND_SQL, (user_id, key, GOLF)).fetchone()
            return None if row is None else _body(row)

    def save(
        self, user_id: int, key: str, body: GolfRoundRequestBody
    ) -> tuple[GolfRoundBody, bool]:
        """The round, and whether it is new; one already there is replaced.
        404 for a run that is not there, not of `user_id` or of another
        sport."""
        with self.database.connect() as conn:
            run = conn.execute(RUN_OF_MATCH, (user_id, key, [GOLF])).fetchone()
            if run is None:
                raise AccountError(404, "http_error", UNKNOWN_ROUND)
            created = conn.execute(
                "INSERT INTO run_golf_rounds (run_id, holes_count, course_name,"
                " course_osm, holes, updated_at) VALUES (%s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (run_id) DO UPDATE SET"
                " holes_count = EXCLUDED.holes_count,"
                " course_name = EXCLUDED.course_name,"
                " course_osm = EXCLUDED.course_osm, holes = EXCLUDED.holes,"
                " updated_at = EXCLUDED.updated_at"
                " RETURNING (xmax = 0) AS created",
                (
                    run["id"],
                    body.holes_count,
                    body.course_name,
                    body.course_osm,
                    Jsonb(_holes(body)),
                    self.now(),
                ),
            ).fetchone()
            assert created is not None
            row = conn.execute(ROUND_SQL, (user_id, key, GOLF)).fetchone()
            assert row is not None
            return _body(row), bool(created["created"])

    def season(
        self,
        user_id: int,
        from_day: date,
        to_day: date,
        reads: Reads = EVERYTHING,
    ) -> GolfRoundListBody:
        """The runs of golf in the days; those without a track only for an
        app that reads them. 422 for days that make no season."""
        since, until = day_bounds(from_day, to_day, MAX_LIST_DAYS)
        with self.database.connect() as conn:
            found = conn.execute(
                LIST_SQL,
                (user_id, GOLF, since, until, reads.shows(GOLF, tracked=False)),
            ).fetchall()
        rows = [_row(row) for row in found]
        return GolfRoundListBody(
            from_day=from_day,
            to_day=to_day,
            rounds=rows,
            totals=golf_totals(rows),
            bests=golf_bests(rows),
        )


# --- The endpoints ---


def golf_rounds_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> GolfRounds:
    """In the database of the accounts, on the same clock."""
    return GolfRounds(accounts.database, accounts.now)


Kept = Annotated[GolfRounds, Depends(golf_rounds_of)]
Me = Annotated[UserBody, Depends(current_user)]


def golf_round_routes() -> APIRouter:
    from shaperoute_api.golf_courses import golf_course_routes

    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)
    router.include_router(golf_course_routes())  # GET /golf-courses (C2)

    @router.get("/me/golf-rounds/{key}", responses={404: {"model": ErrorBody}})
    def get_golf_round(key: Key, rounds: Kept, user: Me) -> GolfRoundBody:
        found = rounds.get(user.id, key)
        if found is None:
            raise AccountError(404, "http_error", UNKNOWN_ROUND)
        return found

    @router.get(
        "/me/golf-rounds",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def list_golf_rounds(
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        rounds: Kept,
        user: Me,
        reads: Shown,
    ) -> GolfRoundListBody:
        return rounds.season(user.id, from_day, to_day, reads)

    # The first time 201, then 200 with what was sent in place of what was.
    @router.put(
        "/me/golf-rounds/{key}",
        responses={201: {"model": GolfRoundBody}, 404: {"model": ErrorBody}},
    )
    def save_golf_round(
        key: Key,
        body: GolfRoundRequestBody,
        response: Response,
        rounds: Kept,
        user: Me,
    ) -> GolfRoundBody:
        saved, created = rounds.save(user.id, key, body)
        if created:
            response.status_code = 201
        return saved

    return router
