"""Sailing draws a shape on the water (TASK-533 part G1, ADR-0448): the
canoe's water with a sailor's band, on the hand-built water fixtures of
TASK-191 (tests/fixtures/make_water_fixtures.py), offline."""

from __future__ import annotations

import importlib.util
import math
from pathlib import Path
from types import ModuleType
from typing import Any

import numpy as np
import pytest
from shapely.geometry import Point

from route_engine import water
from route_engine.__main__ import main
from route_engine.activities import ENGINE_ACTIVITIES, ENGINE_ONLY
from route_engine.geo import LatLon, latlon_to_local_array, local_to_latlon
from route_engine.models import (
    DISTANCE_LIMITS_M,
    SUPPORTED_ACTIVITIES,
    WATER_ACTIVITIES,
    InvalidRequestError,
    RouteRequest,
)
from route_engine.paddling import plan_paddling
from route_engine.sail_water import NM_M, SAIL_BAND, SailBand, build_sail_area
from route_engine.sailing import (
    SEA_DISTANCE_M,
    SeaDistanceError,
    check_sailing,
    measure_sailing,
    plan_sailing,
    sail_bbox,
)
from route_engine.validation import InvalidRouteError
from route_engine.water import (
    FileWaterSource,
    NoWaterError,
    OverpassWaterSource,
    WaterFitError,
    write_water,
)

FIXTURES = Path(__file__).parent / "fixtures"
COAST = FIXTURES / "water_coast.json"
LAKE = FIXTURES / "water_lake.json"


def _builder() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "make_water_fixtures", FIXTURES / "make_water_fixtures.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


BUILD = _builder()
# On the beach, 80 m inland (the coastline runs along y = 0, sea to the
# south); on the lakeside road's side of the lake (an ellipse 6 km by 1.8 km
# centred at (0, -1100)).
COAST_START = local_to_latlon(BUILD.COAST_ORIGIN, 100.0, 80.0)
LAKE_START = local_to_latlon(BUILD.LAKE_ORIGIN, -700.0, 0.0)
INLAND = local_to_latlon(BUILD.COAST_ORIGIN, 0.0, 3500.0)
TWO_NM = 3_704
SIX_NM = 11_112


@pytest.fixture(autouse=True)
def _no_download(monkeypatch: pytest.MonkeyPatch) -> None:
    def refused(query: str) -> dict[str, Any]:
        raise AssertionError("downloaded")

    monkeypatch.setattr(water, "overpass", refused)


def _sail(
    start: LatLon = COAST_START, distance_m: int = TWO_NM, shape: str = "heart"
) -> RouteRequest:
    return RouteRequest(
        start=start, distance_m=distance_m, shape=shape, activity="sailing"
    )


def _water(path: Path, request: RouteRequest, band: SailBand = SAIL_BAND) -> Any:
    bbox = sail_bbox(request, band)
    return build_sail_area(
        FileWaterSource(path).elements(bbox), request.start, bbox, band
    )


def _local(water_: Any, latlon: LatLon) -> Point:
    xy = latlon_to_local_array(water_.area.origin, np.array([latlon]))[0]
    return Point(float(xy[0]), float(xy[1]))


# --- The activity -----------------------------------------------------------


def test_sailing_is_drawn_by_the_engine_and_in_the_contract() -> None:
    # In ENGINE_ONLY until TASK-533 part G2b, which gave it to the contract,
    # last, after a wheelchair: the activities of before keep their places.
    assert ENGINE_ONLY == ()
    assert ENGINE_ACTIVITIES[-1].name == "sailing"
    assert SUPPORTED_ACTIVITIES[-2:] == ("wheelchair", "sailing")
    assert "sailing" in WATER_ACTIVITIES


def test_sailing_is_two_to_ten_nautical_miles() -> None:
    assert DISTANCE_LIMITS_M["sailing"] == (2 * 1852, 10 * 1852)
    assert SEA_DISTANCE_M == 5 * NM_M
    for wrong in (3_000, 20_000):
        with pytest.raises(InvalidRequestError, match="for sailing"):
            _sail(distance_m=wrong)


def test_on_the_water_only_a_shape_of_the_catalogue() -> None:
    with pytest.raises(InvalidRequestError):
        RouteRequest(
            start=COAST_START, word="ciao", distance_m=TWO_NM, activity="sailing"
        )


# --- The band ---------------------------------------------------------------


def test_at_sea_the_band_is_300_m_to_one_nm_from_the_shore() -> None:
    sail = _water(COAST, _sail())
    band = sail.area.band

    def at(y: float) -> Point:
        return _local(sail, local_to_latlon(BUILD.COAST_ORIGIN, 0.0, y))

    assert not band.contains(at(-200.0))
    assert band.contains(at(-400.0))
    assert band.contains(at(-1_800.0))
    assert not band.contains(at(-1_900.0))
    assert sail.at_sea()


def test_on_a_lake_the_band_is_the_whole_lake_150_m_off_its_shore() -> None:
    sail = _water(LAKE, _sail(LAKE_START))
    band = sail.area.band
    # The middle of the lake is 900 m from its shore: past the canoe's band
    # of the same water, in the sailor's.
    middle = _local(sail, local_to_latlon(BUILD.LAKE_ORIGIN, 0.0, -1_100.0))
    assert band.contains(middle)
    near_shore = _local(sail, local_to_latlon(BUILD.LAKE_ORIGIN, 0.0, -100.0))
    assert not band.contains(near_shore)
    assert not sail.at_sea()


