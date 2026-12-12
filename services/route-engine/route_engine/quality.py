"""How good a road is to run or ride on, beside its length (TASK-601, ADR-0467).

A route asked with `prefer` costs each road its length times a factor: a
little more on a busy road without a sidewalk, a little less on a way free
of cars or with a sidewalk ("quiet"), a little less on a lit one ("lit").
The factor stays between Q_MIN and Q_MAX, so the corridor of the shape
(network._corridor_costs) still decides where the route goes: the shape
first, the streets second.

With nothing preferred the factor is 1 and no cost changes: the routes are
the same as without this module. A tag OpenStreetMap does not give never
costs more; a graph built before its edges kept QUALITY_TAGS (one without
TAGGED) is left as it is, since there a busy road's sidewalk is unknown.

It weighs the roads of the shape's corridor, where the route is chosen;
the walks between pieces, back to the start or from a nearby start
(network.step_cost) still cost their length.

What is preferred travels with the call, not with the graph: graphs are
shared between requests. `preferring` sets it for a block, in the block's
own context (a ContextVar: a thread, or a worker process, has its own);
plan_route (its `prefer`) and nearby_starts.ShapeJob (its field) set it,
and the network reads it where it weighs the roads (PREFER). Nothing asks
for it yet: RouteRequest and the API get their field with part A2.
"""

from __future__ import annotations

import ast
import re
from collections.abc import Iterable, Iterator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any

# The way tags the foot and bike graphs keep for the factor, and the mark
# of a graph that kept them (networks/quality_tags.py).
from route_engine.networks.quality_tags import (  # noqa: F401 - read from here
    QUALITY_TAGS,
    SIDEWALK_KEYS,
    TAGGED,
)

# What a request may prefer ("green", the parks, comes with part C).
PREFERENCES = frozenset({"quiet", "lit"})

# Starting weights, to be chosen on the bench (tests/measure_quality.py,
# part A2): never by guess alone.
W_BUSY = 0.3  # a busy road without a sidewalk, with "quiet"
W_FOOT = 0.1  # a way free of cars or with a sidewalk, with "quiet"
W_LIT = 0.1  # a lit way, with "lit"
Q_MIN = 0.8
Q_MAX = 1.5

BUSY = frozenset(
    {
        "trunk",
        "trunk_link",
        "primary",
        "primary_link",
        "secondary",
        "secondary_link",
        "tertiary",
        "tertiary_link",
    }
)
CAR_FREE = frozenset(
    {
        "footway",
        "pedestrian",
        "path",
        "cycleway",
        "living_street",
        "track",
        "steps",
        "bridleway",
        "corridor",
    }
)
SIDEWALK_YES = frozenset({"yes", "both", "left", "right", "separate"})
LIT_YES = frozenset({"yes", "24/7", "automatic", "interval", "limited"})
URBAN_SPEED_KMH = 50.0
_SPEED = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*(mph)?")

PREFER: ContextVar[frozenset[str]] = ContextVar("prefer", default=frozenset())


@contextmanager
def preferring(prefer: Iterable[str]) -> Iterator[None]:
    """`prefer` for the block: what the network weighs the roads with."""
    wanted = frozenset(prefer)
    unknown = wanted - PREFERENCES
    if unknown:
        raise ValueError(f"Unknown preferences: {', '.join(sorted(unknown))}")
    token = PREFER.set(wanted)
    try:
        yield
    finally:
        PREFER.reset(token)


def tagged(graph_data: Mapping[str, Any]) -> bool:
    """Whether a graph's edges kept QUALITY_TAGS: True when built here,
    "True" when read back from GraphML."""
    return str(graph_data.get(TAGGED)) == "True"


def values(raw: Any) -> list[str]:
    """The values of an edge attribute: one, a list where OSMnx joined
    ways, or such a list as text from GraphML."""
    if raw is None:
        return []
    if isinstance(raw, (list, tuple, set)):
        return [str(v) for v in raw]
    text = str(raw)
    if text.startswith("[") and text.endswith("]"):
        try:
            parsed = ast.literal_eval(text)
        except (ValueError, SyntaxError):
            return [text]
        if isinstance(parsed, (list, tuple)):
            return [str(v) for v in parsed]
    return [text]


def speed_kmh(raw: str) -> float | None:
    """A `maxspeed` in km/h: a number, or mph turned to km/h; None for a
    zone code or anything else."""
    match = _SPEED.match(raw)
    if not match:
        return None
    speed = float(match.group(1))
    return speed * 1.609344 if match.group(2) else speed


def busy_without_sidewalk(data: Mapping[str, Any]) -> bool:
    """A busy road (by class, or faster than in town) with no sidewalk
    tagged. An edge OSMnx joined from several ways is one if any of them
    is busy; one made only of ways free of cars never is."""
    highways = values(data.get("highway"))
    if highways and all(h in CAR_FREE for h in highways):
        return False
    fast = any(
        (s := speed_kmh(v)) is not None and s > URBAN_SPEED_KMH
        for v in values(data.get("maxspeed"))
    )
    if not (fast or any(h in BUSY for h in highways)):
        return False
    return not has_sidewalk(data)


def has_sidewalk(data: Mapping[str, Any]) -> bool:
    return any(
        v in SIDEWALK_YES for key in SIDEWALK_KEYS for v in values(data.get(key))
    )


def for_feet(data: Mapping[str, Any]) -> bool:
    """Free of cars, or with a sidewalk: every way of the edge."""
    highways = values(data.get("highway"))
    car_free = bool(highways) and all(h in CAR_FREE for h in highways)
    return car_free or has_sidewalk(data)


def lit(data: Mapping[str, Any]) -> bool:
    found = values(data.get("lit"))
    return bool(found) and all(v in LIT_YES for v in found)


def factor(data: Mapping[str, Any], prefer: frozenset[str]) -> float:
    """What a metre of this edge costs, against 1 for a plain one, with
    `prefer`; exactly 1.0 with nothing preferred."""
    if not prefer:
        return 1.0
    q = 1.0
    if "quiet" in prefer:
        if busy_without_sidewalk(data):
            q += W_BUSY
        elif for_feet(data):
            q -= W_FOOT
    if "lit" in prefer and lit(data):
        q -= W_LIT
    return min(Q_MAX, max(Q_MIN, q))
