"""A city's examples, drawn once and kept for whoever asks next.

In "Explore" every phone asks the same of a city: a heart, a circle and a
star of 5 km from its centre (exampleRoutes.ts). The engine draws the same
routes each time, some seconds each on the PC and many more on the server,
one after the other. Here a route drawn from a city's centre is kept in a
file, and the same request is answered from it at once, as a job already
done: only the first phone in a city waits.

Only from a city's centre. A request carries where the user is; keeping
every route is the user's choice of ADR-0086, and belongs to TASK-092, in
the database, with the rules on personal data still to write. Until then
the API keeps no one's position (ADR-0085, ADR-0092), and a city's centre is
no one's position. TASK-092 can take this over: RouteJobs calls `put` for
every route that ends, and here the ones from elsewhere are dropped.

The centres are those the API itself gave to GET /cities and GET
/city-suggestions, and a start is one of them when it falls in the same
square of about 10 m (4 decimals, as the app's `cityKey`). A route from
anywhere else is never written, and an image's outline neither.

The same request: the same shape or word, style, distance and activity, the
pen up or not, from the same centre, drawn by the same engine. A route is
drawn again after KEEP_S, for the roads that changed, and at once when the
engine's code is another: its fingerprint is part of the name of the file.

On the water (TASK-246 part B): the points of the app's lists of lakes and
beaches (water_spots.py) are centres too, given when the API starts. A
phone asks the eight shapes of the three points nearest it from the points
themselves, and a point of a list is no one's position. Their routes are in
a folder of their own with a limit of its own: the lists' eight shapes are
many more routes than the cities', and much lighter, and drawing them all
must not push a city's examples out.
"""

from __future__ import annotations

import hashlib
import json
import logging
import threading
import time
from collections.abc import Callable, Iterable
from dataclasses import asdict
from pathlib import Path
from typing import Any

import route_engine
from route_engine.directions import Direction
from route_engine.models import (
    SNOW_ACTIVITIES,
    Landmark,
    RouteRequest,
    RouteResult,
    SwimTurn,
)
from route_engine.words import STYLES

log = logging.getLogger(__name__)

LatLon = tuple[float, float]

