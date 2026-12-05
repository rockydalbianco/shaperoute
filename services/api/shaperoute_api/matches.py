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

Basketball, tennis and padel widen this in their own parts (D, H); a match
without a track is part B6.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Depends, FastAPI, Response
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
from shaperoute_api.db import Database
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

UNKNOWN_MATCH = "No football or five-a-side match with this key."
NO_FORMAT = "Only football has a format, eleven or seven a side."
WRONG_POSITION = "This position is not one of this sport."
HALVES_AFTER = "The halves are not inside the run."

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NAME)
]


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
    updated_at: datetime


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


def _halves(body: MatchRequestBody) -> list[dict[str, float]]:
    return [
        {"from_s": round(half.from_s, 3), "to_s": round(half.to_s, 3)}
        for half in body.halves
    ]


MATCH_SQL = (
    "SELECT r.key, r.activity, m.format, m.team, m.opponent, m.position,"
    " m.score_us, m.score_them, m.halves, m.events, m.updated_at"
    " FROM runs r JOIN run_matches m ON m.run_id = r.id"
    " WHERE r.user_id = %s AND r.key = %s AND r.activity = ANY(%s)"
)
# The run of a match, locked while its match changes; how long its track
# lasts, in seconds since it began.
RUN_OF_MATCH = (
    "SELECT id, activity, ST_M(ST_EndPoint(track)) AS last_s FROM runs"
    " WHERE user_id = %s AND key = %s AND activity = ANY(%s)"
    " AND track IS NOT NULL FOR UPDATE"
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
                self.now(),
            )
            created = conn.execute(
                "INSERT INTO run_matches (run_id, format, team, opponent,"
                " position, score_us, score_them, halves, events, updated_at)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                " ON CONFLICT (run_id) DO UPDATE SET format = EXCLUDED.format,"
                " team = EXCLUDED.team, opponent = EXCLUDED.opponent,"
                " position = EXCLUDED.position, score_us = EXCLUDED.score_us,"
                " score_them = EXCLUDED.score_them, halves = EXCLUDED.halves,"
                " events = EXCLUDED.events, updated_at = EXCLUDED.updated_at"
                " RETURNING (xmax = 0) AS created",
                (run["id"], *values),
            ).fetchone()
            assert created is not None
            row = conn.execute(MATCH_SQL, (user_id, key, list(MATCH_SPORTS))).fetchone()
            assert row is not None
            return _body(row), bool(created["created"])


# --- The endpoints ---


def matches_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> Matches:
    """In the database of the accounts, on the same clock."""
    return Matches(accounts.database, accounts.now)


Kept = Annotated[Matches, Depends(matches_of)]
Me = Annotated[UserBody, Depends(current_user)]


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
    accounts."""
    app.include_router(match_routes())
