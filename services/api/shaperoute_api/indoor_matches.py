"""A match indoors (TASK-552 part B6a, ADR-0436, docs/API.md, «Indoor
match»): a run of football or five-a-side played where the GPS does not
reach, saved without a track.

PUT /me/indoor-matches/{key} saves what the phone recorded, as
PUT /me/pool-swims/{key} saves a swim (pool_swims.py): when the match began
and ended, its sport, the metres the phone or the watch wrote in Health for
that time (estimated from the steps), and the heart rate. The API counts the
seconds itself, from the whistle to the end: half-time is inside, as on a
run with its track, and the halves say where. Without an estimate, as when
Health gives none, the metres are 0 and the app shows only the time. Sent
twice, it is saved once, as a run is (201, then 200). The run is in «My
activities» for an app that reads a match indoors (reads.py `indoor`) and is
published as any other (drawings.py), without a line.

Its match, the score and the taps, is then kept by PUT /me/matches/{key}
(matches.py), as for a run with its track, without a pitch: indoors there is
no map. GET /me/indoor-matches/{key} gives the run back to its owner.
Deleting the run, or the account, deletes both.

A match indoors of basketball, tennis or padel (part D1b) has endpoints of
its own, PUT and GET /me/indoor-court-matches/{key}, with the same body but
its sport, as court_matches.py has its own beside matches.py: football and
five-a-side answer as before. Its run is in a list only for an app that also
reads `indoor_court` (reads.py): the apps of before know a match indoors of
football and five-a-side alone. Its match is kept by PUT
/me/court-matches/{key} (court_matches.py), its periods within the run's
seconds. The migration lets the five sports in without a track since 0110.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Literal, cast, get_args

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Response
from psycopg.rows import DictRow
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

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
from shaperoute_api.db import Database
from shaperoute_api.pool_swims import MAX_HEART_BPM, MIN_HEART_BPM
from shaperoute_api.schemas import ErrorBody

IndoorSport = Literal["football", "futsal"]
INDOOR_SPORTS: tuple[str, ...] = get_args(IndoorSport)
# The court sports indoors (part D1b): court_matches.py COURT_SPORTS.
IndoorCourtSport = Literal["basketball", "tennis", "padel"]
INDOOR_COURT_SPORTS: tuple[str, ...] = get_args(IndoorCourtSport)
# A long evening of five-a-side, extra time and all.
MAX_MATCH = timedelta(hours=6)
# More than a marathon in a match: the steps were not the player's.
MAX_DISTANCE_M = 50_000
# Faster on average than any player, half-time and all (a professional runs
# about 12 km in 90 minutes, some 2.2 m/s).
MAX_SPEED_M_S = 4.0

UNKNOWN_INDOOR_MATCH = "No match indoors with this key."
UNKNOWN_INDOOR_COURT_MATCH = (
    "No match indoors of basketball, tennis or padel with this key."
)
NOT_AN_INDOOR_MATCH = "This key is of a run, not of a match indoors."
TOO_FAST = "Faster than any player: the steps were not yours."


class IndoorMatchRequestBody(BaseModel):
    """PUT /me/indoor-matches/{key}: the match as the phone recorded it:
    packages/shared-types/fixtures/indoor-match.json."""

    model_config = ConfigDict(extra="forbid")

    activity: IndoorSport
    started_at: AwareDatetime
    """The whistle: the halves of its match count from here."""
    ended_at: AwareDatetime
    distance_m: int = Field(0, ge=0, le=MAX_DISTANCE_M)
    """The metres Health wrote for the match, estimated from the steps; 0
    without an estimate."""
    heart_avg_bpm: int | None = Field(None, ge=MIN_HEART_BPM, le=MAX_HEART_BPM)
    heart_max_bpm: int | None = Field(None, ge=MIN_HEART_BPM, le=MAX_HEART_BPM)
    """The match's heart rate from the watch, both or neither."""
    heart_shown: bool = True
    """«Show heart rate»: whether others see it."""

    @model_validator(mode="after")
    def within_the_match(self) -> IndoorMatchRequestBody:
        if not timedelta(0) < self.ended_at - self.started_at <= MAX_MATCH:
            raise ValueError("a match ends after it begins, within six hours")
        return self

    @model_validator(mode="after")
    def one_heart_rate(self) -> IndoorMatchRequestBody:
        if (self.heart_avg_bpm is None) != (self.heart_max_bpm is None):
            raise ValueError("the average and the maximum heart rate go together")
        if (
            self.heart_avg_bpm is not None
            and self.heart_max_bpm is not None
            and self.heart_avg_bpm > self.heart_max_bpm
        ):
            raise ValueError("the average heart rate is not above the maximum")
        return self

    def duration_s(self) -> int:
        """The seconds from the whistle to the end, half-time inside."""
        return round((self.ended_at - self.started_at).total_seconds())