# Beside the zones, in the folder the server already keeps (deploy/): a route
# kept is a cache as they are, and their file names never match (`foot_*`).
STORE_FOLDER = "routes"
CENTRES_FILE = "city-centres.txt"
# Inside STORE_FOLDER: the routes from a point on the water.
WATER_FOLDER = "water"
# After this a route is drawn again: the zone may be newer than the route.
KEEP_S = 30 * 24 * 3600.0
# About 100 kB each with its alternatives: 300 MB at most.
MAX_ROUTES = 3000
# About 10 kB each, no alternatives and no directions: eight shapes of
# about 800 points of the lists, with room for more, 100 MB at most.
MAX_WATER_ROUTES = 10_000
# Six centres for each few letters typed (GET /city-suggestions): the oldest
# are forgotten, and found again when someone types that city.
MAX_CENTRES = 50_000
# 4 decimals: 11 m of latitude, the app's `cityKey`.
CELL_DECIMALS = 4
# Files of the engine that draw no route: the way back to a route
# (TASK-314, ADR-0274), the FIT course for a watch (TASK-599, ADR-0465).
# Changing them keeps the routes kept; a test fails when a module of the
# engine imports one.
NOT_ROUTES = frozenset({"way_back.py", "export_fit.py"})
# Files of the engine that draw only swims (TASK-323, ADR-0283): the swims
# kept have a fingerprint of their own, with them, and changing them keeps
# every other route kept. A test fails when a module that draws other routes
# imports one; models.py imports swim_turns.py for a type only.
SWIM_ONLY = frozenset(
    {"shore_names.py", "swim_turns.py", "swim_water.py", "swimming.py"}
)
SWIMMING = "swimming"
# Files of the engine that draw only under sail (TASK-533 G2a, ADR-0448): a
# sailed route kept has a fingerprint of its own, with them, and changing
# them keeps every other route kept, as the swims' (SWIM_ONLY). A test fails
# when a module that draws other routes imports one. activities/sailing.py
# stays in: the register of the activities reads it.
SAIL_ONLY = frozenset({"sail_water.py", "sailing.py"})
SAILING = "sailing"
# Files of the engine that trace only what is never kept (TASK-347,
# ADR-0300): a drawing anchored where the user drew it, and a stroke of one.
# Changing them keeps the routes kept; a test fails when a module that
# draws other routes imports one.
ANCHORED_ONLY = frozenset({"anchored.py", "stroke_match.py"})
# Files of the engine that draw only a drawing paddled on the water
# (TASK-369, ADR-0313), never kept either: changing them keeps the routes
# kept; a test fails when a module that draws other routes imports one.
DRAWN_WATER_ONLY = frozenset({"drawn_water.py"})
# Files of the engine that draw only on the snow (TASK-413, ADR-0342):
# snowshoeing, no route of which is kept yet, and the heights, which only
# the snow reads for now (TASK-347 part G is to read them for every route:
# then they leave this set). Changing them keeps the routes kept; a test
# fails when a module that draws other routes imports one.
SNOW_ONLY = frozenset({"heights.py", "snow.py", "snowshoeing.py"})
# The walk (TASK-371, ADR-0315): the API's own activity, drawn as a run on the
# foot network, so a walk is a run kept. Changing it keeps the routes kept; a
# test fails when a module that draws routes imports it.
WALK_ONLY = frozenset({"walking.py"})
# A small drawing run on a pitch (TASK-552 part I, ADR-0436): placed in the
# pitch's rectangle, never on a network, and not kept yet. Changing them keeps
# the routes kept; a test fails when a module that draws other routes
# imports one.
PITCH_ONLY = frozenset({"numbers.json", "numbers.py", "pitch_shape.py"})
# An engine whose code moved without drawing anything else (TASK-376,
# ADR-0320): its fingerprint and the earlier one it draws the same routes
# as, {moved: earlier}, so the routes kept and the examples stay. A line only
# with its proof in tests/fixtures/same_routes/ (test_same_routes.py: the
# same points for a fixed set of routes), never for a change of behaviour.
# Read in a chain: a later move points at the fingerprint before it.
SAME_ROUTES_AS: dict[str, str] = {
    # TASK-376 B1: the networks and the activities moved to their registers.
    "c9702b94404d": "5b5e026cea9b",  # every route but a swim
    "11647a97e632": "b9d00c37d28d",  # the swims
    "fb16815e3876": "574fbfba41eb",  # the app's paddling examples
    # TASK-395: a trace that draws nothing is passed over, not divided by.
    "e13ded92b52d": "c9702b94404d",  # every route but a swim
    "db4ee081c4a4": "11647a97e632",  # the swims
    # TASK-377: a hike, an activity with no route kept, on a network of its
    # own; every route of before drawn the same (ADR-0321).
    "9be259696402": "e13ded92b52d",  # every route but a swim
    "822413512e24": "db4ee081c4a4",  # the swims
    "05b33f547d79": "fb16815e3876",  # the app's paddling examples
    # TASK-378: an MTB ride on a network of its own, one-way streets and the
    # stretches on foot a property of the network; every route of before
    # drawn the same (ADR-0322).
    "54061c20df45": "9be259696402",  # every route but a swim
    "25b3163837e8": "822413512e24",  # the swims
    "1751ee7eca8a": "05b33f547d79",  # the app's paddling examples
    # TASK-380: a skate on a network of its own, an activity with no route
    # kept; every route of before drawn the same (ADR-0324).
    "66509163156f": "54061c20df45",  # every route but a swim
    "07f13e87d494": "25b3163837e8",  # the swims
    "6b1ca82cd4e3": "1751ee7eca8a",  # the app's paddling examples
    # TASK-413 A1: snowshoeing on the snow, in modules of its own (SNOW_ONLY)
    # and a line of ENGINE_ONLY; every route of before drawn the same
    # (ADR-0342).
    "5e374d843dda": "66509163156f",  # every route but a swim
    "4ad203b6a8ac": "07f13e87d494",  # the swims
    "2bee8b8f1e4f": "6b1ca82cd4e3",  # the app's paddling examples
    # TASK-421: the foot network leaves closed gates and closed ways out
    # (ADR-0349). Runs and walks are drawn anew (no line for them); the
    # swims and the paddling never touch the foot network.
    "17d7608bd912": "4ad203b6a8ac",  # the swims
    "8a62c5877031": "2bee8b8f1e4f",  # the app's paddling examples
    # TASK-418: fourteen new shapes in the catalogue (ADR-0346); every route
    # of before drawn the same.
    "2bca806f467b": "8ab61d8e87f9",  # every route but a swim
    "55b54eea0e14": "17d7608bd912",  # the swims
    "cf585f8fb31b": "8a62c5877031",  # the app's paddling examples
    # TASK-435: plan_nearby tells the start's own plan as soon as it is
    # there (ADR-0361); every route drawn the same.
    "b4967ef32e9a": "2bca806f467b",  # every route but a swim
    "3ce5d60ec0cd": "55b54eea0e14",  # the swims
    # TASK-436: the two tables a search works out once for its graph, made
    # in blocks (ADR-0362); every route of before drawn the same.
    "ca29e58777cb": "b4967ef32e9a",  # every route but a swim
    "c9c2683a72ea": "3ce5d60ec0cd",  # the swims
    "3984555281d5": "cf585f8fb31b",  # the app's paddling examples
    # TASK-413 A2: snowshoeing moves from ENGINE_ONLY to ENGINE_ACTIVITIES,
    # in the contract, and nothing is anchored on the snow (anchored.py);
    # every route of before drawn the same (ADR-0342).
    "427ed1a16a97": "ca29e58777cb",  # every route but a swim
    "d943bfbe8c44": "c9c2683a72ea",  # the swims
    "f54db2ee707d": "3984555281d5",  # the app's paddling examples
    # TASK-414: a wheelchair on a network of its own (networks/wheel.py), the
    # simple shapes only (Activity.shapes); every route of before drawn the
    # same (ADR-0343).
    "e0834d054b6e": "427ed1a16a97",  # every route but a swim
    "1063cc95fea3": "d943bfbe8c44",  # the swims
    "4c549677eefb": "f54db2ee707d",  # the app's paddling examples
    # A zone not cached is downloaded wider, on a grid (network.download_box,
    # Bangkok 2026-11-22); a route on a zone draws as before.
    "83b84d67c7f4": "e0834d054b6e",  # every route but a swim
    "780424973b42": "1063cc95fea3",  # the swims
    "9b27551516c0": "4c549677eefb",  # the app's paddling examples
    # TASK-516: 35 new shapes in the catalogue (ADR-0411); every route of
    # before drawn the same.
    "030243086cea": "83b84d67c7f4",  # every route but a swim
    "da3da1914fdf": "780424973b42",  # the swims
    "f01152178efe": "9b27551516c0",  # the app's paddling examples
    # TASK-522: the A and the Q say what they draw with the pen up (ADR-0418);
    # every route of the proof drawn the same. The words with the pen up and
    # one of them are drawn otherwise: they are kept apart (`kept_engine`).
    "71c18b07221b": "030243086cea",  # every route but a swim
    "be0cdba04cc4": "da3da1914fdf",  # the swims
    "6dffc96ddaf5": "f01152178efe",  # the app's paddling examples
    # TASK-532: the round R, B, D and the block A, B, D, O, Q, R say it too
    # (ADR-0427); every route of the proof drawn the same, the paddling
    # examples' fingerprint not moved. The words with the pen up and one of
    # them are kept apart (`kept_engine`, PEN_LETTERS_3).
    "09d89aaba640": "71c18b07221b",  # every route but a swim
    "d92a2a5f3401": "be0cdba04cc4",  # the swims
    # TASK-447: the shapes that weigh their whiskers look for a clean route
    # (ADR-0368). Runs, walks and rides are drawn anew (no line for them);
    # the swims draw the same, and the paddling keeps its fingerprint.
    "ad566e4cc2c6": "d92a2a5f3401",  # the swims
    # TASK-553 M-a: the engine faster, the same arithmetic on fewer pairs or
    # fewer times (nearest nodes in a window, sides drawn twice at once,
    # outlines read on first use, the two runs of the whiskers sharing what
    # they measure); every route of the proof drawn the same.
    "21d14546fe6c": "a50f813f6892",  # every route but a swim
    "ae9c68f0fa65": "ad566e4cc2c6",  # the swims
    "8a4ff90956e1": "6dffc96ddaf5",  # the app's paddling examples
    # TASK-553 M-b: the corridor measures each road point only against the
    # sides of the outline that can be its nearest, with the same arithmetic;
    # every route of the proof drawn the same.
    "03eab452d46d": "21d14546fe6c",  # every route but a swim
    "95e194a82958": "ae9c68f0fa65",  # the swims
    "34ef85dd255b": "8a4ff90956e1",  # the app's paddling examples
    # TASK-553 M-c: on Linux the nearby starts' workers come from a fork
    # server that already imported the engine; every route from a start is
    # drawn the same, only more nearby starts may end before the deadline
    # (which already hung on the load). The paddling keeps its fingerprint.
    "17ef3bbcf27e": "03eab452d46d",  # every route but a swim
    "e7605969c56c": "95e194a82958",  # the swims
    # TASK-568: a side of no length in an outline's stroke is its first
    # point, not a division by zero; every outline read before is the same.
    "f7896790c1f0": "17ef3bbcf27e",  # every route but a swim
    "2b14b7299b12": "e7605969c56c",  # the swims
    "edbd9a9cb0d8": "34ef85dd255b",  # the app's paddling examples
    # TASK-570: a start beyond 85 degrees of latitude is refused
    # (models.MAX_START_LAT); every route of the proof drawn the same.
    "8a02091b6e7f": "f7896790c1f0",  # every route but a swim
    "b32cc8810778": "2b14b7299b12",  # the swims
    "ddc63458bf6a": "edbd9a9cb0d8",  # the app's paddling examples
    # TASK-533 G1: sailing drawn by the engine before the contract has it
    # (ENGINE_ONLY), and fit_shape's leg from the shore a parameter whose
    # default is the canoe's 300 m; every route of the proof drawn the same.
    "331db626ec74": "8a02091b6e7f",  # every route but a swim
    "ab68d39d4c04": "b32cc8810778",  # the swims
    "4ed13748de0d": "ddc63458bf6a",  # the app's paddling examples
    # TASK-601 A1 (ADR-0467): a road quality factor that weighs the shape's
    # corridor only when a plan is asked to prefer something (plan_route's
    # `prefer`, empty by default: no factor at all); every route of the
    # proof drawn the same.
    "878b6fa65bf8": "331db626ec74",  # every route but a swim
    "7698d3c2abe3": "ab68d39d4c04",  # the swims
    "a2cf67bdcbaa": "4ed13748de0d",  # the app's paddling examples
    # TASK-533 G2a: the files that draw only under sail out of the other
    # routes' fingerprints (SAIL_ONLY), with no file of the engine changed;
    # every route of the proof drawn the same. The paddling examples never
    # read them and keep their fingerprint.
    "42901f1beed5": "878b6fa65bf8",  # every route but a swim
    "03c9f8f8d507": "7698d3c2abe3",  # the swims
    # TASK-533 G2b: sailing out of ENGINE_ONLY into ENGINE_ACTIVITIES, last,
    # the one file of the engine changed (activities/__init__.py): the other
    # activities keep their order and their networks; every route of the
    # proof drawn the same.
    "0b00925addc1": "42901f1beed5",  # every route but a swim
    "73b653bb3dc1": "03c9f8f8d507",  # the swims
    "3321a6b785ab": "a2cf67bdcbaa",  # the app's paddling examples
    # TASK-601 B1 (ADR-0467): `prefer` a field of RouteRequest, empty by
    # default, carried to the plan; with nothing preferred every route of
    # the proof drawn the same.
    "49a3e9ee2993": "0b00925addc1",  # every route but a swim
    "b96773a566ad": "73b653bb3dc1",  # the swims
    "0eb31ad6aeed": "3321a6b785ab",  # the app's paddling examples
    # TASK-707 (ADR-0511): a word's letters counted before it is composed
    # (models.check_word), and the most a sport goes a parameter of the
    # cleaning of a track (track_score.py), which draws no route; every route
    # of the proof drawn the same.
    "fde65438f2d0": "49a3e9ee2993",  # every route but a swim
    "dec8c3f4e1f0": "b96773a566ad",  # the swims
    "7bb61c7ebe68": "0eb31ad6aeed",  # the app's paddling examples
}
# The letters that say what they draw with the pen up (TASK-522, ADR-0418):
# the A and the Q drew only their `out` before, the A without its apex. Those
# routes are the only ones the engine draws otherwise, so they are kept
# apart (`kept_engine`) and those kept before are drawn again, while every
# other route keeps its fingerprint (SAME_ROUTES_AS).
PEN_LETTERS = "+L2"
# TASK-532 (ADR-0427): the round R, B, D and the block A, B, D, O, Q, R say it
# too. A word with one of them is drawn otherwise once more, also one kept
# under PEN_LETTERS for its A or its Q («AMORE»): it takes a mark of its own,
# while a word whose only letters with a `pen` are those of TASK-522 keeps
# PEN_LETTERS and its routes.
PEN_LETTERS_3 = "+L3"
FIRST_PEN_LETTERS = {"round": frozenset("AQ")}


