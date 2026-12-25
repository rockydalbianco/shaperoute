"""POST /pitch-shape: a small drawing run on the grass of a pitch (TASK-552
part I2, ADR-0436).

The app sends the pitch of a match (four corners, from OpenStreetMap or two
taps, as PUT /me/matches checks them) and what to draw on it: a shape of
the pitch's catalogue, a number from 1 to 99 or a word of block letters.
The engine (route_engine.pitch_shape) places it as large as fits 2 m inside
the lines: the answer is the route to run, its metres, its centre and how
it is turned. Nothing is kept: the run is saved as any run.

- signed in only, DRAWS_PER_MINUTE an account, then 429;
- what the pitch is too small for (a shape on a small pitch, a word too
  long, letters under 8 m) is 422 shape_not_drawable, with the engine's
  reason;
- the engine answers in a few milliseconds; past PLAN_TIMEOUT_S the answer
  is 503 engine_error, never a request left hanging;
- any other engine failure is 503 engine_error too, with a fixed message:
  the exception is logged, never shown (TASK-552 I2b).

No limit on how many drawings run at once (as photo_limits.py has for
pictures): a drawing is a few hundred points, kilobytes and milliseconds,
and DRAWS_PER_MINUTE already bounds each account.
"""

from __future__ import annotations

import asyncio
import logging
import math
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, model_validator
from route_engine.errors import ShapeNotDrawableError
from route_engine.models import RouteResult
from route_engine.numbers import HIGHEST, LOWEST, InvalidNumberError
from route_engine.pitch_shape import (
    BIG_WORD_LETTERS,
    PITCH_SHAPES,
    PitchShapeError,
    plan_on_pitch,
)
from route_engine.words import InvalidWordError
from starlette.concurrency import run_in_threadpool

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    UserBody,
    current_user,
)
from shaperoute_api.matches import Latitude, Longitude, MatchPitchBody
from shaperoute_api.schemas import ErrorBody

# As GET /pitches: a few a minute is plenty for someone choosing a drawing.
DRAWS_PER_MINUTE = 10
PLAN_TIMEOUT_S = 2.0

TOO_MANY_DRAWS = "Too many drawings asked: wait a moment."
ENGINE_TOO_SLOW = "The drawing took too long: try again."
ENGINE_FAILED = "The drawing could not be made: try again later."

# What the engine says a request cannot be drawn: its message is for the
# asker. Anything else is the server's fault.
NOT_DRAWABLE = (
    ShapeNotDrawableError,
    PitchShapeError,
    InvalidNumberError,
    InvalidWordError,
)

log = logging.getLogger(__name__)

PitchShape = Literal["heart", "star", "ball", "trophy", "medal"]
assert set(PitchShape.__args__) == set(PITCH_SHAPES)  # type: ignore[attr-defined]

# Block letters only (words.py's letters_block.json): A to Z.
Word = Annotated[
    str, Field(min_length=1, max_length=BIG_WORD_LETTERS, pattern=r"^[A-Za-z]+$")
]

Me = Annotated[UserBody, Depends(current_user)]


class PitchShapeRequestBody(BaseModel):
    """POST /pitch-shape: packages/shared-types/fixtures/pitch-shape-request.json.
    One of `shape`, `number` and `word`; `near`, where the asker stands, to
    turn a number or a word upright for them."""

    model_config = ConfigDict(extra="forbid")

    pitch: MatchPitchBody
    shape: PitchShape | None = None
    number: int | None = Field(None, ge=LOWEST, le=HIGHEST, strict=True)
    word: Word | None = None
    near: tuple[Latitude, Longitude] | None = None

    @model_validator(mode="after")
    def one_drawing(self) -> PitchShapeRequestBody:
        asked = [x for x in (self.shape, self.number, self.word) if x is not None]
        if len(asked) != 1:
            raise ValueError("ask for one of a shape, a number or a word")
        return self


class PitchShapeBody(BaseModel):
    """The route that draws it: packages/shared-types/fixtures/pitch-shape.json.
    `points` closed, (lat, lon); `rotation_deg` counterclockwise from
    upright, in (-180, 180]."""

    points: list[tuple[float, float]]
    distance_m: float
    centre: tuple[float, float]
    rotation_deg: float
    shape: PitchShape | None
    number: int | None
    word: str | None


def plan(body: PitchShapeRequestBody) -> RouteResult:
    """The engine's route for `body`; AccountError 422 for what this pitch
    cannot hold, 503 when the engine fails otherwise."""
    try:
        return plan_on_pitch(
            [tuple(corner) for corner in body.pitch.corners],
            shape=body.shape,
            number=body.number,
            word=body.word,
            near=body.near,
        )
    except NOT_DRAWABLE as exc:
        raise AccountError(422, "shape_not_drawable", str(exc)) from None
    except Exception:
        log.exception("pitch shape: the engine failed")
        raise AccountError(503, "engine_error", ENGINE_FAILED) from None


def answer_of(body: PitchShapeRequestBody, result: RouteResult) -> PitchShapeBody:
    assert result.centre is not None  # plan_on_pitch always sets it
    return PitchShapeBody(
        points=[(round(lat, 7), round(lon, 7)) for lat, lon in result.points],
        distance_m=round(result.distance_m, 1),
        centre=(round(result.centre[0], 7), round(result.centre[1], 7)),
        rotation_deg=round(result.rotation_deg, 1),
        shape=body.shape,
        number=body.number,
        word=result.word if body.word is not None else None,
    )


def pitch_shape_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)
    draws = RateLimiter(DRAWS_PER_MINUTE)

    @router.post(
        "/pitch-shape",
        responses={
            422: {"model": ErrorBody},
            429: {"model": ErrorBody},
            503: {"model": ErrorBody},
        },
    )
    async def draw_on_pitch(body: PitchShapeRequestBody, user: Me) -> PitchShapeBody:
        wait = draws.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_DRAWS, math.ceil(wait)
            )
        try:
            result = await asyncio.wait_for(
                run_in_threadpool(plan, body), timeout=PLAN_TIMEOUT_S
            )
        except TimeoutError:
            raise AccountError(503, "engine_error", ENGINE_TOO_SLOW) from None
        return answer_of(body, result)

    return router
