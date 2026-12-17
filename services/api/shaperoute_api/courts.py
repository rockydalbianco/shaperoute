"""The courts of basketball, tennis and padel near a point, from
OpenStreetMap (TASK-552 part J1, ADR-0436, part 0 choice 7; docs/API.md,
«Courts»).

At the end of a match of basketball or tennis the app draws where the
player was on half the court, as a few large zones (part J). GET
/courts?lat=&lon=&sport= gives the courts of OpenStreetMap within NEAR_M of
the point (`leisure=pitch` with `sport=basketball`, `tennis` or `padel`),
the nearest first, each as the rectangle that holds its outline: four
corners, the long side first. Padel is asked too, though no map is drawn
for it today: one query a cell holds the three sports.

As the golf courses (golf_courses.py) and the football pitches
(pitches.py), whose helpers this module uses without changing them:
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
  MAX_ANSWER_BYTES, within WAIT_S; the process's budget of requests to
  Overpass (overpass_budget.py) holds, and a 429 or 504 from Overpass
  stops every request a while; 503 `map_data_unavailable` when there is
  no answer, and the app asks for two taps on the corners;
- an account asks LOOKS_PER_MINUTE times a minute at most, then 429; an
  answer holds MAX_COURTS courts at most.

The folder is `data/cache/courts/` under the API's working folder, on the
server the cache's volume (/app/data/cache).
"""

from __future__ import annotations

import functools
import json
import logging
import math
import os
import re
import threading
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Annotated, Any, Literal, get_args

import numpy as np
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel
from route_engine.geo import latlon_to_local, local_to_latlon
from shapely.geometry import MultiPoint, Polygon

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.golf_courses import (
    MAX_ANSWER_BYTES,
    CoursesUnavailable,
    read_whole,
    rounded,
)
from shaperoute_api.golf_rounds import OSM_ID_PATTERN
from shaperoute_api.overpass_budget import BUDGET, OverpassBudget
from shaperoute_api.pitches import (
    KEEP_DAYS,
    LOCK_WAIT_S,
    LOOKS_PER_MINUTE,
    NEAR_M,
    OVERPASS_TIMEOUT_S,
    WAIT_S,
    Misses,
    cell_box,
    cell_of,
    distance_m,
    sides_m,
)
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

LatLon = tuple[float, float]
Cell = tuple[int, int]
CourtSport = Literal["basketball", "tennis", "padel"]
COURT_SPORTS: tuple[str, ...] = get_args(CourtSport)

# The sides a court can have: a padel court is 20 by 10 m, a tennis court
# 23.77 by 10.97 (doubles), a basketball court 28 by 15, each drawn with
# some room around it. A ground of several courts drawn as one is larger,
# and left out.
COURT_SIDE_MIN_M = 8.0
COURT_SIDE_MAX_M = 45.0
# A tennis club can have many courts side by side.
MAX_COURTS = 20

DEFAULT_FOLDER = Path("data/cache/courts")

NO_OVERPASS = "OpenStreetMap does not answer: tap two corners of the court."
TOO_MANY_LOOKS = "Too many courts asked: tap two corners of the court."

QUERY = (
    "[out:json][timeout:{timeout}][maxsize:{maxsize}];"
    '(way["leisure"="pitch"]["sport"~"(^|;) *(basketball|tennis|padel) *(;|$)"]({box});'
    'relation["leisure"="pitch"]["sport"~"(^|;) *(basketball|tennis|padel) *(;|$)"]'
    "({box}););"
    "out tags geom;"
)

Fetch = Callable[[str], dict[str, Any]]


class CourtsUnavailable(Exception):
    """Overpass did not answer, or not with its JSON, or may not be asked
    now."""


class CourtBody(BaseModel):
    """A court near the point: packages/shared-types/fixtures/courts.json."""

    id: str
    """OpenStreetMap's: `way/123` or `relation/45`."""
    sport: CourtSport
    corners: list[tuple[float, float]]
    """Four (lat, lon), around the rectangle; the first side the long one."""
    length_m: float
    width_m: float
    distance_m: float
    """From the point to the court; 0 inside it."""


class CourtsBody(BaseModel):
    courts: list[CourtBody]


# --- The geometry, in metres on a plane ---


def rectangle_of(points: Sequence[LatLon]) -> list[LatLon] | None:
    """The smallest rectangle around an outline, as four (lat, lon) with
    the long side first; none for an outline of no area or of a size no
    court has."""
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
    if not (COURT_SIDE_MIN_M <= short and long <= COURT_SIDE_MAX_M):
        return None
    corners = []
    for x, y in ring:
        lat, lon = local_to_latlon(origin, x, y)
        corners.append((round(lat, 7), round(lon, 7)))
    return corners


def sports_of(tags: dict[str, Any]) -> list[str]:
    """The court sports a pitch is tagged with, in COURT_SPORTS's order."""
    said = {value.strip() for value in str(tags.get("sport", "")).split(";")}
    return [sport for sport in COURT_SPORTS if sport in said]


