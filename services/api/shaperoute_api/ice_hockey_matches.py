"""A match of ice hockey (TASK-692 part A, ADR-0505, docs/API.md «Ice
hockey»): its run and what the match has besides, saved together.

It is played on a rink indoors, with the phone on the bench: no track and no
metres, not even estimated (the user's choice «Sì, senza km» of 2026-12-25:
steps do not measure a skater). So, unlike the matches of matches.py and
court_matches.py, there is no run to save first: one PUT has the times, the
heart rate from the watch and the match. The run is a row of `runs`, as a
match indoors; the match a row of a table of its own (0141). The other
matches answer as they did, and an app of before, which never asks for these
paths nor says `ice_hockey` in X-MuW-Reads, is never given one.

PUT /me/ice-hockey-matches/{key} keeps:

- the two teams as written, the position, the final score;
- the three periods and the overtimes: when each was played, its own goals
  and, for who stopped the clock at every whistle, its effective time;
- the penalty shots. Who wins them is given one goal more in the final score;
- the player's own numbers: goals, assists, shots and penalty minutes, or for
  a goalie saves and goals against in their place;
- the penalties of the two teams, 2, 5 or 10 minutes, with the shirt number of
  who was sent off;
- the shifts and the seconds of each line, for who counts them.

Only the times and the final score must be there: the effective clock, the
penalties and the shifts are for who follows them from the bench. No field
takes a name but the teams': a shirt has a number, a line its own.

Sent again, the run stays as it was, but that its heart rate may be hidden,
and the match is replaced (201 the first time, then 200).
GET /me/ice-hockey-matches/{key} gives it back to its owner, GET
/me/ice-hockey-matches?from=&to= the matches of the days with their totals.
Deleting the run, or the account, deletes both.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, FastAPI, Query, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.activities import (
    ACTIVITIES_FULL,
    BAD_CLOCK,
    CLOCK_AHEAD,
    EARLIEST_RUN,
    MAX_ACTIVITIES,
    Key,
)
from shaperoute_api.day_range import MAX_RANGE_DAYS, day_bounds
from shaperoute_api.db import Database
from shaperoute_api.matches import MAX_NAME
from shaperoute_api.pool_swims import MAX_HEART_BPM, MIN_HEART_BPM
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.schemas import ErrorBody

ICE_HOCKEY = "ice_hockey"
# Three periods with their breaks, and the overtimes of a playoff.
MAX_MATCH = timedelta(hours=6)
MAX_SCORE = 99
MAX_COUNT = 200
MAX_PERIODS = 3
MAX_OVERTIMES = 5
# Twenty minutes of effective time, with every stop, on the wall clock.
MAX_PERIOD_S = 5_400
MAX_PENALTIES = 100
MAX_SHIRT = 99
MAX_SHIFTS = 500
# The lines a team prepares (the user's choice 5): four forward lines, three
# pairs of defence, two goalies.
LINES: dict[str, int] = {"forward": 4, "defence": 3, "goalie": 2}
# The last whistle may be tapped a little after the end that was sent.
END_SLACK_S = 120
# A name on one line: no line break, tab or other control character.
ONE_LINE_PATTERN = r"^[^\x00-\x1f\x7f-\x9f\u2028\u2029]+$"

UNKNOWN_MATCH = "No match of ice hockey with this key."
NOT_ICE_HOCKEY = "This key is of a run, not of a match of ice hockey."
PERIODS_AFTER = "The periods are not inside the match."
SHIFTS_AFTER = "A line was on the ice for longer than the match."

Position = Literal["goalie", "defender", "center", "winger"]
PeriodKind = Literal["period", "overtime"]
Side = Literal["us", "them"]
PenaltyMinutes = Literal[2, 5, 10]
LineKind = Literal["forward", "defence", "goalie"]

TeamName = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=MAX_NAME,
        pattern=ONE_LINE_PATTERN,
    ),
]
Goals = Annotated[int, Field(ge=0, le=MAX_SCORE, strict=True)]
Count = Annotated[int, Field(ge=0, le=MAX_COUNT, strict=True)]
Heart = Annotated[int, Field(ge=MIN_HEART_BPM, le=MAX_HEART_BPM, strict=True)]
Seconds = Annotated[float, Field(ge=0, allow_inf_nan=False)]


class ScoreBody(BaseModel):
    """The goals of the two teams."""

    model_config = ConfigDict(extra="forbid")

    us: Goals
    them: Goals


class IcePeriodBody(BaseModel):
    """A period or an overtime, in seconds since the match began: the breaks
    are in none."""

    model_config = ConfigDict(extra="forbid")

    kind: PeriodKind
    from_s: Seconds | None = None
    to_s: Seconds | None = None
    """Both null for a period written down at the end."""
    score: ScoreBody | None = None
    """Its own goals; null when only the final score was kept."""
    effective_s: Seconds | None = None
    """The effective time; null for a match played without that clock."""

    @model_validator(mode="after")
    def its_times(self) -> IcePeriodBody:
        if (self.from_s is None) != (self.to_s is None):
            raise ValueError("a period has both its beginning and its end, or neither")
        length = self.length_s()
        if length is not None and not 0 < length <= MAX_PERIOD_S:
            raise ValueError("a period ends after it begins, within an hour and a half")
        longest = MAX_PERIOD_S if length is None else length
        if self.effective_s is not None and self.effective_s > longest:
            raise ValueError("the effective time is within the period")
        return self

    def length_s(self) -> float | None:
        """On the wall clock; None for one without its times."""
        if self.from_s is None or self.to_s is None:
            return None
        return self.to_s - self.from_s


class SkaterBody(BaseModel):
    """The own numbers of who plays out of goal."""

    model_config = ConfigDict(extra="forbid")

    goals: Goals
    assists: Goals
    shots: Count
    penalty_minutes: Count


class GoalieBody(BaseModel):
    """The own numbers of a goalie, in place of a skater's."""

    model_config = ConfigDict(extra="forbid")

    saves: Count
    goals_against: Goals


