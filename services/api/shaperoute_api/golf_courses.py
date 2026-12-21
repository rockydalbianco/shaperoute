"""The golf courses near a point, with their holes, pars and greens, from
OpenStreetMap (TASK-552 part C2, ADR-0436, part 0 choice 8; docs/API.md,
«Golf courses»).

At the start of a round the app asks GET /golf-courses?lat=&lon=: the
courses of OpenStreetMap (`leisure=golf_course`) within NEAR_M of the
point, the nearest first, each with its holes (`golf=hole`: the number
from `ref`, `par`) and, for a hole whose green is drawn (`golf=green`),
three points of the green: front, middle, back. The phone measures its
own distance to them; the API never learns where the player is on the
course. A hole without a number or a par is left out (the player sets
the par by hand); a course without holes keeps its name alone.

As the football pitches (pitches.py, whose helpers this module uses
without changing them):
- the point is rounded to ROUND_DECIMALS (about 100 m) as it comes in, and
  is never written anywhere: neither in a log line nor on the disk. The
  access log has no query string (access_log.py);
- Overpass is asked once a cell, never once a person: the query holds the
  cell's box and nothing else. The answer is kept on disk for KEEP_DAYS,
  an empty one too, under the cell's name alone, written whole (a file
  beside it, then renamed), its time cut to the day (so it cannot be
  matched with an access log line); each write deletes the files older
  than KEEP_DAYS, as the privacy policy promises;
- an Overpass answer with a «runtime error» remark (out of time or of
  memory: Overpass then sends no elements) is no answer, and is not kept;
- one request to Overpass at a time, waiting LOCK_WAIT_S at most; a cell
  not answered is left alone MISS_KEEP_S; Overpass's answer is read up to
  MAX_ANSWER_BYTES, within WAIT_S; 503 `map_data_unavailable` when it does
  not answer, and the app asks for the par by hand and shows no distance;
- an account asks LOOKS_PER_MINUTE times a minute at most, then 429;
- the process's budget of requests to Overpass (overpass_budget.py, shared
  with the courts and the pitches, part C5) holds for a cell not kept: a
  cell on disk is answered without taking from it; with no budget left,
  503 and the cell is not left alone for it. A 429 or 504 of Overpass
  stops every module's requests a while.

The folder is `data/cache/golf-courses/` under the API's working folder,
on the server the cache's volume (/app/data/cache).
"""

from __future__ import annotations

import functools
import json
import logging
import math
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel
from route_engine.geo import latlon_to_local, local_to_latlon
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.base import BaseGeometry

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.golf_rounds import OSM_ID_PATTERN
from shaperoute_api.overpass_budget import BUDGET, OverpassBudget
from shaperoute_api.pitches import (
    CELL_DEG,
    DEGREE_M,
    KEEP_DAYS,
    LOCK_WAIT_S,
    LOOKS_PER_MINUTE,
    OVERPASS_TIMEOUT_S,
    WAIT_S,
    Misses,
    cell_of,
)
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

LatLon = tuple[float, float]
Cell = tuple[int, int]

NEAR_M = 1000.0
# The holes and greens are asked farther: a course near the point may
# stretch this far beyond it.
HOLES_MARGIN_M = 3000.0
# About 110 m of latitude: enough to find a course within NEAR_M.
ROUND_DECIMALS = 3
# What Overpass may answer for a cell, and what the API reads of it.
MAX_ANSWER_BYTES = 8 * 1024 * 1024
# Overpass's answer is read so many bytes at a time, against one deadline.
READ_CHUNK_BYTES = 64 * 1024
# What an answer of the API holds at most.
MAX_COURSES = 5
MAX_HOLES = 18
MAX_PAR = 6
MIN_PAR = 3
MAX_NAME = 80
# A hole is a course's when its middle is inside the course, or this near.
HOLE_SLACK_M = 100.0
# A green is a hole's when it holds the hole's end, or is this near it.
GREEN_SLACK_M = 60.0
# A green larger than this across is no green.
GREEN_MAX_M = 120.0
# The outline kept of a course, to measure how far it is: simplified to
# this many metres, at most this many points.
OUTLINE_TOLERANCE_M = 10.0
OUTLINE_MAX_POINTS = 200

DEFAULT_FOLDER = Path("data/cache/golf-courses")

NO_OVERPASS = "OpenStreetMap does not answer: set the par by hand."
TOO_MANY_LOOKS = "Too many golf courses asked: set the par by hand."