def _outline(element: dict[str, Any]) -> list[LatLon]:
    """A way's points, or the points of a relation's outer ways; a node
    without numbers is left out."""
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
            lat, lon = float(node["lat"]), float(node["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        if math.isfinite(lat) and math.isfinite(lon):
            found.append((lat, lon))
    return found


def courts_of(elements: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
    """The courts of an answer of Overpass, as the cell keeps them."""
    found = []
    for element in elements:
        sports = sports_of(element.get("tags") or {})
        court_id = f"{element.get('type')}/{element.get('id')}"
        if not sports or not re.fullmatch(OSM_ID_PATTERN, court_id):
            continue
        corners = rectangle_of(_outline(element))
        if corners is None:
            continue
        found.append({"id": court_id, "sports": sports, "corners": corners})
    return found


# --- The cells ---


def query_of(cell: Cell) -> str:
    box = ",".join(f"{value:.5f}" for value in cell_box(cell))
    return QUERY.format(timeout=OVERPASS_TIMEOUT_S, maxsize=MAX_ANSWER_BYTES, box=box)


def overpass(query: str, budget: OverpassBudget = BUDGET) -> dict[str, Any]:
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
            raw = read_whole(answer)
        result: dict[str, Any] = json.loads(raw)
    except urllib.error.HTTPError as exc:
        budget.answered(exc.code)
        raise CourtsUnavailable(f"HTTP {exc.code}") from exc
    except CoursesUnavailable as exc:
        raise CourtsUnavailable(str(exc)) from exc
    except (OSError, ValueError, RecursionError) as exc:
        raise CourtsUnavailable(type(exc).__name__) from exc
    if not isinstance(result, dict):
        raise CourtsUnavailable("Overpass's answer is not an object")
    return result


# One request to Overpass at a time, for every cell; the cells not answered.
_asking = threading.Lock()
_misses = Misses()


@dataclass
class Courts:
    """The courts, kept by cell in `folder`."""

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
            courts: list[dict[str, Any]] = kept["courts"]
        except (OSError, ValueError, KeyError, TypeError):
            return None
        if self.now() - fetched > timedelta(days=KEEP_DAYS):
            return None
        return courts

    def _cell(self, cell: Cell) -> list[dict[str, Any]]:
        kept = self._kept(cell)
        if kept is not None:
            return kept
        if self.misses.recent(cell):
            raise CourtsUnavailable("a cell not answered a moment ago")
        if not self.lock.acquire(timeout=self.lock_wait_s):
            raise CourtsUnavailable("another request is asking Overpass")
        try:
            # Another request may have asked for it while this one waited.
            kept = self._kept(cell)
            if kept is not None:
                return kept
            if self.misses.recent(cell):
                raise CourtsUnavailable("a cell not answered a moment ago")
            if not self.budget.take():
                # Not the cell's fault: it is not left alone for it.
                raise CourtsUnavailable("no budget left for Overpass")
            try:
                courts = self._asked(cell)
            except CourtsUnavailable:
                self.misses.remember(cell)
                raise
            except Exception as exc:
                # Odd elements, a full disk…: no 500 that would ask
                # Overpass again at the next request.
                self.misses.remember(cell)
                raise CourtsUnavailable(type(exc).__name__) from exc
            # The count alone: neither the point nor the cell.
            log.info("courts: a cell asked, %d found", len(courts))
            return courts
        finally:
            self.lock.release()

    def _asked(self, cell: Cell) -> list[dict[str, Any]]:
        """Overpass's courts of `cell`, written to the disk."""
        answer = self.fetch(query_of(cell))
        elements = answer.get("elements")
        if not isinstance(elements, list):
            raise CourtsUnavailable("no elements in Overpass's answer")
        if "runtime error" in str(answer.get("remark", "")):
            # Out of time or of memory: the elements are not all there.
            raise CourtsUnavailable("Overpass ran out of time or memory")
        courts = courts_of(elements)
        day = self.now().replace(hour=0, minute=0, second=0, microsecond=0)
        self.folder.mkdir(parents=True, exist_ok=True)
        self.sweep()
        path = self.path(cell)
        partial = path.with_suffix(".part")
        partial.write_text(
            json.dumps({"fetched_at": day.isoformat(), "courts": courts}),
            encoding="utf-8",
        )
        os.utime(partial, (day.timestamp(), day.timestamp()))
        os.replace(partial, path)
        return courts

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

    def near(self, point: LatLon, sport: str) -> CourtsBody:
        """The courts of `sport` within NEAR_M of `point` (rounded first),
        the nearest first, MAX_COURTS at most."""
        point = rounded(point)
        found = []
        for court in self._cell(cell_of(point)):
            if sport not in court["sports"]:
                continue
            corners = [(float(lat), float(lon)) for lat, lon in court["corners"]]
            away = distance_m(point, corners)
            if away > NEAR_M:
                continue
            length, width = sides_m(corners)
            found.append(
                CourtBody(
                    id=court["id"],
                    sport=sport,  # type: ignore[arg-type]
                    corners=corners,
                    length_m=round(length, 1),
                    width_m=round(width, 1),
                    distance_m=round(away, 1),
                )
            )
        found.sort(key=lambda court: (court.distance_m, court.id))
        return CourtsBody(courts=found[:MAX_COURTS])


def courts_dependency(
    request: Request,
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> Courts:
    """In the cache's folder, on the accounts' clock."""
    folder = getattr(request.app.state, "court_dir", DEFAULT_FOLDER)
    return Courts(Path(folder), accounts.now)


def courts_near(courts: Courts, point: LatLon, sport: str) -> CourtsBody:
    try:
        return courts.near(point, sport)
    except CourtsUnavailable as exc:
        log.warning("courts: Overpass did not answer: %s", exc)
        raise AccountError(503, "map_data_unavailable", NO_OVERPASS) from None


Near = Annotated[Courts, Depends(courts_dependency)]
Me = Annotated[UserBody, Depends(current_user)]


def court_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)
    # Signed in only, LOOKS_PER_MINUTE an account, as the pitches.
    looks = RateLimiter(LOOKS_PER_MINUTE)

    @router.get(
        "/courts",
        responses={429: {"model": ErrorBody}, 503: {"model": ErrorBody}},
    )
    def near_courts(
        lat: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
        lon: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
        sport: CourtSport,
        courts: Near,
        user: Me,
    ) -> CourtsBody:
        wait = looks.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_LOOKS, math.ceil(wait)
            )
        return courts_near(courts, (lat, lon), sport)

    return router