class PenaltyBody(BaseModel):
    """A penalty, with the shirt number of who was sent off: never a name."""

    model_config = ConfigDict(extra="forbid")

    side: Side
    minutes: PenaltyMinutes
    shirt: int | None = Field(None, ge=0, le=MAX_SHIRT, strict=True)
    mine: bool = Field(False, strict=True)
    period: int | None = Field(None, ge=1, le=MAX_PERIODS + MAX_OVERTIMES, strict=True)
    """Its place among the periods, from 1."""
    second: Seconds | None = None
    """Since its period began; both null for one added at the end."""
    ended_early: bool = Field(False, strict=True)
    """Closed by a goal of the team with a player more."""

    @model_validator(mode="after")
    def one_penalty(self) -> PenaltyBody:
        if (self.period is None) != (self.second is None):
            raise ValueError("a penalty has its period and its second, or neither")
        if self.mine and self.side != "us":
            raise ValueError("the player's own penalty is of their team")
        if self.ended_early and self.minutes != 2:
            raise ValueError("only a penalty of 2 minutes ends with a goal")
        return self


class LineBody(BaseModel):
    """The shifts of one line: its kind and its number, never who is in it."""

    model_config = ConfigDict(extra="forbid")

    kind: LineKind
    number: int = Field(ge=1, strict=True)
    shifts: int = Field(ge=0, le=MAX_SHIFTS, strict=True)
    seconds: Seconds

    @model_validator(mode="after")
    def one_the_team_has(self) -> LineBody:
        if self.number > LINES[self.kind]:
            raise ValueError("more lines than a team has")
        if self.seconds > 0 and self.shifts == 0:
            raise ValueError("a line on the ice had a shift")
        return self


