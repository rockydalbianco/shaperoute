"""The football pitches near a point, from OpenStreetMap (TASK-552 part B5a,
ADR-0436, part 0 choice 7; docs/API.md, «Pitches»).

At the end of a match the app draws the track on its pitch, as a heat map.
GET /pitches?lat=&lon= gives the pitches of OpenStreetMap within NEAR_M of
the point (`leisure=pitch` with `sport=soccer` or `futsal`), the nearest
first, each as the rectangle that holds its outline: four corners, the long
side first. The phone never asks Overpass itself.

Overpass is asked once a cell of the map, never once a person: a cell is
CELL_DEG of latitude by CELL_DEG of longitude (about 1.1 km by 0.8 km in
Italy), asked with a margin of NEAR_M around it, and its answer is kept on
disk for KEEP_DAYS, an empty one too, then deleted (each write sweeps the
files older than KEEP_DAYS, as the privacy policy promises); its time is
the day alone, so it cannot be matched with an access log line. An answer
with a «runtime error» remark (Overpass out of time or of memory, which
then sends no elements) is no answer and is not kept. The query holds
the cell and nothing else: no one's point, no one's name. One request at a
time, with a short time limit; when Overpass does not answer, 503 and
nothing is kept: the app asks for two taps on the corners instead (part
B5c).

The limits (part B8, from the scan of 2026-12-05):
- a request waits for the one asking Overpass LOCK_WAIT_S at most, then
  503, and no longer holds a thread of the API for every cell in the queue;
- a cell Overpass did not answer for is not asked again for MISS_KEEP_S:
  503 at once, so an Overpass that is down is not asked at every request;
- an account asks LOOKS_PER_MINUTE times a minute at most, then 429
  (`RateLimiter` of access.py, in matches.py where the route is);
- the process's budget of requests to Overpass (overpass_budget.py, shared
  with the courts and the golf courses, TASK-552 part C5) holds for a cell
  not kept: a cell on disk is answered as before, without taking from it;
  with no budget left, 503 and the cell is not left alone for it. A 429 or
  504 of Overpass stops every module's requests a while.

The folder is `data/cache/pitches/` under the API's working folder, on the
server the cache's volume (/app/data/cache); a cell's file is a few
kilobytes.
"""

from __future__ import annotations

import functools
import json
import logging
import math
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Annotated, Any, Literal

import numpy as np
from fastapi import Depends, Request
from pydantic import BaseModel
from route_engine.geo import latlon_to_local, local_to_latlon
from shapely.geometry import MultiPoint, Point, Polygon

from shaperoute_api.accounts import AccountError, Accounts, accounts_of
from shaperoute_api.overpass_budget import BUDGET, OverpassBudget

log = logging.getLogger(__name__)

LatLon = tuple[float, float]
PitchSport = Literal["soccer", "futsal"]
PITCH_SPORTS: tuple[str, ...] = ("soccer", "futsal")

NEAR_M = 400.0
CELL_DEG = 0.01
KEEP_DAYS = 30
# Overpass's own limit, and how long the API waits for its answer.
OVERPASS_TIMEOUT_S = 10
WAIT_S = 15.0
# How long a request waits for another one asking Overpass, how long a cell
# Overpass did not answer for is left alone, and how often an account asks.
LOCK_WAIT_S = 5.0
MISS_KEEP_S = 300.0
LOOKS_PER_MINUTE = 10
# The sides a pitch of football or five-a-side can have: a futsal court is
# 25–42 m by 16–25, a pitch of eleven up to 120 by 90. A sports ground
# drawn as one pitch is larger, and left out.
PITCH_SIDE_MIN_M = 15.0
PITCH_SIDE_MAX_M = 130.0

DEFAULT_FOLDER = Path("data/cache/pitches")
DEGREE_M = 111_320.0

NO_OVERPASS = "OpenStreetMap does not answer: tap two corners of the pitch."
TOO_MANY_LOOKS = "Too many pitches asked: tap two corners of the pitch."

QUERY = (
    "[out:json][timeout:{timeout}];"
    '(way["leisure"="pitch"]["sport"~"(^|;)(soccer|futsal)(;|$)"]({box});'
    'relation["leisure"="pitch"]["sport"~"(^|;)(soccer|futsal)(;|$)"]({box}););'
    "out tags geom;"
)

Fetch = Callable[[str], dict[str, Any]]


class PitchesUnavailable(Exception):
    """Overpass did not answer, or not with its JSON."""


class PitchBody(BaseModel):
    """A pitch near the point: packages/shared-types/fixtures/pitches.json."""

    id: str
    """OpenStreetMap's: `way/123` or `relation/45`."""
    sport: PitchSport
    corners: list[tuple[float, float]]
    """Four (lat, lon), around the rectangle; the first side the long one."""
    length_m: float
    width_m: float
    distance_m: float
    """From the point to the pitch; 0 inside it."""


