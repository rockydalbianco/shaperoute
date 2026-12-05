"""Water to sail on (TASK-533 part G, ADR-0448): the canoe's water with a
sailor's band.

The canoe keeps within 1 km of the shore, 200 m off it at sea and 50 m on a
lake (water.py, ADR-0161). A boat under sail keeps where the user chose on
2026-12-05: at sea between `SailBand.min_sea_shore_m` (300 m) and
`SailBand.max_sea_shore_m` (1 NM) from the shore, on a lake anywhere at
least `SailBand.min_lake_shore_m` (150 m) from it. Piers, breakwaters,
reefs, harbours and marinas are kept off as by the canoe. The leg from the
shore start to the shape is longer than the canoe's (`approach_max_m`):
past 300 m of water off a beach there must be room to reach the band.

water.py and water_fit.py stay the canoe's: the water, the land, the
obstacles and the shore points reachable on foot are those of
`water.build_area`, and only the band is a sailor's. No module but
sailing.py imports this one.

Metres on the plane tangent at the requested start, as in water.py.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, replace

from shapely.geometry import LineString, Point
from shapely.geometry.base import BaseGeometry

from route_engine.water import (
    EMPTY,
    OBSTACLE_MARGIN_M,
    SHORE_MARGIN_M,
    BBox,
    Element,
    WaterArea,
    _lines,
    _valid,
    build_area,
    roles,
    sea_in_box,
)
from route_engine.water_fit import MOVE_MAX_M

# One nautical mile, in metres.
NM_M = 1_852.0


@dataclass(frozen=True)
class SailBand:
    """Where a boat under sail may draw, in metres from the shore: the
    user's choice of 2026-12-05 (ADR-0448)."""

    # At sea: past the bathers' band and the boats kept out of it by most
    # beach ordinances (usually 200-300 m), and within 1 NM.
    min_sea_shore_m: float = 300.0
    max_sea_shore_m: float = NM_M
    # On a lake: the whole lake, off its shore.
    min_lake_shore_m: float = 150.0
    # The straight leg from the shore start to the shape, each way: at sea
    # the shape is at least min_sea_shore_m off, and a start on a beach must
    # still reach it.
    approach_max_m: float = 1_500.0


SAIL_BAND = SailBand()


@dataclass(frozen=True)
class SailWater:
    """The water around a start as a sailor has it: `area` is the canoe's
    with a sailor's band; `sea` the sea in its box (empty on a lake)."""

    area: WaterArea
    sea: BaseGeometry
    band: SailBand

    @property
    def reach_m(self) -> float:
        """How far from the start the shape may come: a shore start within
        MOVE_MAX_M of it, a leg of at most `band.approach_max_m`."""
        return MOVE_MAX_M + self.band.approach_max_m

    def at_sea(self) -> bool:
        """Whether a shape here would be drawn at sea: the band within reach
        of the start is the sea's. A lake near the coast (a lagoon is no
        lake, water.is_lake) is the lake's."""
        if self.sea.is_empty or self.area.band.is_empty:
            return False
        near = Point(0.0, 0.0).buffer(self.reach_m)
        return not self.area.band.intersection(near).intersection(self.sea).is_empty

    def sea_part(self, line: LineString) -> BaseGeometry:
        """The part of `line` at sea."""
        return EMPTY if self.sea.is_empty else line.intersection(self.sea)


def build_sail_area(
    elements: Sequence[Element],
    origin: tuple[float, float],
    bbox: BBox,
    band: SailBand = SAIL_BAND,
) -> SailWater:
    """The water of `water.build_area`, with the band where a boat under
    sail may draw: at sea between `band.min_sea_shore_m` and
    `band.max_sea_shore_m` from the shore, on a lake `band.min_lake_shore_m`
    off it, off the obstacles as the canoe (OBSTACLE_MARGIN_M)."""
    area = build_area(elements, origin, bbox)
    sea = _sea(elements, area)
    edge = max(SHORE_MARGIN_M, OBSTACLE_MARGIN_M)
    water = area.navigable.intersection(area.box.buffer(-edge))
    if water.is_empty:
        return SailWater(area, sea, band)
    sail = water.difference(area.dry.buffer(band.min_lake_shore_m))
    if not sea.is_empty and not area.shore.is_empty:
        at_sea = sail.intersection(sea)
        at_sea = at_sea.intersection(area.shore.buffer(band.max_sea_shore_m))
        at_sea = at_sea.difference(area.shore.buffer(band.min_sea_shore_m))
        sail = sail.difference(sea).union(at_sea)
    if not area.obstacles.is_empty:
        sail = sail.difference(area.obstacles.buffer(OBSTACLE_MARGIN_M))
    return SailWater(replace(area, band=_valid(sail)), sea, band)


def _sea(elements: Sequence[Element], area: WaterArea) -> BaseGeometry:
    """The sea inside the area's box, from the coastline (water.sea_in_box),
    as water.build_area finds it."""
    coastlines: list[LineString] = []
    for element in elements:
        if "coastline" in roles(element.get("tags", {}), element["type"]):
            coastlines.extend(_lines(element, area.origin))
    return _valid(sea_in_box(coastlines, area.box))