class IceHockeyMatchRequestBody(BaseModel):
    """PUT /me/ice-hockey-matches/{key}: packages/shared-types/fixtures/
    ice-hockey-match-request.json."""

    model_config = ConfigDict(extra="forbid")

    started_at: AwareDatetime
    """The first face-off: the periods count from here."""
    ended_at: AwareDatetime
    heart_avg_bpm: Heart | None = None
    heart_max_bpm: Heart | None = None
    """The heart rate from the watch, both or neither."""
    heart_shown: bool = True
    """«Show heart rate»: whether others see it."""
    team: TeamName | None = None
    opponent: TeamName | None = None
    position: Position | None = None
    score: ScoreBody
    periods: list[IcePeriodBody] = Field(
        default_factory=list, max_length=MAX_PERIODS + MAX_OVERTIMES
    )
    shootout: ScoreBody | None = None
    skater: SkaterBody | None = None
    goalie: GoalieBody | None = None
    penalties: list[PenaltyBody] = Field(default_factory=list, max_length=MAX_PENALTIES)
    lines: list[LineBody] = Field(default_factory=list, max_length=sum(LINES.values()))

    @model_validator(mode="after")
    def within_the_match(self) -> IceHockeyMatchRequestBody:
        if not timedelta(0) < self.ended_at - self.started_at <= MAX_MATCH:
            raise ValueError("a match ends after it begins, within six hours")
        return self

    @model_validator(mode="after")
    def one_heart_rate(self) -> IceHockeyMatchRequestBody:
        if (self.heart_avg_bpm is None) != (self.heart_max_bpm is None):
            raise ValueError("the average and the maximum heart rate go together")
        if (
            self.heart_avg_bpm is not None
            and self.heart_max_bpm is not None
            and self.heart_avg_bpm > self.heart_max_bpm
        ):
            raise ValueError("the average heart rate is not above the maximum")
        return self

    @model_validator(mode="after")
    def periods_in_order(self) -> IceHockeyMatchRequestBody:
        kinds = [one.kind for one in self.periods]
        periods = kinds.count("period")
        if kinds != ["period"] * periods + ["overtime"] * (len(kinds) - periods):
            raise ValueError("the overtimes come after the periods")
        if periods > MAX_PERIODS or len(kinds) - periods > MAX_OVERTIMES:
            raise ValueError("more periods or overtimes than a match has")
        ended = 0.0
        for one in self.periods:
            if one.from_s is None or one.to_s is None:
                continue
            if one.from_s < ended:
                raise ValueError("a period begins after the one before ends")
            ended = one.to_s
        return self

    @model_validator(mode="after")
    def the_goals_add_up(self) -> IceHockeyMatchRequestBody:
        us, them = self.goals_in_play()
        if us < 0 or them < 0:
            raise ValueError("a won shootout is one goal of the final score")
        if self.shootout is not None:
            if self.shootout.us == self.shootout.them:
                raise ValueError("a shootout has a winner")
            if us != them:
                raise ValueError("a shootout follows a level match")
        scores = [one.score for one in self.periods if one.score is not None]
        ours, theirs = sum(one.us for one in scores), sum(one.them for one in scores)
        if ours > us or theirs > them:
            raise ValueError("no more goals in the periods than in the match")
        if scores and len(scores) == len(self.periods) and (ours, theirs) != (us, them):
            raise ValueError("the goals of the periods make the final score")
        return self

    @model_validator(mode="after")
    def own_numbers(self) -> IceHockeyMatchRequestBody:
        us, them = self.goals_in_play()
        if self.skater is not None:
            if self.goalie is not None or self.position == "goalie":
                raise ValueError("a goalie has saves and goals against alone")
            # One player does not assist their own goal.
            if self.skater.goals + self.skater.assists > us:
                raise ValueError("no more goals and assists than the team scored")
        if self.goalie is not None:
            if self.position != "goalie":
                raise ValueError("saves and goals against are a goalie's")
            if self.goalie.goals_against > them:
                raise ValueError("no more goals against than the others scored")
        return self

    @model_validator(mode="after")
    def penalties_in_their_period(self) -> IceHockeyMatchRequestBody:
        for one in self.penalties:
            if one.period is None or one.second is None:
                continue
            if one.period > len(self.periods):
                raise ValueError("a penalty is in a period the match had")
            length = self.periods[one.period - 1].length_s()
            if length is None or one.second > length:
                raise ValueError("a penalty is inside its period")
        return self

    @model_validator(mode="after")
    def each_line_once(self) -> IceHockeyMatchRequestBody:
        names = [(one.kind, one.number) for one in self.lines]
        if len(set(names)) != len(names):
            raise ValueError("each line is there once")
        return self

    def goals_in_play(self) -> tuple[int, int]:
        """The final score without the goal of who won the shootout."""
        if self.shootout is None:
            return self.score.us, self.score.them
        won = self.shootout.us > self.shootout.them
        return self.score.us - int(won), self.score.them - int(not won)

    def duration_s(self) -> int:
        """The seconds from the first face-off to the end, breaks inside."""
        return round((self.ended_at - self.started_at).total_seconds())