class PitchesBody(BaseModel):
    pitches: list[PitchBody]


# --- The geometry, in metres on a plane ---


def sides_m(corners: Sequence[LatLon]) -> tuple[float, float]:
    """The first two sides of four corners, in metres."""
    origin = corners[0]
    xy = [latlon_to_local(origin, corner) for corner in corners]
    return math.dist(xy[0], xy[1]), math.dist(xy[1], xy[2])


def rectangle_of(points: Sequence[LatLon]) -> list[LatLon] | None:
    """The smallest rectangle around an outline, as four (lat, lon) with the
    long side first; none for an outline of no area or of a size no pitch
    has."""
    if len(points) < 3:
        return None
    origin = points[0]
    xy = [latlon_to_local(origin, point) for point in points]
    # GEOS divides by an edge's length on a box already square to the axes:
    # the answer is right, the warning is noise.
    with np.errstate(divide="ignore", invalid="ignore"):
        box = MultiPoint(xy).minimum_rotated_rectangle
    if not isinstance(box, Polygon) or box.area <= 0:
        return None
    ring = list(box.exterior.coords)[:4]
    if math.dist(ring[0], ring[1]) < math.dist(ring[1], ring[2]):
        ring = ring[1:] + ring[:1]
    long, short = math.dist(ring[0], ring[1]), math.dist(ring[1], ring[2])
    if not (PITCH_SIDE_MIN_M <= short and long <= PITCH_SIDE_MAX_M):
        return None
    corners = []
    for x, y in ring:
        lat, lon = local_to_latlon(origin, x, y)
        corners.append((round(lat, 7), round(lon, 7)))
    return corners


def distance_m(point: LatLon, corners: Sequence[LatLon]) -> float:
    """From `point` to the rectangle; 0 inside it."""
    xy = [latlon_to_local(point, corner) for corner in corners]
    return float(Polygon(xy).distance(Point(0.0, 0.0)))


def _sport(tags: dict[str, str]) -> str | None:
    said = [value.strip() for value in tags.get("sport", "").split(";")]
    return next((sport for sport in PITCH_SPORTS if sport in said), None)


def _outline(element: dict[str, Any]) -> list[LatLon]:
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
    return [(float(node["lat"]), float(node["lon"])) for node in nodes]


