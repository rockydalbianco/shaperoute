"""The latitudes a start may have (TASK-570): within MAX_START_LAT, where the
plane tangent at the start still holds; at a pole the area's box was 1e14
degrees of longitude wide and its download failed."""

from __future__ import annotations

import pytest

from route_engine.models import (
    MAX_START_LAT,
    InvalidRequestError,
    RouteRequest,
    check_start,
)
from route_engine.network import area_around


@pytest.mark.parametrize("lat", [-85.0, -84.99, 0.0, 84.99, 85.0])
def test_a_start_within_85_degrees_is_accepted(lat: float) -> None:
    check_start((lat, 11.0))


@pytest.mark.parametrize("lat", [-90.0, -85.01, 85.01, 89.99, 90.0, float("nan")])
def test_a_start_beyond_85_degrees_is_refused(lat: float) -> None:
    refused = "latitude must be between -85 and 85"
    with pytest.raises(InvalidRequestError, match=refused):
        check_start((lat, 11.0))


def test_a_route_request_refuses_a_start_or_a_near_point_at_a_pole() -> None:
    with pytest.raises(InvalidRequestError, match="latitude"):
        RouteRequest(start=(90.0, 0.0), shape="heart", distance_m=5000)
    with pytest.raises(InvalidRequestError, match="latitude"):
        RouteRequest(
            start=(46.0, 11.0),
            shape="heart",
            distance_m=2000,
            activity="paddling",
            near=(-89.0, 11.0),
        )


def test_the_area_around_the_farthest_start_stays_a_few_degrees_wide() -> None:
    south, west, north, east = area_around([(MAX_START_LAT, 11.0)])
    assert north - south < 0.1
    assert east - west < 0.2
