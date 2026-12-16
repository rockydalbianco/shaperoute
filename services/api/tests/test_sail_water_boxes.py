"""The boxes of the water kept for sailing (TASK-533 part G2c): one a
seaside place of «Explore» for the canoe and one a lake above 10 km², each
holding what the longest sail asks from any start near it."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from route_engine.geo import LatLon, local_to_latlon
from route_engine.models import RouteRequest
from route_engine.network import BBox
from route_engine.sailing import sail_bbox

from shaperoute_api.beach_catalog import PLACES, REACH_M
from shaperoute_api.sail_water_boxes import (
    LONGEST_M,
    MIN_LAKE_KM2,
    SHAPES,
    lake_boxes,
    main,
    place_box,
    sea_boxes,
)

GARDA_SOUTH = (45.45, 10.55)


def _contains(outer: BBox, inner: BBox) -> bool:
    return (
        outer[0] <= inner[0]
        and outer[1] <= inner[1]
        and outer[2] >= inner[2]
        and outer[3] >= inner[3]
    )


def _sail(start: LatLon, shape: str = "heart", distance_m: int = LONGEST_M) -> BBox:
    return sail_bbox(
        RouteRequest(
            start=start, shape=shape, distance_m=distance_m, activity="sailing"
        )
    )


def _square_lake(name: str, centre: LatLon, side_m: float) -> str:
    """A GeoJSON feature line: a square lake of `side_m` around `centre`."""
    half = side_m / 2
    ring = [
        local_to_latlon(centre, x, y)
        for x, y in ((-half, -half), (half, -half), (half, half), (-half, half))
    ]
    coordinates = [[[lon, lat] for lat, lon in [*ring, ring[0]]]]
    feature = {
        "type": "Feature",
        "properties": {"natural": "water", "water": "lake", "name": name},
        "geometry": {"type": "Polygon", "coordinates": coordinates},
    }
    return "\x1e" + json.dumps(feature)


def test_the_longest_sail_is_10_nautical_miles_of_any_shape() -> None:
    assert LONGEST_M == 18_520
    assert "heart" in SHAPES and "star" in SHAPES


def test_one_box_a_seaside_place_of_the_canoe() -> None:
    boxes = sea_boxes()
    names = [one.name for one in boxes]
    assert names == ["Jesolo", "Riccione", *(place.name for place in PLACES)]
    assert len(boxes) == 69


@pytest.mark.parametrize("place", [PLACES[0], PLACES[-1]], ids=lambda p: p.name)
def test_a_place_s_box_holds_every_sail_from_near_its_town(place: object) -> None:
    town: LatLon = place.town  # type: ignore[attr-defined]
    box = place_box(town)
    for x, y in ((0.0, 0.0), (-REACH_M, -REACH_M), (REACH_M, REACH_M), (REACH_M, 0)):
        start = local_to_latlon(town, x, y)
        for shape in ("heart", "star", "circle"):
            assert _contains(box, _sail(start, shape))
            assert _contains(box, _sail(start, shape, 3_704))


def test_a_lake_above_10_km2_has_a_box_and_a_smaller_one_none() -> None:
    lines = [
        _square_lake("Lago Grande", GARDA_SOUTH, 4_000.0),  # 16 km²
        _square_lake("Lago Grande", GARDA_SOUTH, 4_000.0),  # drawn twice
        _square_lake("Lago Piccolo", (45.9, 10.9), 3_000.0),  # 9 km²
    ]
    boxes = lake_boxes(lines)
    assert [one.name for one in boxes] == ["Lago Grande"]
    assert MIN_LAKE_KM2 == 10.0
    # From any start on its shore, the longest sail.
    for x, y in ((-2_000.0, -2_000.0), (2_000.0, 2_000.0), (2_000.0, -2_000.0)):
        start = local_to_latlon(GARDA_SOUTH, x, y)
        assert _contains(boxes[0].bbox, _sail(start))


def test_the_command_prints_one_box_a_line(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    waters = tmp_path / "water.geojsonseq"
    waters.write_text(_square_lake("Lago Grande", GARDA_SOUTH, 4_000.0) + "\n")
    assert main(["--waters", str(waters)]) == 0
    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == len(PLACES) + 3
    bbox, name = lines[-1].split("\t")
    assert name == "Lago Grande"
    south, west, north, east = (float(v) for v in bbox.split(","))
    assert south < GARDA_SOUTH[0] < north and west < GARDA_SOUTH[1] < east
    assert lines[0].endswith("\tJesolo")
    assert lines[2].endswith("\tAlassio")
