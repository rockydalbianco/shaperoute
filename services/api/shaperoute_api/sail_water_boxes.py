"""The boxes of the water the server keeps for sailing (TASK-533 part G2c,
ADR-0448).

A sail is drawn only on the water files of the server's cache, never on a
download (sailing.FilesOnlyWater): a sailor's box is 25-32 km wide, and
Overpass does not answer for one. Where it sails is the user's choice «Come
la canoa» (2026-12-10): the seaside places of «Explore» for the canoe
(FIRST_BEACHES and beach_catalog.PLACES) and the lakes of the catalogue
large enough for a boat, above MIN_LAKE_KM2. Each gets one file, whose box
contains what the longest sail (10 NM) asks from any start near it: within REACH_M of the
town of a seaside place, anywhere on a lake. Long sails at sea are refused
past 5 NM (`sea_distance`), but only once the water is read: the file must
hold the 10 NM box too, or the answer would be «Map data unavailable».

    python -m shaperoute_api.sail_water_boxes --waters water.geojsonseq

prints `S,W,N,E<TAB>name`, one line a file, for `water_extract --bbox`
(MAPS.md, «L'acqua della vela»). `--waters` is the natural=water areas of
the extract, a GeoJSON feature a line, as lake_catalog reads them.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import TextIO

import shapely
from route_engine.geo import LatLon, latlon_to_local_array, local_to_latlon
from route_engine.models import DISTANCE_LIMITS_M, RouteRequest
from route_engine.network import BBox
from route_engine.sailing import ACTIVITY, sail_bbox
from route_engine.shapes import SUPPORTED_SHAPES

from shaperoute_api.beach_catalog import PLACES, REACH_M
from shaperoute_api.lake_catalog import lake_name, read_waters

# A lake for a boat (the user's choice of 2026-12-10, «sopra ~10 km²»).
MIN_LAKE_KM2 = 10.0
# The longest sail: what a box must hold.
LONGEST_M = DISTANCE_LIMITS_M[ACTIVITY][1]
# The two beaches of «Explore» before the catalogue (TASK-225, ADR-0169):
# their points, as the app's waterPlaces.ts has them.
FIRST_BEACHES: tuple[tuple[str, LatLon], ...] = (
    ("Jesolo", (45.50137, 12.63925)),
    ("Riccione", (44.00355, 12.66338)),
)
# The shapes a sail is drawn in: any of the catalogue.
SHAPES: tuple[str, ...] = tuple(SUPPORTED_SHAPES)


@dataclass(frozen=True)
class SailBox:
    """One water file of the server: its box and what it is for."""

    name: str
    bbox: BBox


def _union(boxes: Iterable[BBox]) -> BBox:
    listed = list(boxes)
    return (
        min(b[0] for b in listed),
        min(b[1] for b in listed),
        max(b[2] for b in listed),
        max(b[3] for b in listed),
    )


def box_from(corners: Sequence[LatLon]) -> BBox:
    """The box the longest sail of every shape asks from any start inside
    the area of `corners` (its south-west and north-east)."""
    return _union(
        sail_bbox(
            RouteRequest(
                start=corner, shape=shape_name, distance_m=LONGEST_M, activity=ACTIVITY
            )
        )
        for corner in corners
        for shape_name in SHAPES
    )


def place_box(town: LatLon) -> BBox:
    """A seaside place's: from any start within REACH_M of its town."""
    south_west = local_to_latlon(town, -REACH_M, -REACH_M)
    north_east = local_to_latlon(town, REACH_M, REACH_M)
    return box_from((south_west, north_east))


def area_km2(geometry: shapely.Geometry) -> float:
    """The area of a GeoJSON geometry, in (lon, lat), in km²."""
    centre = geometry.centroid
    origin = (centre.y, centre.x)
    local = shapely.transform(
        geometry, lambda lonlat: latlon_to_local_array(origin, lonlat[:, ::-1])
    )
    return float(local.area) / 1e6


def lake_boxes(lines: Iterable[str]) -> list[SailBox]:
    """A lake's, from any start on it, for each lake of the waters above
    MIN_LAKE_KM2; the same lake drawn twice (a way and its relation) is one,
    by its name and its box."""
    found: dict[tuple[str, BBox], SailBox] = {}
    for tags, geometry in read_waters(lines):
        name = lake_name(tags)
        if name is None or area_km2(geometry) < MIN_LAKE_KM2:
            continue
        west, south, east, north = geometry.bounds
        bbox = box_from(((south, west), (north, east)))
        found.setdefault((name, bbox), SailBox(name, bbox))
    return [found[key] for key in sorted(found)]


def sea_boxes() -> list[SailBox]:
    towns = [*FIRST_BEACHES, *((place.name, place.town) for place in PLACES)]
    return [SailBox(name, place_box(town)) for name, town in towns]


def write(boxes: Sequence[SailBox], out: TextIO) -> None:
    for one in boxes:
        south, west, north, east = one.bbox
        out.write(f"{south:.4f},{west:.4f},{north:.4f},{east:.4f}\t{one.name}\n")


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m shaperoute_api.sail_water_boxes",
        description="Print the boxes of the water kept for sailing (TASK-533 G2c).",
    )
    parser.add_argument(
        "--waters",
        type=Path,
        required=True,
        help="the natural=water areas of an extract, a GeoJSON feature a line",
    )
    args = parser.parse_args(argv)
    with args.waters.open(encoding="utf-8") as lines:
        lakes = lake_boxes(lines)
    write([*sea_boxes(), *lakes], sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