def kept_engine(request: object, engine: str) -> str:
    """The fingerprint a route of `request` is kept by, with `engine` the
    one of every other route: a word written with the pen up with a letter
    that has its `pen` adds PEN_LETTERS (TASK-522) or, with a letter that
    has it since TASK-532, PEN_LETTERS_3, so a route of it kept before is
    not found and is drawn again (the files here, the rows of
    route_archive)."""
    if not isinstance(request, RouteRequest) or not request.pen_up:
        return engine
    if request.word is None:
        return engine  # a shape in pieces: no letters
    alphabet = STYLES[request.style][0]
    pens = {c for c in request.word if c in alphabet and alphabet[c].pen}
    if not pens:
        return engine
    if pens <= FIRST_PEN_LETTERS.get(request.style, frozenset()):
        return engine + PEN_LETTERS
    return engine + PEN_LETTERS_3


def same_routes_as(fingerprint: str, aliases: dict[str, str] | None = None) -> str:
    """The earliest fingerprint whose routes `fingerprint` draws the same,
    following SAME_ROUTES_AS (or `aliases`) from line to line."""
    aliases = SAME_ROUTES_AS if aliases is None else aliases
    seen = {fingerprint}
    while fingerprint in aliases:
        fingerprint = aliases[fingerprint]
        if fingerprint in seen:
            raise ValueError(f"SAME_ROUTES_AS goes round at {fingerprint}")
        seen.add(fingerprint)
    return fingerprint


