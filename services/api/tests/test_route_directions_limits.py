"""POST /route-directions within its limits (TASK-565 part A, ADR-0443): a
box wider than the longest run is refused before any zone is read, and a
zone the server does not keep is never downloaded for it."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.geo import local_to_latlon
from route_engine.network import BBox, FileSource, Graph

from shaperoute_api.app import create_app
from shaperoute_api.line_directions import (
    MAX_SIDE_M,
    NOT_KEPT,
    TOO_WIDE,
    bbox_around,
    sides_m,
)

REPO = Path(__file__).resolve().parents[3]
GRAPH = REPO / "services/route-engine/tests/fixtures/directions_junctions.graphml"
START = (46.0671, 11.1214)


class _Zones:
    """The made-up junctions whatever the area, as a ZoneGraphs that says
    whether a box would be downloaded; the areas loaded are kept."""

    def __init__(self, kept: bool = True) -> None:
        self.kept = kept
        self.loaded: list[BBox] = []
        self.checked: list[BBox] = []

    def needs_download(self, bbox: BBox) -> bool:
        self.checked.append(bbox)
        return not self.kept

    def load(self, bbox: BBox) -> Graph:
        self.loaded.append(bbox)
        return FileSource(GRAPH).load((0.0, 0.0, 0.0, 0.0))


def _post(source: Any, points: list[tuple[float, float]]) -> Any:
    body = {"points": [list(point) for point in points]}
    return TestClient(create_app(source)).post("/route-directions", json=body)


def _north_of_start(metres: float) -> list[tuple[float, float]]:
    return [START, local_to_latlon(START, 0.0, metres)]


def test_the_widest_box_is_half_the_longest_run_and_its_margins() -> None:
    assert MAX_SIDE_M == 25_500
    assert TOO_WIDE == "the route spans more than 25.5 km"


def test_the_sides_of_a_box_are_in_metres() -> None:
    height, width = sides_m((46.0, 11.0, 46.01, 11.01))
    assert height == pytest.approx(1112, abs=2)
    assert width == pytest.approx(772, abs=2)


def test_a_route_wider_than_the_longest_run_is_refused_unread() -> None:
    zones = _Zones()
    answer = _post(zones, _north_of_start(30_000))
    assert answer.status_code == 422
    assert answer.json()["error"]["code"] == "invalid_request"
    assert TOO_WIDE in answer.json()["error"]["message"]
    assert zones.loaded == [] and zones.checked == []


def test_two_points_across_italy_are_refused_too() -> None:
    zones = _Zones()
    answer = _post(zones, [(45.4642, 9.19), (41.9028, 12.4964)])
    assert answer.status_code == 422
    assert zones.loaded == []


def test_a_route_within_the_box_is_read() -> None:
    zones = _Zones()
    points = _north_of_start(24_000)
    assert max(sides_m(bbox_around(points))) < MAX_SIDE_M
    # The made-up graph is elsewhere: the route is not on it, but it was read.
    answer = _post(zones, points)
    assert answer.status_code == 422
    assert "roads of this map" in answer.json()["error"]["message"]
    assert len(zones.loaded) == 1


def test_a_zone_not_kept_is_never_downloaded() -> None:
    zones = _Zones(kept=False)
    answer = _post(zones, _north_of_start(2_000))
    assert answer.status_code == 503
    assert answer.json()["error"] == {
        "code": "map_data_unavailable",
        "message": NOT_KEPT,
        "suggested_distance_m": None,
        "reason": None,
    }
    assert len(zones.checked) == 1 and zones.loaded == []


def test_a_source_that_never_downloads_is_read_as_before() -> None:
    class _Phone:
        """No needs_download: the phone's zones and the tests' graphs."""

        def __init__(self) -> None:
            self.loaded: list[BBox] = []

        def load(self, bbox: BBox) -> Graph:
            self.loaded.append(bbox)
            return FileSource(GRAPH).load((0.0, 0.0, 0.0, 0.0))

    phone = _Phone()
    _post(phone, _north_of_start(2_000))
    assert len(phone.loaded) == 1
