"""A run, a walk or a ride indoors added from Apple Health (TASK-672 part
S2, ADR-0489, docs/API.md, «Indoor run»): a workout on a treadmill or an
indoor bike that another app or a watch saved in Apple Health without a
route, kept as an imported run without a track.

PUT /me/indoor-runs/{key} saves it as PUT /me/indoor-matches/{key} saves a
match indoors (indoor_matches.py): its sport, when it began and ended, the
metres Health has for it (0 without any: the app then shows only the time)
and the heart rate its watch wrote. The API counts the seconds itself. It is
always an imported run (`source` `file`): MuW records nothing indoors, so
it stays out of the shape game, the bests, the badges and the contests, as
every imported run. Sent twice, it is saved once (201, then 200); the key is
Apple Health's own id of the workout, so the same workout is one activity.

PUT /me/activities/{key} is untouched: it makes a run from its track, and
this one has none. The run is in a list only for an app that reads `indoor_run`
(reads.py): the apps of before know a run, a walk and a ride with their line
alone. The migration lets the three sports in without a track since 0135.
GET /me/indoor-runs/{key} gives it back to its owner. Deleting the run, or
the account, deletes it.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Literal, get_args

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
    EARLIEST_RUN,
    MAX_ACTIVITIES,
    Key,
)
from shaperoute_api.db import Database
from shaperoute_api.health_imports import HEALTH_AHEAD, ends_later
from shaperoute_api.pool_swims import MAX_HEART_BPM, MIN_HEART_BPM
from shaperoute_api.schemas import ErrorBody

IndoorRunSport = Literal["running", "walking", "cycling"]
INDOOR_RUN_SPORTS: tuple[str, ...] = get_args(IndoorRunSport)
# What Apple Health holds is over when the phone reads it: HEALTH_AHEAD, the
# minutes two clocks may differ by, as for the other workouts added from it
# (health_imports.py).
# A day on a treadmill or a trainer, as the longest workout at the gym.
MAX_INDOOR_RUN = timedelta(hours=24)
MIN_INDOOR_RUN = timedelta(seconds=1)
# Farther than any day indoors: a trainer left counting.
MAX_DISTANCE_M = 1_000_000
# Faster on average than anyone on each: the metres were not this workout's.
# A world-class 5 km is run at about 6.6 m/s, a race walk at 4.3 m/s, an
# hour record on a track ridden at 15.7 m/s.
MAX_SPEED_M_S: dict[str, float] = {"running": 8.0, "walking": 5.0, "cycling": 22.0}

UNKNOWN_INDOOR_RUN = "No run indoors with this key."
NOT_AN_INDOOR_RUN = "This key is of another run, not of a run indoors."
TOO_FAST = "Faster than anyone indoors: check the distance."
ENDS_LATER = "A workout of another app ends before now."


class IndoorRunRequestBody(BaseModel):
    """PUT /me/indoor-runs/{key}: the workout as Apple Health has it:
    packages/shared-types/fixtures/indoor-run.json."""

    model_config = ConfigDict(extra="forbid")

    activity: IndoorRunSport
    started_at: AwareDatetime
    ended_at: AwareDatetime
    distance_m: int = Field(0, ge=0, le=MAX_DISTANCE_M)
    """The metres Health has for it; 0 without any."""
    paused_s: int = Field(0, ge=0)
    """The seconds it stood paused between its start and its end, as Health
    has them: left out of its time, as the pauses of every run."""
    heart_avg_bpm: int | None = Field(None, ge=MIN_HEART_BPM, le=MAX_HEART_BPM)
    heart_max_bpm: int | None = Field(None, ge=MIN_HEART_BPM, le=MAX_HEART_BPM)
    """Its heart rate from the watch, both or neither."""
    heart_shown: bool = True
    """«Show heart rate»: whether others see it."""

    @model_validator(mode="after")
    def within_the_workout(self) -> IndoorRunRequestBody:
        # At least a second: its seconds are counted whole, and none would
        # be a workout of no time.
        if not MIN_INDOOR_RUN <= self.ended_at - self.started_at <= MAX_INDOOR_RUN:
            raise ValueError("a workout lasts from a second to a day")
        if self.duration_s() < 1:
            raise ValueError("a workout moves for a second at least")
        return self

    @model_validator(mode="after")
    def one_heart_rate(self) -> IndoorRunRequestBody:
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
        """The seconds from its start to its end, without its pauses: what
        `runs.duration_s` is for every run."""
        return round((self.ended_at - self.started_at).total_seconds()) - self.paused_s


class IndoorRunBody(BaseModel):
    """A run indoors as saved: packages/shared-types src/indoorRun.ts."""

    id: str
    """The key the app gave it."""
    activity: IndoorRunSport
    started_at: datetime
    duration_s: int
    distance_m: int
    """0 when Health had no metres for it."""
    heart_avg_bpm: int | None = None
    heart_max_bpm: int | None = None
    heart_shown: bool | None = None
    """The three only for one with its heart rate."""


# Its sport, no track and the source of an imported run: a run of the three
# sports has its track, and what MuW records without one is none of them.
INDOOR_RUN_SQL = (
    "SELECT key, activity, started_at, duration_s, distance_m,"
    " heart_avg_bpm, heart_max_bpm, heart_shown"
    " FROM runs"
    " WHERE user_id = %s AND key = %s AND activity = ANY(%s)"
    " AND track IS NULL AND source = 'file'"
)


def _body(row: DictRow) -> IndoorRunBody:
    heart = row["heart_avg_bpm"] is not None
    return IndoorRunBody(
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
class IndoorRuns:
    """The runs, walks and rides indoors, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def get(self, user_id: int, key: str) -> IndoorRunBody | None:
        with self.database.connect() as conn:
            row = conn.execute(
                INDOOR_RUN_SQL, (user_id, key, list(INDOOR_RUN_SPORTS))
            ).fetchone()
            return None if row is None else _body(row)

    def save(
        self, user_id: int, key: str, body: IndoorRunRequestBody
    ) -> tuple[IndoorRunBody, bool]:
        """The run, and whether it is new: one already saved stays as it
        was, but for «Show heart rate», which a second save can turn off
        (never on). 409 for a run of the key that is no run indoors: one MuW
        recorded, with its track, stays as it is too."""
        now = self.now()
        if not EARLIEST_RUN <= body.started_at <= now + HEALTH_AHEAD:
            raise AccountError(422, "invalid_request", BAD_CLOCK)
        if ends_later(body.ended_at, now):
            raise AccountError(422, "invalid_request", ENDS_LATER)
        duration_s = body.duration_s()
        if body.distance_m > MAX_SPEED_M_S[body.activity] * max(duration_s, 1):
            raise AccountError(422, "invalid_request", TOO_FAST)
        sports = list(INDOOR_RUN_SPORTS)
        with self.database.connect() as conn:
            # One account's runs change one at a time, as activities.py
            # saves them: the count below is the count when the row goes in.
            conn.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (user_id,))
            saved = conn.execute(INDOOR_RUN_SQL, (user_id, key, sports)).fetchone()
            if saved is not None:
                # The first save went and its post did not: the form is sent
                # again with «Show heart rate» off. Hiding is always safe.
                if saved["heart_shown"] and not body.heart_shown:
                    conn.execute(
                        "UPDATE runs SET heart_shown = false"
                        " WHERE user_id = %s AND key = %s",
                        (user_id, key),
                    )
                    saved = conn.execute(
                        INDOOR_RUN_SQL, (user_id, key, sports)
                    ).fetchone()
                    assert saved is not None
                return _body(saved), False
            other = conn.execute(
                "SELECT 1 FROM runs WHERE user_id = %s AND key = %s", (user_id, key)
            ).fetchone()
            if other is not None:
                raise AccountError(409, "http_error", NOT_AN_INDOOR_RUN)
            count = conn.execute(
                "SELECT count(*) AS n FROM runs WHERE user_id = %s", (user_id,)
            ).fetchone()
            assert count is not None
            if count["n"] >= MAX_ACTIVITIES:
                raise AccountError(422, "invalid_request", ACTIVITIES_FULL)
            # No hook of a run with its track: no shape game, no bests, no
            # weather, no place (activities.py calls them from its own save).
            conn.execute(
                "INSERT INTO runs (user_id, key, track, pauses, started_at,"
                " distance_m, duration_s, created_at, activity, source,"
                " heart_avg_bpm, heart_max_bpm, heart_shown)"
                " VALUES (%s, %s, NULL, '[]'::jsonb, %s, %s, %s, %s, %s, 'file',"
                " %s, %s, %s)",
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
            row = conn.execute(INDOOR_RUN_SQL, (user_id, key, sports)).fetchone()
            assert row is not None
            return _body(row), True


# --- The endpoints ---


def indoor_runs_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> IndoorRuns:
    """In the database of the accounts, on the same clock."""
    return IndoorRuns(accounts.database, accounts.now)


Indoor = Annotated[IndoorRuns, Depends(indoor_runs_of)]
Me = Annotated[UserBody, Depends(current_user)]


def indoor_run_routes() -> APIRouter:
    router = APIRouter(tags=["activities"], responses=ACCOUNT_ERRORS)

    # One without its heart rate answers without the fields.
    @router.get(
        "/me/indoor-runs/{key}",
        responses={404: {"model": ErrorBody}},
        response_model_exclude_none=True,
    )
    def get_indoor_run(key: Key, indoor: Indoor, user: Me) -> IndoorRunBody:
        run = indoor.get(user.id, key)
        if run is None:
            raise HTTPException(404, UNKNOWN_INDOOR_RUN)
        return run

    # Sending one twice saves it once: 201 the first time, then 200.
    @router.put(
        "/me/indoor-runs/{key}",
        responses={201: {"model": IndoorRunBody}},
        response_model_exclude_none=True,
    )
    def save_indoor_run(
        key: Key,
        body: IndoorRunRequestBody,
        response: Response,
        indoor: Indoor,
        user: Me,
    ) -> IndoorRunBody:
        run, created = indoor.save(user.id, key, body)
        if created:
            response.status_code = 201
        return run

    return router


def install_indoor_runs(app: FastAPI) -> None:
    """Without a database the endpoints answer 503, as the others of the
    accounts."""
    app.include_router(indoor_run_routes())
