"""A route as the file a sports watch follows (TASK-599 part A2, ADR-0465).

POST /course takes the route the app already has (its points, its turns, the
walks between the letters of a word), its name, its sport and a format:

- ``fit``: a FIT course (route_engine/export_fit.py), the file Garmin
  Connect, COROS and Suunto import as a route to follow; the watch announces
  each turn by the name of the street entered.
- ``gpx``: the GPX of POST /gpx, for any other watch.

It answers with the file and keeps nothing, as POST /gpx (ADR-0033): no file
on disk, no row in the database, and nothing in the log but how many points.
Like every path but the open ones it needs the X-API-Key (access.py).

The body is read up to MAX_BODY_BYTES, and its limits are the model's: the
points of the longest route, the directions and walks of POST /gpx, names of
MAX_NAME_LENGTH characters, cleaned of control characters before they reach
the file. The file is written in the thread pool, not in the event loop.
"""

from __future__ import annotations

import logging
import re
import unicodedata
from collections.abc import Callable
from datetime import datetime
from typing import Literal, Self

from fastapi import FastAPI, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from route_engine.directions import Turn
from route_engine.export_fit import (
    MAX_COURSE_M,
    NAME_BYTES,
    SPORT_CYCLING,
    SPORT_GENERIC,
    SPORT_HIKING,
    SPORT_PADDLING,
    SPORT_RUNNING,
    SPORT_SWIMMING,
    SPORT_WALKING,
    CoursePoint,
    distances_along,
    fit_name,
    to_fit_course,
    turn_point,
    walk_points,
)
from route_engine.export_gpx import route_name, to_gpx
from route_engine.walking import API_ACTIVITIES

from shaperoute_api.run_gpx import with_type
from shaperoute_api.schemas import (
    GPX_MAX_DIRECTIONS,
    GPX_MAX_STRETCHES,
    MAX_ROUTE_POINTS,
    ErrorBody,
)

log = logging.getLogger(__name__)

PATH = "/course"
# The longest route's points and directions as JSON take about 3.5 MB.
MAX_BODY_BYTES = 4 * 1024 * 1024
MAX_NAME_LENGTH = 80
MAX_STREET_LENGTH = 200
# The longest route of the API (schemas.MAX_DISTANCE_M is 50 km): a
# planned distance beyond this is not a route of ours.
MAX_DISTANCE_M = 1_000_000
TOO_LARGE = f"The route is too large: at most {MAX_BODY_BYTES} bytes."
# The name of a route that has none left once cleaned.
FALLBACK_NAME = "MuW"

FIT_TYPE = "application/vnd.ant.fit"
GPX_TYPE = "application/gpx+xml"

# The sport of the course, for the watch's screen and its virtual partner;
# a sport FIT has no name for is "generic".
FIT_SPORTS: dict[str, int] = {
    "running": SPORT_RUNNING,
    "cycling": SPORT_CYCLING,
    "mountain_biking": SPORT_CYCLING,
    "gravel_biking": SPORT_CYCLING,
    "e_biking": SPORT_CYCLING,
    "paddling": SPORT_PADDLING,
    "swimming": SPORT_SWIMMING,
    "hiking": SPORT_HIKING,
    "snowshoeing": SPORT_HIKING,
    "walking": SPORT_WALKING,
}
# The pace of the virtual partner, in m/s: an easy one for each sport (a
# run at 6:00/km, a ride at 20 km/h, a walk at 5 km/h). The watch shows the
# person ahead or behind it; it changes nothing of the route.
PARTNER_SPEEDS_MPS: dict[str, float] = {
    "running": 1000 / 360,
    "cycling": 20 / 3.6,
    "mountain_biking": 15 / 3.6,
    "gravel_biking": 18 / 3.6,
    "e_biking": 22 / 3.6,
    "paddling": 6 / 3.6,
    "swimming": 2.4 / 3.6,
    "hiking": 4 / 3.6,
    "snowshoeing": 3 / 3.6,
    "walking": 5 / 3.6,
    "inline_skating": 15 / 3.6,
    "wheelchair": 5 / 3.6,
}
DEFAULT_SPEED_MPS = 1000 / 360

_SPACES = re.compile(r"\s+")
_FILE_NAME_UNSAFE = re.compile(r"[^A-Za-z0-9_-]+")


def clean_text(text: str) -> str:
    """`text` without control or format characters (a newline, a zero
    width joiner, a direction mark), its spaces made single."""
    kept = "".join(
        " " if unicodedata.category(c).startswith("Z") or c in "\t\n\r" else c
        for c in text
        if not unicodedata.category(c).startswith("C") or c in "\t\n\r"
    )
    return _SPACES.sub(" ", kept).strip()


class CourseDirectionBody(BaseModel):
    """One direction of the route, as the app has it (DirectionBody): only
    what the watch announces is read, the rest of a direction is ignored."""

    model_config = ConfigDict(extra="ignore", allow_inf_nan=False)

    point: tuple[float, float] = Field(description="The junction as [lat, lon].")
    distance_m: float = Field(
        ge=0, le=MAX_COURSE_M, description="Along the route from its start."
    )
    turn: Turn
    street: str | None = Field(default=None, max_length=MAX_STREET_LENGTH)

    @model_validator(mode="after")
    def _on_the_earth(self) -> Self:
        if not _on_earth(self.point):
            raise ValueError("point: a latitude or a longitude out of range")
        return self