class IndoorMatchBody(BaseModel):
    """A match indoors as saved: packages/shared-types src/indoorMatch.ts."""

    id: str
    """The key the app gave it."""
    activity: IndoorSport
    started_at: datetime
    duration_s: int
    distance_m: int
    """Estimated from the steps; 0 without an estimate."""
    heart_avg_bpm: int | None = None
    heart_max_bpm: int | None = None
    heart_shown: bool | None = None
    """The three only for a match with its heart rate."""


class IndoorCourtMatchRequestBody(IndoorMatchRequestBody):
    """PUT /me/indoor-court-matches/{key} (part D1b): the same match, of
    basketball, tennis or padel:
    packages/shared-types/fixtures/indoor-court-match-request.json."""

    activity: IndoorCourtSport  # type: ignore[assignment]


class IndoorCourtMatchBody(IndoorMatchBody):
    """A match indoors of basketball, tennis or padel as saved."""

    activity: IndoorCourtSport  # type: ignore[assignment]


INDOOR_SQL = (
    "SELECT key, activity, started_at, duration_s, distance_m,"
    " heart_avg_bpm, heart_max_bpm, heart_shown"
    " FROM runs"
    " WHERE user_id = %s AND key = %s AND activity = ANY(%s) AND track IS NULL"
)


def _body(
    row: DictRow, kind: type[IndoorMatchBody] = IndoorMatchBody
) -> IndoorMatchBody:
    heart = row["heart_avg_bpm"] is not None
    return kind(
        id=row["key"],
        activity=row["activity"],
        started_at=row["started_at"],
        duration_s=row["duration_s"],
        distance_m=row["distance_m"],
        heart_avg_bpm=row["heart_avg_bpm"],
        heart_max_bpm=row["heart_max_bpm"],
        heart_shown=row["heart_shown"] if heart else None,
    )


@dataclass
class IndoorMatches:
    """The matches indoors, in the database of the accounts: of football
    and five-a-side, or with `court` of basketball, tennis and padel."""

    database: Database
    now: Callable[[], datetime]
    court: bool = False

    def _sports(self) -> list[str]:
        return list(INDOOR_COURT_SPORTS if self.court else INDOOR_SPORTS)

    def _kind(self) -> type[IndoorMatchBody]:
        return IndoorCourtMatchBody if self.court else IndoorMatchBody

    def get(self, user_id: int, key: str) -> IndoorMatchBody | None:
        with self.database.connect() as conn:
            row = conn.execute(INDOOR_SQL, (user_id, key, self._sports())).fetchone()
            return None if row is None else _body(row, self._kind())

    def save(
        self, user_id: int, key: str, body: IndoorMatchRequestBody
    ) -> tuple[IndoorMatchBody, bool]:
        """The match, and whether it is new: one already saved stays as it
        was. 409 for a run of the key that is no match indoors of these
        sports."""
        now = self.now()
        if not EARLIEST_RUN <= body.started_at <= now + CLOCK_AHEAD:
            raise AccountError(422, "invalid_request", BAD_CLOCK)
        duration_s = body.duration_s()
        if body.distance_m > MAX_SPEED_M_S * max(duration_s, 1):
            raise AccountError(422, "invalid_request", TOO_FAST)
        with self.database.connect() as conn:
            # One account's runs change one at a time, as activities.py
            # saves them: the count below is the count when the row goes in.
            conn.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (user_id,))
            saved = conn.execute(INDOOR_SQL, (user_id, key, self._sports())).fetchone()
            if saved is not None:
                return _body(saved, self._kind()), False
            other = conn.execute(
                "SELECT 1 FROM runs WHERE user_id = %s AND key = %s", (user_id, key)
            ).fetchone()
            if other is not None:
                raise AccountError(409, "http_error", NOT_AN_INDOOR_MATCH)
            count = conn.execute(
                "SELECT count(*) AS n FROM runs WHERE user_id = %s", (user_id,)
            ).fetchone()
            assert count is not None
            if count["n"] >= MAX_ACTIVITIES:
                raise AccountError(422, "invalid_request", ACTIVITIES_FULL)
            conn.execute(
                "INSERT INTO runs (user_id, key, track, pauses, started_at,"
                " distance_m, duration_s, created_at, activity,"
                " heart_avg_bpm, heart_max_bpm, heart_shown)"
                " VALUES (%s, %s, NULL, '[]'::jsonb, %s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    user_id,
                    key,
                    body.started_at,
                    body.distance_m,
                    duration_s,
                    now,
                    body.activity,
                    body.heart_avg_bpm,
                    body.heart_max_bpm,
                    body.heart_shown,
                ),
            )
            row = conn.execute(INDOOR_SQL, (user_id, key, self._sports())).fetchone()
            assert row is not None
            return _body(row, self._kind()), True