def engine_fingerprint(
    folder: Path | None = None, swims: bool = False, sails: bool = False
) -> str:
    """The engine's code and outlines, as a few letters: another engine,
    other routes. From the files' content, not their dates: a new image of
    the same code keeps what it drew. `folder`: the engine's own. Without
    `swims` the files that draw only swims are left out (SWIM_ONLY), without
    `sails` those that draw only under sail (SAIL_ONLY): with neither, the
    fingerprint of every route but a swim or a sail. The files of what is
    never kept are always left out (ANCHORED_ONLY, DRAWN_WATER_ONLY), the
    snow's (SNOW_ONLY), the walk's, which draws as a run (WALK_ONLY), and
    the pitch's (PITCH_ONLY). An engine that only moved its code keeps the
    earlier fingerprint (SAME_ROUTES_AS)."""
    return same_routes_as(code_fingerprint(folder, swims, sails))


def code_fingerprint(
    folder: Path | None = None, swims: bool = False, sails: bool = False
) -> str:
    """The fingerprint of the engine's files as they are, before
    SAME_ROUTES_AS (engine_fingerprint)."""
    folder = Path(route_engine.__file__).parent if folder is None else folder
    never_kept = (
        NOT_ROUTES
        | ANCHORED_ONLY
        | DRAWN_WATER_ONLY
        | SNOW_ONLY
        | WALK_ONLY
        | PITCH_ONLY
    )
    left_out = never_kept
    if not swims:
        left_out = left_out | SWIM_ONLY
    if not sails:
        left_out = left_out | SAIL_ONLY
    digest = hashlib.sha256()
    for path in sorted(folder.rglob("*")):
        if path.relative_to(folder).as_posix() in left_out:
            continue
        if path.suffix in (".py", ".json") and path.is_file():
            digest.update(path.relative_to(folder).as_posix().encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()[:12]


def cell(point: LatLon) -> str:
    """The square of about 10 m `point` falls in: "45.8906,11.0401"."""
    return f"{point[0]:.{CELL_DECIMALS}f},{point[1]:.{CELL_DECIMALS}f}"


def result_from(data: dict[str, Any]) -> RouteResult:
    """A RouteResult as `asdict` wrote it, read from JSON: points are pairs
    again. Raises on anything else: the file is then as not kept."""
    return RouteResult(
        points=[_pair(point) for point in data["points"]],
        distance_m=float(data["distance_m"]),
        similarity=float(data["similarity"]),
        shape=data["shape"],
        warnings=[str(warning) for warning in data["warnings"]],
        directions=[
            Direction(**{**direction, "point": _pair(direction["point"])})
            for direction in data["directions"]
        ],
        word=data["word"],
        alternatives=[result_from(other) for other in data["alternatives"]],
        # Kept before TASK-197: none.
        walks=[(int(a), int(b)) for a, b in data.get("walks", [])],
        # Kept before TASK-206 part B: none.
        on_foot=[(int(a), int(b)) for a, b in data.get("on_foot", [])],
        # Kept before TASK-234, or without advice: none (TASK-232 noticed
        # it was dropped, and «Try N km» with it, on a repeated request).
        better_distance_m=(
            None
            if data.get("better_distance_m") is None
            else int(data["better_distance_m"])
        ),
        # Kept before TASK-238, or on the roads: none.
        centre=None if data.get("centre") is None else _pair(data["centre"]),
        # Kept before TASK-232: upright.
        rotation_deg=float(data.get("rotation_deg", 0.0)),
        # Kept before TASK-323, or not a swim: one lap, no turns.
        laps=int(data.get("laps", 1)),
        lap_m=None if data.get("lap_m") is None else float(data["lap_m"]),
        turns=[_turn(turn) for turn in data.get("turns", [])],
    )


def _turn(data: dict[str, Any]) -> SwimTurn:
    mark = data.get("landmark")
    return SwimTurn(
        point=_pair(data["point"]),
        at_m=float(data["at_m"]),
        side=str(data["side"]),  # type: ignore[arg-type]
        angle_deg=float(data["angle_deg"]),
        lap=int(data["lap"]),
        landmark=(
            None
            if mark is None
            else Landmark(
                name=str(mark["name"]),
                kind=str(mark["kind"]),
                point=_pair(mark["point"]),
                distance_m=float(mark["distance_m"]),
                bearing_deg=float(mark["bearing_deg"]),
            )
        ),
    )


def _pair(point: Any) -> LatLon:
    lat, lon = point
    return float(lat), float(lon)


class RouteStore:
    def __init__(
        self,
        directory: Path,
        engine: str | None = None,
        keep_s: float = KEEP_S,
        max_routes: int = MAX_ROUTES,
        max_centres: int = MAX_CENTRES,
        clock: Callable[[], float] = time.time,
        water: Iterable[LatLon] = (),
        max_water_routes: int = MAX_WATER_ROUTES,
    ) -> None:
        self._directory = directory
        self._engine = engine_fingerprint() if engine is None else engine
        # The swims' (TASK-323): the engine with the files of the swims.
        self._swim_engine = engine_fingerprint(swims=True) if engine is None else engine
        # A sail's (TASK-533 G2a): the engine with the files of the sails.
        self._sail_engine = engine_fingerprint(sails=True) if engine is None else engine
        self._keep_s = keep_s
        self._max_routes = max_routes
        self._max_centres = max_centres
        self._clock = clock
        self._lock = threading.Lock()
        # In the order they were learned: a dict keeps it, a set does not.
        self._centres: dict[str, None] = dict.fromkeys(self._read_centres())
        # The points on the water: never written, never forgotten.
        self._water = frozenset(map(cell, water))
        self._max_water_routes = max_water_routes

    def __len__(self) -> int:
        """The routes kept from a city's centre."""
        return sum(1 for _ in self._directory.glob("*.json"))

    @property
    def water_points(self) -> int:
        """The points on the water a route may be kept from."""
        return len(self._water)

    def kept_on_water(self) -> int:
        """The routes kept from a point on the water."""
        return sum(1 for _ in self._water_directory.glob("*.json"))

    def learn(self, centres: Iterable[LatLon]) -> None:
        """Centres the API gave for a city: a route from one may be kept."""
        with self._lock:
            new = [
                c for c in dict.fromkeys(map(cell, centres)) if c not in self._centres
            ]
            if not new:
                return
            self._centres.update(dict.fromkeys(new))
            try:
                self._directory.mkdir(parents=True, exist_ok=True)
                if len(self._centres) > self._max_centres:
                    # The newest half, written again: the file stays small.
                    kept = list(self._centres)[-(self._max_centres // 2) :]
                    self._centres = dict.fromkeys(kept)
                    self._centres_path.write_text("".join(f"{c}\n" for c in kept))
                else:
                    with self._centres_path.open("a") as file:
                        file.writelines(f"{c}\n" for c in new)
            except OSError as exc:
                # Known until the API restarts: the routes are kept anyway.
                log.warning("city centres not written: %s", type(exc).__name__)

    def get(self, request: object) -> RouteResult | None:
        """The route kept for `request`, or None: never asked, from no
        city's centre nor point on the water, too old, drawn by another
        engine, or not readable."""
        path = self._path(request)
        if path is None:
            return None
        try:
            text = path.read_text()
        except OSError:
            return None  # never asked, or the folder is not there
        try:
            data = json.loads(text)
            if self._clock() - float(data["saved_at"]) <= self._keep_s:
                return result_from(data["result"])
        except Exception as exc:
            # Half written, or of a model that changed: drawn again.
            log.warning("kept route %s not readable: %s", path.name, type(exc).__name__)
        path.unlink(missing_ok=True)
        return None

    def put(self, request: object, result: RouteResult) -> bool:
        """Keeps `result` when `request` starts from a city's centre or a
        point on the water; says whether it did. Never raises: without the
        file the route is drawn again."""
        path = self._path(request)
        if path is None or not isinstance(request, RouteRequest):
            return False
        on_water = cell(request.start) in self._water
        with self._lock:
            if not on_water and cell(request.start) not in self._centres:
                return False
        kept = {
            "saved_at": self._clock(),
            "engine": self._engine_of(request),
            "request": self._same(request),
            "result": asdict(result),
        }
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            # Whole or not at all: a reader never finds half a file.
            draft = path.with_suffix(f".{threading.get_ident()}.tmp")
            draft.write_text(json.dumps(kept, separators=(",", ":")))
            draft.replace(path)
            if on_water:
                self._forget_oldest(self._water_directory, self._max_water_routes)
            else:
                self._forget_oldest(self._directory, self._max_routes)
        except (OSError, TypeError, ValueError) as exc:
            log.warning("route not kept: %s", type(exc).__name__)
            return False
        return True

    @property
    def _water_directory(self) -> Path:
        return self._directory / WATER_FOLDER

    @property
    def _centres_path(self) -> Path:
        return self._directory / CENTRES_FILE

    def _read_centres(self) -> list[str]:
        try:
            return self._centres_path.read_text().split()
        except OSError:
            return []

    def _same(self, request: RouteRequest) -> dict[str, Any]:
        """What makes two requests the same one. The pen up only when asked
        (TASK-197): the others keep the names they had."""
        same: dict[str, Any] = {
            "shape": request.shape,
            "word": request.word,
            "style": request.style,
            "distance_m": request.distance_m,
            "activity": request.activity,
            "start": cell(request.start),
        }
        if request.pen_up:
            same["pen_up"] = True
        if request.laps is not None:
            same["laps"] = request.laps  # a swim (TASK-323), as the pen up
        if request.prefer:
            # Roads weighed otherwise (TASK-601), as the pen up: a route
            # asked with nothing preferred keeps its name.
            same["prefer"] = list(request.prefer)
        return same

    def _engine_of(self, request: RouteRequest) -> str:
        """The fingerprint a route of `request` is kept by: a swim's has
        the files of the swims (SWIM_ONLY), a sail's those of the sails
        (SAIL_ONLY), the others leave them out; a word with the pen up and a
        letter with its `pen` is apart (`kept_engine`)."""
        if request.activity == SWIMMING:
            return self._swim_engine
        if request.activity == SAILING:
            return self._sail_engine
        return kept_engine(request, self._engine)

    def _path(self, request: object) -> Path | None:
        if not isinstance(request, RouteRequest):
            return None  # an image: its outline is the user's own
        if request.near is not None:
            return None  # a shape moved by the user (TASK-238): theirs too
        if getattr(request, "placement", "free") != "free":
            return None  # anchored where the user drew it (TASK-347): theirs
        if request.activity in SNOW_ACTIVITIES:
            # The snow's files are out of the fingerprint (SNOW_ONLY): a
            # route on the snow kept would outlive the rules that drew it
            # (TASK-413, ADR-0342).
            return None
        same = json.dumps(
            [self._engine_of(request), self._same(request)], sort_keys=True
        )
        name = hashlib.sha256(same.encode()).hexdigest()[:24]
        on_water = cell(request.start) in self._water
        folder = self._water_directory if on_water else self._directory
        return folder / f"{name}.json"

    def _forget_oldest(self, folder: Path, most: int) -> None:
        paths = list(folder.glob("*.json"))
        if len(paths) <= most:
            return

        def written(path: Path) -> float:
            try:
                return path.stat().st_mtime
            except OSError:
                return 0.0

        for path in sorted(paths, key=written)[: len(paths) - most]:
            path.unlink(missing_ok=True)