QUERY = (
    "[out:json][timeout:{timeout}][maxsize:{maxsize}];"
    '(way["leisure"="golf_course"]({box});'
    'relation["leisure"="golf_course"]({box}););'
    "out tags geom;"
    '(way["golf"="hole"]({wide});way["golf"="green"]({wide}););'
    "out tags geom;"
)

Fetch = Callable[[str], dict[str, Any]]


class CoursesUnavailable(Exception):
    """Overpass did not answer, or not with its JSON."""


class GolfGreenBody(BaseModel):
    """Three points of a green, each (lat, lon)."""

    front: tuple[float, float]
    middle: tuple[float, float]
    back: tuple[float, float]


class GolfCourseHoleBody(BaseModel):
    number: int
    par: int
    green: GolfGreenBody | None = None
    """None where OpenStreetMap has no green for the hole."""


class GolfCourseBody(BaseModel):
    """A course near the point: packages/shared-types/fixtures/
    golf-courses.json."""

    id: str
    """OpenStreetMap's: `way/123` or `relation/45`."""
    name: str | None = None
    distance_m: float
    """From the point to the course; 0 inside it."""
    holes: list[GolfCourseHoleBody]
    """By number; those with a number from 1 to 18 and a par alone."""


class GolfCoursesBody(BaseModel):
    courses: list[GolfCourseBody]


# --- The geometry, in metres on a plane ---


def _points(element: dict[str, Any]) -> list[LatLon]:
    """A way's points, or the points of a relation's outer ways."""
    if element.get("type") == "way":
        nodes = element.get("geometry") or []
    else:
        nodes = [
            node
            for member in element.get("members") or []
            if member.get("role") in ("outer", "")
            for node in member.get("geometry") or []
        ]
    found = []
    for node in nodes:
        try:
            found.append((float(node["lat"]), float(node["lon"])))
        except (KeyError, TypeError, ValueError):
            continue
    return found


def _plane(origin: LatLon, points: Sequence[LatLon]) -> list[tuple[float, float]]:
    return [latlon_to_local(origin, point) for point in points]


def _area(origin: LatLon, points: Sequence[LatLon]) -> Polygon | None:
    if len(points) < 3:
        return None
    shape = Polygon(_plane(origin, points))
    if not shape.is_valid:
        shape = shape.buffer(0)
    if not isinstance(shape, Polygon) or shape.area <= 0:
        return None
    return shape


def _latlon(origin: LatLon, x: float, y: float) -> tuple[float, float]:
    lat, lon = local_to_latlon(origin, x, y)
    return round(lat, 7), round(lon, 7)


def green_points(
    origin: LatLon, hole: Sequence[LatLon], green: Sequence[LatLon]
) -> dict[str, list[float]] | None:
    """Front, middle and back of `green` for the hole drawn as `hole` (from
    the tee to the green): the middle inside the green, front and back
    where the hole's last stretch, through the middle, goes in and out of
    it. None for a green that is no area, or larger than any green."""
    shape = _area(origin, green)
    if shape is None or len(hole) < 2:
        return None
    minx, miny, maxx, maxy = shape.bounds
    if max(maxx - minx, maxy - miny) > GREEN_MAX_M:
        return None
    middle = shape.centroid
    if not shape.contains(middle):
        middle = shape.representative_point()
    line = _plane(origin, hole)
    (x0, y0), (x1, y1) = line[-2], line[-1]
    length = math.hypot(x1 - x0, y1 - y0)
    if length <= 0:
        return None
    dx, dy = (x1 - x0) / length, (y1 - y0) / length
    reach = GREEN_MAX_M * 2
    across = LineString(
        [
            (middle.x - dx * reach, middle.y - dy * reach),
            (middle.x + dx * reach, middle.y + dy * reach),
        ]
    ).intersection(shape)
    ends = _ends(across)
    if not ends:
        return None
    along = sorted(
        ends, key=lambda xy: (xy[0] - middle.x) * dx + (xy[1] - middle.y) * dy
    )
    front, back = along[0], along[-1]
    return {
        "front": list(_latlon(origin, *front)),
        "middle": list(_latlon(origin, middle.x, middle.y)),
        "back": list(_latlon(origin, *back)),
    }


