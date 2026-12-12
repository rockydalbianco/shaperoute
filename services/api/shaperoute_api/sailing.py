"""Sailing routes in the API (TASK-533 part G2b, ADR-0448).

The engine's `plan_sailing` places a shape of the catalogue in a sailor's
band on a lake or the sea (route_engine/sailing.py), on the water of the
API's cache folder, as the canoe's (paddling.py). Unlike the canoe's, that
water is read only from the files the server keeps (part G2c cuts them from
the extract of Italy, the places of «Explore» of the canoe, the user's choice
of 2026-12-10): a sailor's box is 30-45 km wide, and Overpass does not answer
for one (measured in part G's part 0). Without a file the answer is «Map data
unavailable», never a download.
"""

from __future__ import annotations

import logging

from route_engine.models import RouteRequest
from route_engine.optimizer import Plan
from route_engine.sailing import plan_sailing
from route_engine.water import BBox, Element, WaterSource

from shaperoute_api.graphs import MapDataUnavailableError

log = logging.getLogger(__name__)

# What the app is told where the server keeps no water for a sail.
NO_SAIL_WATER = (
    "No water for sailing is kept for this area: sailing routes are drawn only "
    "where the server has its water"
)


class FilesOnlyWater:
    """The water of `source` where its files cover the box asked, and
    MapDataUnavailableError where they do not: never a download. `source`
    is the API's ServerWater (paddling.py), which knows which boxes its
    files cover (`needs_download`)."""

    def __init__(self, source: WaterSource) -> None:
        self._source = source

    def needs_download(self, bbox: BBox) -> bool:
        """Never: what the files do not cover is not downloaded."""
        return False

    def elements(self, bbox: BBox) -> list[Element]:
        covered = getattr(self._source, "needs_download", None)
        if covered is None or covered(bbox):
            raise MapDataUnavailableError(NO_SAIL_WATER)
        return self._source.elements(bbox)


def plan_sail(request: RouteRequest, water: WaterSource) -> Plan:
    """The plan of a sailing `request` on `water`: the engine's route,
    closed, from the shore and checked in the sailor's band; no search, so
    no directions, and no alternatives. NoWaterError, WaterFitError and
    SeaDistanceError are ShapeNotDrawableError (errors.py)."""
    planned = plan_sailing(request, water)
    route = planned.route
    # No position: the log never has where a user is (API.md, «Grafi»).
    log.info(
        "under sail: %s %d m, scale %.2f, %s start, legs of %.0f m",
        request.shape,
        request.distance_m,
        route.scale,
        route.shore_access,
        route.approach_m,
    )
    return Plan(result=planned.result, search=None)