def pitches_of(elements: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    """The pitches of an answer of Overpass, as the cell keeps them."""
    found = []
    for element in elements:
        sport = _sport(element.get("tags") or {})
        corners = rectangle_of(_outline(element))
        if sport is None or corners is None:
            continue
        found.append(
            {
                "id": f"{element['type']}/{element['id']}",
                "sport": sport,
                "corners": corners,
            }
        )
    return found


# --- The cells ---


def cell_of(point: LatLon) -> tuple[int, int]:
    lat, lon = point
    return math.floor(lat / CELL_DEG), math.floor(lon / CELL_DEG)


def cell_box(cell: tuple[int, int]) -> tuple[float, float, float, float]:
    """South, west, north, east of the cell with NEAR_M around it: every
    pitch within NEAR_M of a point of the cell touches it."""
    i, j = cell
    south, west = i * CELL_DEG, j * CELL_DEG
    north, east = south + CELL_DEG, west + CELL_DEG
    lat_margin = NEAR_M / DEGREE_M
    widest = max(abs(south), abs(north))
    lon_margin = NEAR_M / (DEGREE_M * max(math.cos(math.radians(widest)), 0.01))
    return (
        round(south - lat_margin, 5),
        round(west - lon_margin, 5),
        round(north + lat_margin, 5),
        round(east + lon_margin, 5),
    )


def query_of(cell: tuple[int, int]) -> str:
    box = ",".join(f"{value:.5f}" for value in cell_box(cell))
    return QUERY.format(timeout=OVERPASS_TIMEOUT_S, box=box)


def overpass(query: str, budget: OverpassBudget = BUDGET) -> dict[str, Any]:
    """One request to the Overpass server the API uses, with its
    User-Agent, waiting WAIT_S at most; a 429 or a 504 stops the process's
    requests a while."""
    import osmnx as ox

    request = urllib.request.Request(
        f"{ox.settings.overpass_url.rstrip('/')}/interpreter",
        data=urllib.parse.urlencode({"data": query}).encode(),
        headers={"User-Agent": ox.settings.http_user_agent},
    )
    try:
        with urllib.request.urlopen(request, timeout=WAIT_S) as answer:
            result: dict[str, Any] = json.load(answer)
    except urllib.error.HTTPError as exc:
        budget.answered(exc.code)
        raise PitchesUnavailable(f"HTTP {exc.code}") from exc
    except (OSError, ValueError) as exc:
        raise PitchesUnavailable(str(exc)) from exc
    return result


# One request to Overpass at a time, for every cell.
_asking = threading.Lock()


class Misses:
    """The cells Overpass did not answer for, each until MISS_KEEP_S after:
    kept in memory, for every request of the API's process."""

    def __init__(
        self,
        keep_s: float = MISS_KEEP_S,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._keep_s = keep_s
        self._clock = clock
        self._until: dict[tuple[int, int], float] = {}
        self._lock = threading.Lock()

    def recent(self, cell: tuple[int, int]) -> bool:
        with self._lock:
            return self._until.get(cell, 0.0) > self._clock()

    def remember(self, cell: tuple[int, int]) -> None:
        now = self._clock()
        with self._lock:
            # Forget the cells whose time is over, so the dict does not grow.
            for old in [c for c, until in self._until.items() if until <= now]:
                del self._until[old]
            self._until[cell] = now + self._keep_s


_misses = Misses()


@dataclass
class Pitches:
    """The pitches, kept by cell in `folder`."""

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

    def path(self, cell: tuple[int, int]) -> Path:
        return self.folder / f"{cell[0]}_{cell[1]}.json"

    def _kept(self, cell: tuple[int, int]) -> list[dict[str, Any]] | None:
        try:
            kept = json.loads(self.path(cell).read_text(encoding="utf-8"))
            fetched = datetime.fromisoformat(kept["fetched_at"])
            pitches: list[dict[str, Any]] = kept["pitches"]
        except (OSError, ValueError, KeyError, TypeError):
            return None
        if self.now() - fetched > timedelta(days=KEEP_DAYS):
            return None
        return pitches

    def _cell(self, cell: tuple[int, int]) -> list[dict[str, Any]]:
        kept = self._kept(cell)
        if kept is not None:
            return kept
        if self.misses.recent(cell):
            raise PitchesUnavailable(f"cell {cell} not answered a moment ago")
        if not self.lock.acquire(timeout=self.lock_wait_s):
            raise PitchesUnavailable("another request is asking Overpass")
        try:
            # Another request may have asked for it while this one waited.
            kept = self._kept(cell)
            if kept is not None:
                return kept
            if self.misses.recent(cell):
                raise PitchesUnavailable(f"cell {cell} not answered a moment ago")
            if not self.budget.take():
                # Not the cell's fault: it is not left alone for it.
                raise PitchesUnavailable("no budget left for Overpass")
            try:
                answer = self.fetch(query_of(cell))
                elements = answer.get("elements")
                if not isinstance(elements, list):
                    raise PitchesUnavailable("no elements in Overpass's answer")
                if "runtime error" in str(answer.get("remark", "")):
                    # Out of time or of memory: the elements are not all there.
                    raise PitchesUnavailable("Overpass ran out of time or memory")
            except PitchesUnavailable:
                self.misses.remember(cell)
                raise
            pitches = pitches_of(elements)
            day = self.now().replace(hour=0, minute=0, second=0, microsecond=0)
            self.folder.mkdir(parents=True, exist_ok=True)
            self.sweep()
            path = self.path(cell)
            partial = path.with_suffix(".part")
            partial.write_text(
                json.dumps({"fetched_at": day.isoformat(), "pitches": pitches}),
                encoding="utf-8",
            )
            os.utime(partial, (day.timestamp(), day.timestamp()))
            os.replace(partial, path)
            log.info("pitches: cell %s asked, %d found", cell, len(pitches))
            return pitches
        finally:
            self.lock.release()

    def sweep(self) -> int:
        """Deletes the cells written more than KEEP_DAYS ago (and any file
        left half written): the answer stays KEEP_DAYS, as the privacy
        policy says. How many were deleted."""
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

    def near(self, point: LatLon) -> PitchesBody:
        """The pitches within NEAR_M of `point`, the nearest first."""
        found = []
        for pitch in self._cell(cell_of(point)):
            corners = [(float(lat), float(lon)) for lat, lon in pitch["corners"]]
            away = distance_m(point, corners)
            if away > NEAR_M:
                continue
            length, width = sides_m(corners)
            found.append(
                PitchBody(
                    id=pitch["id"],
                    sport=pitch["sport"],
                    corners=corners,
                    length_m=round(length, 1),
                    width_m=round(width, 1),
                    distance_m=round(away, 1),
                )
            )
        found.sort(key=lambda pitch: (pitch.distance_m, pitch.id))
        return PitchesBody(pitches=found)


def pitches_dependency(
    request: Request,
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> Pitches:
    """In the cache's folder, on the accounts' clock."""
    folder = getattr(request.app.state, "pitch_dir", DEFAULT_FOLDER)
    return Pitches(Path(folder), accounts.now)


def pitches_near(pitches: Pitches, point: LatLon) -> PitchesBody:
    try:
        return pitches.near(point)
    except PitchesUnavailable as exc:
        log.warning("pitches: Overpass did not answer: %s", exc)
        raise AccountError(503, "map_data_unavailable", NO_OVERPASS) from None