def _ends(geometry: BaseGeometry) -> list[tuple[float, float]]:
    """The ends of the pieces of a line cut by an area."""
    if geometry.is_empty:
        return []
    pieces = getattr(geometry, "geoms", [geometry])
    ends = []
    for piece in pieces:
        coords = list(getattr(piece, "coords", []))
        if coords:
            ends.extend([coords[0], coords[-1]])
    return [(float(x), float(y)) for x, y in ends]


def _number(tags: dict[str, Any], name: str, low: int, high: int) -> int | None:
    try:
        value = int(str(tags.get(name, "")).strip())
    except ValueError:
        return None
    return value if low <= value <= high else None


def courses_of(elements: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    """The courses of an answer of Overpass, as the cell keeps them: each
    with its outline (simplified), its holes and their greens."""
    courses: list[tuple[dict[str, Any], Polygon, LatLon]] = []
    holes: list[tuple[int, int, list[LatLon]]] = []
    greens: list[list[LatLon]] = []
    for element in elements:
        tags = element.get("tags") or {}
        points = _points(element)
        if tags.get("leisure") == "golf_course" and points:
            origin = points[0]
            shape = _area(origin, points)
            if shape is not None:
                courses.append((element, shape, origin))
        elif tags.get("golf") == "hole" and element.get("type") == "way":
            number = _number(tags, "ref", 1, MAX_HOLES)
            par = _number(tags, "par", MIN_PAR, MAX_PAR)
            if number is not None and par is not None and len(points) >= 2:
                holes.append((number, par, points))
        elif tags.get("golf") == "green" and len(points) >= 3:
            greens.append(points)
    kept = []
    for element, shape, origin in courses:
        own: dict[int, dict[str, Any]] = {}
        for number, par, line in holes:
            middle = LineString(_plane(origin, line)).interpolate(0.5, normalized=True)
            if number in own or shape.distance(middle) > HOLE_SLACK_M:
                continue
            own[number] = {"number": number, "par": par, "green": _green(line, greens)}
        outline = shape.simplify(OUTLINE_TOLERANCE_M)
        ring = list(getattr(outline, "exterior", shape.exterior).coords)
        if len(ring) > OUTLINE_MAX_POINTS:
            ring = list(shape.convex_hull.exterior.coords)[:OUTLINE_MAX_POINTS]
        name = str((element.get("tags") or {}).get("name", "")).strip()[:MAX_NAME]
        course_id = f"{element.get('type')}/{element.get('id')}"
        if not re.fullmatch(OSM_ID_PATTERN, course_id):
            continue
        kept.append(
            {
                "id": course_id,
                "name": name or None,
                "outline": [list(_latlon(origin, x, y)) for x, y in ring],
                "holes": [own[number] for number in sorted(own)],
            }
        )
    return kept


def _green(
    line: Sequence[LatLon], greens: Sequence[Sequence[LatLon]]
) -> dict[str, list[float]] | None:
    """The green of the hole drawn as `line`: the one holding its end, or
    the nearest within GREEN_SLACK_M."""
    end = line[-1]
    best: tuple[float, Sequence[LatLon]] | None = None
    for green in greens:
        shape = _area(end, green)
        if shape is None:
            continue
        away = shape.distance(Point(0.0, 0.0))
        if away <= GREEN_SLACK_M and (best is None or away < best[0]):
            best = (away, green)
    return None if best is None else green_points(end, line, best[1])


def distance_m(point: LatLon, outline: Sequence[LatLon]) -> float:
    """From `point` to the course; 0 inside it."""
    shape = _area(point, outline)
    if shape is None:
        return math.inf
    return float(shape.distance(Point(0.0, 0.0)))


# --- The cells ---


def rounded(point: LatLon) -> LatLon:
    lat, lon = point
    return round(lat, ROUND_DECIMALS), round(lon, ROUND_DECIMALS)


def cell_box(cell: Cell, margin_m: float = NEAR_M) -> tuple[float, float, float, float]:
    """South, west, north, east of the cell with `margin_m` around it: every
    course within NEAR_M of a point of the cell touches it."""
    i, j = cell
    south, west = i * CELL_DEG, j * CELL_DEG
    north, east = south + CELL_DEG, west + CELL_DEG
    lat_margin = margin_m / DEGREE_M
    widest = max(abs(south), abs(north))
    lon_margin = margin_m / (DEGREE_M * max(math.cos(math.radians(widest)), 0.01))
    return (
        round(south - lat_margin, 5),
        round(west - lon_margin, 5),
        round(north + lat_margin, 5),
        round(east + lon_margin, 5),
    )


def query_of(cell: Cell) -> str:
    box = ",".join(f"{value:.5f}" for value in cell_box(cell))
    wide = ",".join(f"{value:.5f}" for value in cell_box(cell, HOLES_MARGIN_M))
    return QUERY.format(
        timeout=OVERPASS_TIMEOUT_S, maxsize=MAX_ANSWER_BYTES, box=box, wide=wide
    )


def overpass(
    query: str,
    clock: Callable[[], float] = time.monotonic,
    budget: OverpassBudget = BUDGET,
) -> dict[str, Any]:
    """One request to the Overpass server the API uses, with its
    User-Agent, waiting WAIT_S at most and reading MAX_ANSWER_BYTES; a 429
    or a 504 stops the process's requests a while."""
    import osmnx as ox

    request = urllib.request.Request(
        f"{ox.settings.overpass_url.rstrip('/')}/interpreter",
        data=urllib.parse.urlencode({"data": query}).encode(),
        headers={"User-Agent": ox.settings.http_user_agent},
    )
    try:
        with urllib.request.urlopen(request, timeout=WAIT_S) as answer:
            raw = read_whole(answer, clock)
        result: dict[str, Any] = json.loads(raw)
    except urllib.error.HTTPError as exc:
        budget.answered(exc.code)
        raise CoursesUnavailable(f"HTTP {exc.code}") from exc
    except (OSError, ValueError, RecursionError) as exc:
        raise CoursesUnavailable(type(exc).__name__) from exc
    if not isinstance(result, dict):
        raise CoursesUnavailable("Overpass's answer is not an object")
    return result


def read_whole(answer: Any, clock: Callable[[], float] = time.monotonic) -> bytes:
    """Overpass's answer, MAX_ANSWER_BYTES at most, read within WAIT_S in
    all (the socket's timeout counts each read alone, and an answer
    trickling in would hold the lock)."""
    deadline = clock() + WAIT_S
    chunks: list[bytes] = []
    size = 0
    while True:
        if clock() > deadline:
            raise CoursesUnavailable("Overpass answered too slowly")
        chunk = answer.read(READ_CHUNK_BYTES)
        if not chunk:
            return b"".join(chunks)
        size += len(chunk)
        if size > MAX_ANSWER_BYTES:
            raise CoursesUnavailable("Overpass's answer is too long")
        chunks.append(chunk)


# One request to Overpass at a time, for every cell; the cells not answered.
_asking = threading.Lock()
_misses = Misses()


@dataclass
class GolfCourses:
    """The golf courses, kept by cell in `folder`."""

    folder: Path
    now: Callable[[], datetime]
    fetch: Fetch = overpass
    misses: Misses = field(default_factory=lambda: _misses)
    lock: threading.Lock = field(default_factory=lambda: _asking)
    lock_wait_s: float = LOCK_WAIT_S
    budget: OverpassBudget = field(default_factory=lambda: BUDGET)

    def __post_init__(self) -> None:
        # The real request reports a 429 or 504 to this budget, the one
        # `_cell` takes from.
        if self.fetch is overpass:
            self.fetch = functools.partial(overpass, budget=self.budget)

    def path(self, cell: Cell) -> Path:
        return self.folder / f"{cell[0]}_{cell[1]}.json"

    def _kept(self, cell: Cell) -> list[dict[str, Any]] | None:
        try:
            kept = json.loads(self.path(cell).read_text(encoding="utf-8"))
            fetched = datetime.fromisoformat(kept["fetched_at"])
            courses: list[dict[str, Any]] = kept["courses"]
        except (OSError, ValueError, KeyError, TypeError):
            return None
        if self.now() - fetched > timedelta(days=KEEP_DAYS):
            return None
        return courses

    def _cell(self, cell: Cell) -> list[dict[str, Any]]:
        kept = self._kept(cell)
        if kept is not None:
            return kept
        if self.misses.recent(cell):
            raise CoursesUnavailable("a cell not answered a moment ago")
        if not self.lock.acquire(timeout=self.lock_wait_s):
            raise CoursesUnavailable("another request is asking Overpass")
        try:
            # Another request may have asked for it while this one waited.
            kept = self._kept(cell)
            if kept is not None:
                return kept
            if self.misses.recent(cell):
                raise CoursesUnavailable("a cell not answered a moment ago")
            if not self.budget.take():
                # Not the cell's fault: it is not left alone for it.
                raise CoursesUnavailable("no budget left for Overpass")
            try:
                courses = self._asked(cell)
            except CoursesUnavailable:
                self.misses.remember(cell)
                raise
            except Exception as exc:
                # Odd elements, a full disk…: no 500 that would ask
                # Overpass again at the next request.
                self.misses.remember(cell)
                raise CoursesUnavailable(type(exc).__name__) from exc
            # The count alone: neither the point nor the cell.
            log.info("golf courses: a cell asked, %d found", len(courses))
            return courses
        finally:
            self.lock.release()

    def _asked(self, cell: Cell) -> list[dict[str, Any]]:
        """Overpass's courses of `cell`, written to the disk."""
        answer = self.fetch(query_of(cell))
        elements = answer.get("elements")
        if not isinstance(elements, list):
            raise CoursesUnavailable("no elements in Overpass's answer")
        if "runtime error" in str(answer.get("remark", "")):
            # Out of time or of memory: the elements are not all there.
            raise CoursesUnavailable("Overpass ran out of time or memory")
        courses = courses_of(elements)
        day = self.now().replace(hour=0, minute=0, second=0, microsecond=0)
        self.folder.mkdir(parents=True, exist_ok=True)
        self.sweep()
        path = self.path(cell)
        partial = path.with_suffix(".part")
        partial.write_text(
            json.dumps({"fetched_at": day.isoformat(), "courses": courses}),
            encoding="utf-8",
        )
        os.utime(partial, (day.timestamp(), day.timestamp()))
        os.replace(partial, path)
        return courses

    def sweep(self) -> int:
        """Deletes the cells written more than KEEP_DAYS ago (and any
        file left half written): the answer stays KEEP_DAYS, as the
        privacy policy says. How many were deleted."""
        oldest = (self.now() - timedelta(days=KEEP_DAYS)).timestamp()
        gone = 0
        for path in [*self.folder.glob("*.json"), *self.folder.glob("*.part")]:
            try:
                if path.stat().st_mtime < oldest:
                    path.unlink()
                    gone += 1
            except FileNotFoundError:
                continue
        return gone

    def near(self, point: LatLon) -> GolfCoursesBody:
        """The courses within NEAR_M of `point` (rounded first), the
        nearest first, MAX_COURSES at most."""
        point = rounded(point)
        found = []
        for course in self._cell(cell_of(point)):
            outline = [(float(lat), float(lon)) for lat, lon in course["outline"]]
            away = distance_m(point, outline)
            if away > NEAR_M:
                continue
            found.append(
                GolfCourseBody(
                    id=course["id"],
                    name=course["name"],
                    distance_m=round(away, 1),
                    holes=[
                        GolfCourseHoleBody.model_validate(hole)
                        for hole in course["holes"][:MAX_HOLES]
                    ],
                )
            )
        found.sort(key=lambda course: (course.distance_m, course.id))
        return GolfCoursesBody(courses=found[:MAX_COURSES])


def golf_courses_dependency(
    request: Request,
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> GolfCourses:
    """In the cache's folder, on the accounts' clock."""
    folder = getattr(request.app.state, "golf_course_dir", DEFAULT_FOLDER)
    return GolfCourses(Path(folder), accounts.now)


def golf_courses_near(courses: GolfCourses, point: LatLon) -> GolfCoursesBody:
    try:
        return courses.near(point)
    except CoursesUnavailable as exc:
        log.warning("golf courses: Overpass did not answer: %s", exc)
        raise AccountError(503, "map_data_unavailable", NO_OVERPASS) from None


Near = Annotated[GolfCourses, Depends(golf_courses_dependency)]
Me = Annotated[UserBody, Depends(current_user)]


def golf_course_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)
    # Signed in only, LOOKS_PER_MINUTE an account, as the pitches.
    looks = RateLimiter(LOOKS_PER_MINUTE)

    @router.get(
        "/golf-courses",
        responses={429: {"model": ErrorBody}, 503: {"model": ErrorBody}},
    )
    def near_golf_courses(
        lat: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
        lon: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
        courses: Near,
        user: Me,
    ) -> GolfCoursesBody:
        wait = looks.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_LOOKS, math.ceil(wait)
            )
        return golf_courses_near(courses, (lat, lon))

    return router