class CourseRequestBody(BaseModel):
    """What the app sends to POST /course."""

    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    format: Literal["fit", "gpx"]
    name: str = Field(
        min_length=1,
        max_length=MAX_NAME_LENGTH,
        description='The shape or the word, like "heart".',
    )
    distance_m: float = Field(
        ge=0, le=MAX_DISTANCE_M, description="The distance asked, in metres."
    )
    activity: str = Field(default="running", description="One of the API's.")
    points: list[tuple[float, float]] = Field(
        min_length=2, max_length=MAX_ROUTE_POINTS, description="[lat, lon] points."
    )
    directions: list[CourseDirectionBody] = Field(
        default_factory=list, max_length=GPX_MAX_DIRECTIONS
    )
    walks: list[tuple[int, int]] = Field(
        default_factory=list, max_length=GPX_MAX_STRETCHES
    )

    @model_validator(mode="after")
    def _within_limits(self) -> Self:
        if self.activity not in API_ACTIVITIES:
            raise ValueError(f"activity: one of {', '.join(API_ACTIVITIES)}")
        if not all(_on_earth(point) for point in self.points):
            raise ValueError("points: a latitude or a longitude out of range")
        if distances_along(self.points)[-1] > MAX_COURSE_M:
            raise ValueError(f"points: a route of at most {MAX_COURSE_M} m")
        for start, end in self.walks:
            if not 0 <= start <= end < len(self.points):
                raise ValueError(f"walks: [{start}, {end}] is not within the points")
        return self


def _on_earth(point: tuple[float, float]) -> bool:
    lat, lon = point
    return -90 <= lat <= 90 and -180 <= lon <= 180


def course_name(body: CourseRequestBody) -> str:
    """The cleaned name and the distance, like "heart 5 km", in the 15
    bytes a watch shows (export_fit.NAME_BYTES): a long name is cut, never
    the kilometres (TASK-599 F2)."""
    km = f" {round(body.distance_m / 1000, 1):g} km"
    room = NAME_BYTES - len(km.encode("utf-8"))
    name = clean_text(body.name) or FALLBACK_NAME
    cut = fit_name(name)[:room].decode("utf-8", errors="ignore").rstrip()
    return f"{cut or FALLBACK_NAME}{km}"


def course_file_name(body: CourseRequestBody, when: datetime) -> str:
    """No spaces or odd characters, as gpx_file_name in app.py:
    'muw-heart-5km-2026-12-09.fit'."""
    name = _FILE_NAME_UNSAFE.sub("-", clean_text(body.name)).strip("-")
    km = f"{round(body.distance_m / 1000, 1):g}km"
    return f"muw-{name or 'route'}-{km}-{when:%Y-%m-%d}.{body.format}"


def course_points(body: CourseRequestBody) -> list[CoursePoint]:
    """The turns the watch announces, then the walks between letters."""
    said: list[CoursePoint] = []
    for direction in body.directions:
        street = clean_text(direction.street) if direction.street else None
        point = turn_point(
            direction.point, direction.distance_m, direction.turn, street or None
        )
        if point is not None:
            said.append(point)
    said.extend(walk_points(body.points, body.walks))
    return said


def course_file(body: CourseRequestBody, when: datetime) -> bytes:
    """The file of `body` in its format, as of `when` (timezone-aware)."""
    if body.format == "fit":
        return to_fit_course(
            body.points,
            course_name(body),
            when,
            PARTNER_SPEEDS_MPS.get(body.activity, DEFAULT_SPEED_MPS),
            FIT_SPORTS.get(body.activity, SPORT_GENERIC),
            course_points(body),
        )
    name = clean_text(body.name) or FALLBACK_NAME
    document = to_gpx(
        body.points, route_name(name, int(body.distance_m), when), when, body.walks
    )
    return with_type(document, body.activity).encode("utf-8")


def _refused(message: str) -> JSONResponse:
    body = ErrorBody.model_validate(
        {"error": {"code": "invalid_request", "message": message}}
    )
    return JSONResponse(status_code=422, content=body.model_dump())


async def _read_body(request: Request) -> bytes | None:
    """The bytes sent, or None past MAX_BODY_BYTES."""
    length = request.headers.get("content-length", "")
    if length.isdigit() and int(length) > MAX_BODY_BYTES:
        return None
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY_BYTES:
            return None
        body += chunk
    return bytes(body)


def install_course_file(app: FastAPI, now: Callable[[], datetime]) -> None:
    """POST /course on `app`; `now` dates the file (create_app's)."""

    @app.post(
        PATH,
        response_class=Response,
        responses={
            200: {
                "content": {FIT_TYPE: {}, GPX_TYPE: {}},
                "description": "A FIT course or a GPX 1.1 file.",
            },
            422: {"model": ErrorBody},
        },
        openapi_extra={
            "requestBody": {
                "required": True,
                "content": {
                    "application/json": {
                        "schema": CourseRequestBody.model_json_schema()
                    }
                },
            }
        },
    )
    async def send_course(request: Request) -> Response:
        raw = await _read_body(request)
        if raw is None:
            return _refused(TOO_LARGE)
        try:
            body = CourseRequestBody.model_validate_json(raw)
        except ValidationError as exc:
            problem = exc.errors()[0]
            where = ".".join(str(part) for part in problem["loc"])
            return _refused(f"{where}: {problem['msg']}" if where else problem["msg"])
        when = now()
        data = await run_in_threadpool(course_file, body, when)
        log.info("course file: %d points", len(body.points))
        return Response(
            data,
            media_type=FIT_TYPE if body.format == "fit" else GPX_TYPE,
            headers={
                "Content-Disposition": (
                    f'attachment; filename="{course_file_name(body, when)}"'
                )
            },
        )