# The answers: the shapes of the request without its rules, so that a row
# kept is always given back.


class ScoreSavedBody(BaseModel):
    us: int
    them: int


class IcePeriodSavedBody(BaseModel):
    kind: PeriodKind
    from_s: float | None
    to_s: float | None
    score: ScoreSavedBody | None
    effective_s: float | None


class SkaterSavedBody(BaseModel):
    goals: int = 0
    assists: int = 0
    shots: int = 0
    penalty_minutes: int = 0


class GoalieSavedBody(BaseModel):
    saves: int = 0
    goals_against: int = 0


class PenaltySavedBody(BaseModel):
    side: Side
    minutes: PenaltyMinutes
    shirt: int | None
    mine: bool
    period: int | None
    second: float | None
    ended_early: bool


class LineSavedBody(BaseModel):
    kind: LineKind
    number: int
    shifts: int
    seconds: float


class IceHockeyMatchBody(BaseModel):
    """A match as saved: packages/shared-types src/iceHockey.ts."""

    id: str
    """The key the app gave its run."""
    started_at: datetime
    duration_s: int
    heart_avg_bpm: int | None
    heart_max_bpm: int | None
    heart_shown: bool | None
    """Null without a heart rate."""
    team: str | None
    opponent: str | None
    position: Position | None
    score: ScoreSavedBody
    periods: list[IcePeriodSavedBody]
    shootout: ScoreSavedBody | None
    skater: SkaterSavedBody | None
    goalie: GoalieSavedBody | None
    penalties: list[PenaltySavedBody]
    lines: list[LineSavedBody]
    updated_at: datetime


class IceHockeyRowBody(BaseModel):
    """A match of the list: fixtures/ice-hockey-match-list.json."""

    id: str
    started_at: datetime
    duration_s: int
    team: str | None
    opponent: str | None
    position: Position | None
    score: ScoreSavedBody
    overtime: bool
    shootout: bool
    skater: SkaterSavedBody | None
    goalie: GoalieSavedBody | None


class IceHockeyTotalsBody(BaseModel):
    played: int
    wins: int
    draws: int
    losses: int
    skater: SkaterSavedBody
    goalie: GoalieSavedBody


class IceHockeyListBody(BaseModel):
    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    matches: list[IceHockeyRowBody]
    totals: IceHockeyTotalsBody


def ice_hockey_totals(rows: Sequence[IceHockeyRowBody]) -> IceHockeyTotalsBody:
    """What the page «Matches» sums of `rows`."""
    skaters = [row.skater for row in rows if row.skater is not None]
    goalies = [row.goalie for row in rows if row.goalie is not None]
    return IceHockeyTotalsBody(
        played=len(rows),
        wins=sum(row.score.us > row.score.them for row in rows),
        draws=sum(row.score.us == row.score.them for row in rows),
        losses=sum(row.score.us < row.score.them for row in rows),
        skater=SkaterSavedBody(
            goals=sum(one.goals for one in skaters),
            assists=sum(one.assists for one in skaters),
            shots=sum(one.shots for one in skaters),
            penalty_minutes=sum(one.penalty_minutes for one in skaters),
        ),
        goalie=GoalieSavedBody(
            saves=sum(one.saves for one in goalies),
            goals_against=sum(one.goals_against for one in goalies),
        ),
    )


MATCH_SQL = (
    "SELECT r.key, r.started_at, r.duration_s, r.heart_avg_bpm,"
    " r.heart_max_bpm, r.heart_shown, m.team, m.opponent, m.position,"
    " m.score_us, m.score_them, m.periods, m.shootout, m.skater, m.goalie,"
    " m.penalties, m.lines, m.updated_at"
    " FROM runs r JOIN run_ice_hockey_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.key = %s AND r.activity = %s"
)
LIST_SQL = (
    "SELECT r.key, r.started_at, r.duration_s, m.team, m.opponent, m.position,"
    " m.score_us, m.score_them, m.periods, m.shootout, m.skater, m.goalie"
    " FROM runs r JOIN run_ice_hockey_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.activity = %s"
    " AND r.started_at >= %s AND r.started_at < %s"
    " ORDER BY r.started_at DESC, r.id DESC"
)
KEPT_COLUMNS = (
    "team",
    "opponent",
    "position",
    "score_us",
    "score_them",
    "periods",
    "shootout",
    "skater",
    "goalie",
    "penalties",
    "lines",
    "updated_at",
)
SAVE_SQL = (
    f"INSERT INTO run_ice_hockey_matches (run_id, {', '.join(KEPT_COLUMNS)})"
    f" VALUES (%s{', %s' * len(KEPT_COLUMNS)})"
    " ON CONFLICT (run_id) DO UPDATE SET "
    + ", ".join(f"{name} = EXCLUDED.{name}" for name in KEPT_COLUMNS)
)


