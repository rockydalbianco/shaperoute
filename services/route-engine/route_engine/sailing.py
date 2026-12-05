"""A sailing route, planned in a sailor's band and checked (TASK-533 part G,
ADR-0448).

As the canoe (paddling.py), with no road network: the shape of the catalogue
is placed with `water_fit.fit_shape` where it fits, and the placed shape is
the route, from a start on the shore and back to it. The band is a sailor's
(sail_water.py): at sea between 300 m and 1 NM from the shore, on a lake
anywhere 150 m off it. The engine decides where and how large; the AI only
reads the request, and the wind decides nothing (ADR-0428): upwind a boat
tacks along the line, which the app's notice says.

The distances are the user's choice of 2026-12-05: 2-10 NM on a lake, up to
5 NM at sea (SEA_DISTANCE_M). Longer at sea is refused before any placement
(SeaDistanceError), its best_distance_m the 5 NM, so the app can say so.

    python -m route_engine --activity sailing --shape heart --distance 9260 \\
        --start 45.4660,10.5420 --out heart_garda.gpx

Sailing is drawn by the engine before the contract has it (ENGINE_ONLY,
TASK-533 G1): the API gives it its water in part G2.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
import shapely
from shapely.geometry import LineString

from route_engine.geo import LatLon, latlon_to_local_array, local_to_latlon
from route_engine.models import RouteRequest, RouteResult
from route_engine.paddling import water_pieces, water_shape
from route_engine.sail_water import (
    NM_M,
    SAIL_BAND,
    SailBand,
    SailWater,
    build_sail_area,
)
from route_engine.shapes import FREE_ROTATION
from route_engine.validation import InvalidRouteError
from route_engine.water import BBox, NoWaterError, WaterFitError, WaterSource
from route_engine.water_fit import (
    APPROACH_MAX_M,
    DISTANCE_TOLERANCE,
    MOVE_MAX_M,
    WaterRoute,
    fit_shape,
    measure,
    water_bbox,
)

# The activity (activities/sailing.py).
ACTIVITY = "sailing"
# At sea a sailing route is at most this long, the user's choice of
# 2026-12-05: 1 NM of band holds about 3 NM of shape, 5 when it is bent.
SEA_DISTANCE_M = 5 * NM_M
# The band's buffers are polygons, 16 segments a quarter (shapely): a
# validation forgives this much, as a swim's (swimming.SWIM_TOLERANCE_M).
SAIL_TOLERANCE_M = 2.0
# The canoe's band, which water_bbox counts on (water.SHORE_BAND_M).
_CANOE_BAND_M = 1_000.0


class SeaDistanceError(WaterFitError):
    """A sailing route at sea longer than SEA_DISTANCE_M: refused before it
    is placed. best_distance_m is SEA_DISTANCE_M."""


@dataclass(frozen=True)
class SailPlan:
    """The route of a sailing request, and how it lies on the water."""

    result: RouteResult
    route: WaterRoute
    water: SailWater


def sail_bbox(request: RouteRequest, band: SailBand = SAIL_BAND) -> BBox:
    """The area whose water `request` needs: the canoe's for the same shape
    and distance (water_fit.water_bbox), wider by what a sailor's leg and
    band add to the canoe's, rounded outward to 1e-4° as it is."""
    box = water_bbox(
        request.start,
        water_shape(request),
        request.distance_m,
        water_pieces(request),
    )
    more = max(0.0, band.approach_max_m - APPROACH_MAX_M) + max(
        0.0, band.max_sea_shore_m - _CANOE_BAND_M
    )
    south, west, north, east = box
    low = local_to_latlon((south, west), -more, -more)
    high = local_to_latlon((north, east), more, more)
    step = 1e-4
    return (
        math.floor(low[0] / step) * step,
        math.floor(low[1] / step) * step,
        math.ceil(high[0] / step) * step,
        math.ceil(high[1] / step) * step,
    )


def plan_sailing(
    request: RouteRequest, source: WaterSource, band: SailBand = SAIL_BAND
) -> SailPlan:
    """The route of a sailing `request` on the water `source` gives:
    closed, from a start on the shore, in the sailor's band of `band`,
    checked (`check_sailing`). The similarity is the shape's with itself, 1.

    NoWaterError when there is no band near the start, SeaDistanceError at
    sea beyond SEA_DISTANCE_M, WaterFitError when the shape does not fit
    (all ShapeNotDrawableError), in a sailor's words."""
    if request.activity != ACTIVITY:
        raise ValueError(f"a {request.activity} route is not a sailing route")
    bbox = sail_bbox(request, band)
    water = build_sail_area(source.elements(bbox), request.start, bbox, band)
    return sail_on(water, request)