def test_the_canoe_s_band_does_not_change() -> None:
    request = RouteRequest(
        start=COAST_START, distance_m=2_000, shape="heart", activity="paddling"
    )
    before = plan_paddling(request, FileWaterSource(COAST))
    _water(COAST, _sail())
    after = plan_paddling(request, FileWaterSource(COAST))
    assert after.result.points == before.result.points


# --- The route --------------------------------------------------------------


@pytest.mark.parametrize("shape", ["circle", "heart", "star"])
def test_a_sailing_route_at_sea_keeps_to_the_sailor_s_band(shape: str) -> None:
    plan = plan_sailing(_sail(shape=shape), FileWaterSource(COAST))
    route = plan.result
    assert route.points[0] == route.points[-1]
    assert abs(route.distance_m - TWO_NM) <= 0.1 * TWO_NM
    assert route.similarity == 1.0
    measures = measure_sailing(route.points, plan.water)
    assert measures.nearest_land_m >= SAIL_BAND.min_sea_shore_m - 2.0
    assert measures.farthest_at_sea_m <= SAIL_BAND.max_sea_shore_m + 2.0
    # The canoe's 300 m leg could not reach a band 300 m off a beach.
    assert plan.route.approach_m <= SAIL_BAND.approach_max_m


def test_a_sailing_route_on_a_lake_goes_past_the_canoe_s_km() -> None:
    plan = plan_sailing(_sail(LAKE_START, shape="star"), FileWaterSource(LAKE))
    assert abs(plan.result.distance_m - TWO_NM) <= 0.1 * TWO_NM
    assert measure_sailing(plan.result.points, plan.water).farthest_at_sea_m == 0.0


def test_the_same_request_draws_the_same_route() -> None:
    first = plan_sailing(_sail(), FileWaterSource(COAST)).result
    again = plan_sailing(_sail(), FileWaterSource(COAST)).result
    assert first.points == again.points


def test_at_sea_beyond_five_nm_is_refused_before_it_is_placed() -> None:
    with pytest.raises(SeaDistanceError, match="at sea") as refused:
        plan_sailing(_sail(distance_m=SIX_NM), FileWaterSource(COAST))
    assert refused.value.best_distance_m == SEA_DISTANCE_M
    assert isinstance(refused.value, WaterFitError)


def test_on_a_lake_beyond_five_nm_is_not_refused_for_the_sea() -> None:
    with pytest.raises(WaterFitError) as refused:
        plan_sailing(_sail(LAKE_START, distance_m=SIX_NM), FileWaterSource(LAKE))
    # The lake of the fixture is small: it says what fits, in a sailor's words.
    assert not isinstance(refused.value, SeaDistanceError)
    assert "150 m off it on a lake" in str(refused.value)
    assert "1 km" not in str(refused.value)


def test_no_water_near_the_start() -> None:
    with pytest.raises(NoWaterError, match="to sail on"):
        plan_sailing(_sail(INLAND), FileWaterSource(COAST))


def test_a_paddling_request_is_not_a_sailing_one() -> None:
    request = RouteRequest(
        start=COAST_START, distance_m=2_000, shape="heart", activity="paddling"
    )
    with pytest.raises(ValueError, match="not a sailing route"):
        plan_sailing(request, FileWaterSource(COAST))


def test_a_route_too_far_out_at_sea_is_an_error_of_the_engine() -> None:
    plan = plan_sailing(_sail(), FileWaterSource(COAST))
    narrow = SailBand(max_sea_shore_m=500.0)
    water_ = _water(COAST, _sail())
    with pytest.raises(InvalidRouteError, match="from the shore at sea"):
        check_sailing(plan.route, type(water_)(water_.area, water_.sea, narrow), TWO_NM)


def test_the_area_is_wider_than_the_canoe_s_by_the_leg_and_the_band() -> None:
    from route_engine.paddling import water_area

    canoe = water_area(
        RouteRequest(
            start=COAST_START, distance_m=TWO_NM, shape="heart", activity="paddling"
        )
    )
    sail = sail_bbox(_sail())
    south, west, north, east = sail
    assert south < canoe[0] and west < canoe[1] and north > canoe[2] and east > canoe[3]
    more = (canoe[0] - south) * 111_320
    assert math.isclose(more, 1_200 + 852, rel_tol=0.01)


# --- The command line -------------------------------------------------------


def test_the_command_line_draws_a_sailing_route(tmp_path: Path) -> None:
    request = _sail()
    source = OverpassWaterSource(tmp_path)
    bbox = sail_bbox(request)
    elements = FileWaterSource(COAST).elements(bbox)
    write_water(source.path(bbox), bbox, elements)
    out = tmp_path / "sail.gpx"
    lat, lon = COAST_START
    code = main(
        [
            "--activity",
            "sailing",
            "--shape",
            "heart",
            "--distance",
            str(TWO_NM),
            "--start",
            f"{lat},{lon}",
            "--cache-dir",
            str(tmp_path),
            "--out",
            str(out),
        ]
    )
    assert code == 0
    assert "<trk>" in out.read_text("utf-8")