def _json(body: BaseModel | None) -> Jsonb | None:
    return None if body is None else Jsonb(body.model_dump())


def _score(row: Mapping[str, Any]) -> ScoreSavedBody:
    return ScoreSavedBody(us=row["score_us"], them=row["score_them"])


def _body(row: DictRow) -> IceHockeyMatchBody:
    kept = {name: row[name] for name in KEPT_COLUMNS if not name.startswith("score_")}
    return IceHockeyMatchBody(
        id=row["key"],
        started_at=row["started_at"],
        duration_s=row["duration_s"],
        heart_avg_bpm=row["heart_avg_bpm"],
        heart_max_bpm=row["heart_max_bpm"],
        heart_shown=None if row["heart_avg_bpm"] is None else row["heart_shown"],
        score=_score(row),
        **kept,
    )


def _row(row: Mapping[str, Any]) -> IceHockeyRowBody:
    return IceHockeyRowBody(
        id=row["key"],
        started_at=row["started_at"],
        duration_s=row["duration_s"],
        team=row["team"],
        opponent=row["opponent"],
        position=row["position"],
        score=_score(row),
        overtime=any(one["kind"] == "overtime" for one in row["periods"]),
        shootout=row["shootout"] is not None,
        skater=row["skater"],
        goalie=row["goalie"],
    )


def check_inside(body: IceHockeyMatchRequestBody, duration_s: int) -> None:
    """422 for what goes past the end of the run kept: sent again, the run is
    the one of the first time."""
    end = duration_s + END_SLACK_S
    if any(one.to_s is not None and one.to_s > end for one in body.periods):
        raise AccountError(422, "invalid_request", PERIODS_AFTER)
    if any(one.seconds > end for one in body.lines):
        raise AccountError(422, "invalid_request", SHIFTS_AFTER)