def sail_on(water: SailWater, request: RouteRequest) -> SailPlan:
    """`plan_sailing` on water already built."""
    if water.area.band.is_empty or (
        water.area.band.distance(shapely.Point(0.0, 0.0)) > water.reach_m
    ):
        raise NoWaterError(
            f"there is no lake or sea to sail on within {MOVE_MAX_M / 1000:g} km "
            f"of here, {_where(water.band)}"
        )
    if water.at_sea() and request.distance_m > SEA_DISTANCE_M + 1e-6:
        raise SeaDistanceError(
            f"at sea a sailing route is at most {SEA_DISTANCE_M / 1000:g} km "
            f"({SEA_DISTANCE_M / NM_M:g} NM), not {request.distance_m / 1000:g} km",
            best_distance_m=SEA_DISTANCE_M,
        )
    try:
        route = fit_shape(
            water_shape(request),
            request.distance_m,
            water.area,
            name=str(request.shape),
            free_rotation=request.shape in FREE_ROTATION,
            pieces=water_pieces(request),
            near=request.near,
            approach_max_m=water.band.approach_max_m,
        )
    except NoWaterError:
        raise NoWaterError(
            f"there is no lake or sea to sail on within {MOVE_MAX_M / 1000:g} km "
            f"of here, {_where(water.band)}"
        ) from None
    except WaterFitError as exc:
        raise _in_sailor_words(exc, request, water) from None
    check_sailing(route, water, request.distance_m)
    result = RouteResult(
        points=route.points,
        distance_m=route.distance_m,
        similarity=1.0,
        shape=request.shape,
        walks=list(route.walks),
        centre=route.centre,
        # Within ±45°, counterclockwise; 0 for the circle (TASK-232).
        rotation_deg=route.rotation_deg + 0.0,
    )
    return SailPlan(result, route, water)


def _where(band: SailBand) -> str:
    return (
        f"{band.min_sea_shore_m:.0f} m to {band.max_sea_shore_m / NM_M:g} NM "
        f"from the shore at sea, {band.min_lake_shore_m:.0f} m off it on a lake"
    )


def _in_sailor_words(
    exc: WaterFitError, request: RouteRequest, water: SailWater
) -> WaterFitError:
    """The canoe's WaterFitError, which speaks of its 1 km, said of the
    sailor's band; its best_distance_m kept."""
    asked = f"the {request.shape} does not fit at {request.distance_m / 1000:g} km"
    where = f"on the water here ({_where(water.band)})"
    if exc.best_distance_m is not None:
        return WaterFitError(
            f"{asked} {where}: it fits at {exc.best_distance_m / 1000:.1f} km",
            best_distance_m=exc.best_distance_m,
        )
    if "reached on foot" in str(exc):
        return WaterFitError(
            f"the {request.shape} fits on the water here, but no shore within "
            f"{water.band.approach_max_m:g} m of it can be reached on foot"
        )
    return WaterFitError(f"{asked} {where}")


@dataclass(frozen=True)
class SailMeasures:
    """What validation looks at for a sailing route, besides
    water_fit.measure."""

    # The closest the shape comes to land, without the legs from the shore.
    nearest_land_m: float
    # The farthest any point of the route at sea gets from the shore; 0 on
    # a lake.
    farthest_at_sea_m: float


def measure_sailing(points: Sequence[LatLon], water: SailWater) -> SailMeasures:
    """The measures of a sailing route on `water`. The route is shore, leg,
    shape, leg, shore (water_fit._route_points): the shape is all but its
    ends."""
    xy = latlon_to_local_array(water.area.origin, np.asarray(points, dtype=float))
    drawn = LineString(xy[1:-1])
    at_sea = water.sea_part(LineString(xy))
    return SailMeasures(
        nearest_land_m=float(water.area.dry.distance(drawn)),
        farthest_at_sea_m=_farthest(at_sea, water),
    )


def _farthest(lines: object, water: SailWater, step: float = 10.0) -> float:
    """The farthest a point of `lines` (a line or lines, maybe empty) gets
    from the shore, looked at every `step` metres."""
    shore = water.area.shore
    parts = [p for p in getattr(lines, "geoms", [lines]) if isinstance(p, LineString)]
    if shore.is_empty or not parts:
        return 0.0
    farthest = 0.0
    for part in parts:
        steps = np.append(np.arange(0.0, part.length, step), part.length)
        points = shapely.line_interpolate_point(part, steps)
        farthest = max(farthest, float(shapely.distance(points, shore).max()))
    return farthest


def check_sailing(route: WaterRoute, water: SailWater, distance_m: float) -> None:
    """Raise unless a sailing route ends where it begins, is nowhere on land
    (but for the half metre where a leg leaves the shore), is within
    DISTANCE_TOLERANCE of `distance_m`, keeps its shape `min_lake_shore_m`
    off land and, at sea, within `max_sea_shore_m` of the shore, within
    SAIL_TOLERANCE_M. As on the water, a route that does not is an error of
    the engine (InvalidRouteError). validation.check_on_water is the
    canoe's: it holds every route within 1 km of the shore."""
    band = water.band
    measures = measure(route.points, water.area)
    if not measures.closed:
        raise InvalidRouteError("the route does not end where it begins")
    if measures.on_land_m > 0.0:
        raise InvalidRouteError(
            f"{measures.on_land_m:.1f} m of the route on the water is on land"
        )
    if abs(measures.distance_m - distance_m) > DISTANCE_TOLERANCE * distance_m:
        raise InvalidRouteError(
            f"the route on the water is {measures.distance_m:.0f} m long, "
            f"not within {DISTANCE_TOLERANCE:.0%} of {distance_m:.0f} m"
        )
    sail = measure_sailing(route.points, water)
    if sail.nearest_land_m < band.min_lake_shore_m - SAIL_TOLERANCE_M:
        raise InvalidRouteError(
            f"the shape comes {sail.nearest_land_m:.0f} m from land "
            f"(at least {band.min_lake_shore_m:.0f} m)"
        )
    if sail.farthest_at_sea_m > band.max_sea_shore_m + SAIL_TOLERANCE_M:
        raise InvalidRouteError(
            f"the route goes {sail.farthest_at_sea_m:.0f} m from the shore at "
            f"sea (at most {band.max_sea_shore_m:.0f} m)"
        )