# --- The endpoints ---


def indoor_matches_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> IndoorMatches:
    """In the database of the accounts, on the same clock."""
    return IndoorMatches(accounts.database, accounts.now)


def indoor_court_matches_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> IndoorMatches:
    """Of basketball, tennis and padel (part D1b)."""
    return IndoorMatches(accounts.database, accounts.now, court=True)


Indoor = Annotated[IndoorMatches, Depends(indoor_matches_of)]
IndoorCourt = Annotated[IndoorMatches, Depends(indoor_court_matches_of)]
Me = Annotated[UserBody, Depends(current_user)]


def indoor_match_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)

    # A match without its heart rate answers without the fields.
    @router.get(
        "/me/indoor-matches/{key}",
        responses={404: {"model": ErrorBody}},
        response_model_exclude_none=True,
    )
    def get_indoor_match(key: Key, indoor: Indoor, user: Me) -> IndoorMatchBody:
        match = indoor.get(user.id, key)
        if match is None:
            raise HTTPException(404, UNKNOWN_INDOOR_MATCH)
        return match

    # Sending a match twice saves it once: 201 the first time, then 200.
    @router.put(
        "/me/indoor-matches/{key}",
        responses={201: {"model": IndoorMatchBody}},
        response_model_exclude_none=True,
    )
    def save_indoor_match(
        key: Key,
        body: IndoorMatchRequestBody,
        response: Response,
        indoor: Indoor,
        user: Me,
    ) -> IndoorMatchBody:
        match, created = indoor.save(user.id, key, body)
        if created:
            response.status_code = 201
        return match

    # Of basketball, tennis and padel (part D1b): the same, on paths of
    # their own, so that football and five-a-side answer as before.
    @router.get(
        "/me/indoor-court-matches/{key}",
        responses={404: {"model": ErrorBody}},
        response_model_exclude_none=True,
    )
    def get_indoor_court_match(
        key: Key, indoor: IndoorCourt, user: Me
    ) -> IndoorCourtMatchBody:
        match = indoor.get(user.id, key)
        if match is None:
            raise HTTPException(404, UNKNOWN_INDOOR_COURT_MATCH)
        # With `court` its rows are IndoorCourtMatchBody (_kind).
        return cast(IndoorCourtMatchBody, match)

    @router.put(
        "/me/indoor-court-matches/{key}",
        responses={201: {"model": IndoorCourtMatchBody}},
        response_model_exclude_none=True,
    )
    def save_indoor_court_match(
        key: Key,
        body: IndoorCourtMatchRequestBody,
        response: Response,
        indoor: IndoorCourt,
        user: Me,
    ) -> IndoorCourtMatchBody:
        match, created = indoor.save(user.id, key, body)
        if created:
            response.status_code = 201
        return cast(IndoorCourtMatchBody, match)

    return router


def install_indoor_matches(app: FastAPI) -> None:
    """Without a database the endpoints answer 503, as the others of the
    accounts."""
    app.include_router(indoor_match_routes())