@dataclass
class IceHockeyMatches:
    """The matches of ice hockey, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def get(self, user_id: int, key: str) -> IceHockeyMatchBody | None:
        with self.database.connect() as conn:
            row = conn.execute(MATCH_SQL, (user_id, key, ICE_HOCKEY)).fetchone()
            return None if row is None else _body(row)

    def save(
        self, user_id: int, key: str, body: IceHockeyMatchRequestBody
    ) -> tuple[IceHockeyMatchBody, bool]:
        """The match, and whether it is new: of one already saved the run
        stays and the match is replaced. 409 for the key of another run."""
        now = self.now()
        with self.database.connect() as conn:
            # One account's runs change one at a time, as activities.py saves
            # them: the count below is the count when the row goes in.
            conn.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (user_id,))
            run = conn.execute(
                "SELECT id, activity, duration_s FROM runs"
                " WHERE user_id = %s AND key = %s",
                (user_id, key),
            ).fetchone()
            created = run is None
            if run is None:
                run = self._new_run(conn, user_id, key, body, now)
            elif run["activity"] != ICE_HOCKEY:
                raise AccountError(409, "http_error", NOT_ICE_HOCKEY)
            elif not body.heart_shown:
                # A second save hides the heart rate, and never shows it: the
                # rest of the run stays as it was (indoor_runs.py).
                conn.execute(
                    "UPDATE runs SET heart_shown = false WHERE id = %s", (run["id"],)
                )
            check_inside(body, run["duration_s"])
            conn.execute(
                SAVE_SQL,
                (
                    run["id"],
                    body.team,
                    body.opponent,
                    body.position,
                    body.score.us,
                    body.score.them,
                    Jsonb([one.model_dump() for one in body.periods]),
                    _json(body.shootout),
                    _json(body.skater),
                    _json(body.goalie),
                    Jsonb([one.model_dump() for one in body.penalties]),
                    Jsonb([one.model_dump() for one in body.lines]),
                    now,
                ),
            )
            row = conn.execute(MATCH_SQL, (user_id, key, ICE_HOCKEY)).fetchone()
            assert row is not None
            return _body(row), created

    def _new_run(
        self,
        conn: Any,
        user_id: int,
        key: str,
        body: IceHockeyMatchRequestBody,
        now: datetime,
    ) -> DictRow:
        """The run of the match: no track, and 0 metres."""
        if not EARLIEST_RUN <= body.started_at <= now + CLOCK_AHEAD:
            raise AccountError(422, "invalid_request", BAD_CLOCK)
        count = conn.execute(
            "SELECT count(*) AS n FROM runs WHERE user_id = %s", (user_id,)
        ).fetchone()
        if count["n"] >= MAX_ACTIVITIES:
            raise AccountError(422, "invalid_request", ACTIVITIES_FULL)
        run: DictRow = conn.execute(
            "INSERT INTO runs (user_id, key, track, pauses, started_at,"
            " distance_m, duration_s, created_at, activity,"
            " heart_avg_bpm, heart_max_bpm, heart_shown)"
            " VALUES (%s, %s, NULL, '[]'::jsonb, %s, 0, %s, %s, %s, %s, %s, %s)"
            " RETURNING id, activity, duration_s",
            (
                user_id,
                key,
                body.started_at,
                body.duration_s(),
                now,
                ICE_HOCKEY,
                body.heart_avg_bpm,
                body.heart_max_bpm,
                body.heart_shown,
            ),
        ).fetchone()
        return run

    def season(
        self, user_id: int, from_day: date, to_day: date, reads: Reads = EVERYTHING
    ) -> IceHockeyListBody:
        """The matches in the days, the latest first; none for an app that
        does not read them. 422 for days that make no season."""
        since, until = day_bounds(from_day, to_day, MAX_RANGE_DAYS)
        found: list[DictRow] = []
        if reads.shows(ICE_HOCKEY, tracked=False):
            with self.database.connect() as conn:
                found = conn.execute(
                    LIST_SQL, (user_id, ICE_HOCKEY, since, until)
                ).fetchall()
        rows = [_row(row) for row in found]
        return IceHockeyListBody(
            from_day=from_day,
            to_day=to_day,
            matches=rows,
            totals=ice_hockey_totals(rows),
        )


# --- The endpoints ---


def ice_hockey_matches_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> IceHockeyMatches:
    """In the database of the accounts, on the same clock."""
    return IceHockeyMatches(accounts.database, accounts.now)


Kept = Annotated[IceHockeyMatches, Depends(ice_hockey_matches_of)]
Me = Annotated[UserBody, Depends(current_user)]


def ice_hockey_match_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)

    @router.get("/me/ice-hockey-matches/{key}", responses={404: {"model": ErrorBody}})
    def get_ice_hockey_match(key: Key, matches: Kept, user: Me) -> IceHockeyMatchBody:
        found = matches.get(user.id, key)
        if found is None:
            raise AccountError(404, "http_error", UNKNOWN_MATCH)
        return found

    @router.get(
        "/me/ice-hockey-matches",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def list_ice_hockey_matches(
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        matches: Kept,
        user: Me,
        reads: Shown,
    ) -> IceHockeyListBody:
        return matches.season(user.id, from_day, to_day, reads)

    # The first time 201, then 200 with what was sent in place of what was.
    @router.put(
        "/me/ice-hockey-matches/{key}",
        responses={201: {"model": IceHockeyMatchBody}, 409: {"model": ErrorBody}},
    )
    def save_ice_hockey_match(
        key: Key,
        body: IceHockeyMatchRequestBody,
        response: Response,
        matches: Kept,
        user: Me,
    ) -> IceHockeyMatchBody:
        saved, created = matches.save(user.id, key, body)
        if created:
            response.status_code = 201
        return saved

    return router


def install_ice_hockey_matches(app: FastAPI) -> None:
    """Without a database the endpoints answer 503, as the others of the
    accounts."""
    app.include_router(ice_hockey_match_routes())
