"""The zone graphs of each activity (TASK-190, ADR-0153).

A running route is drawn on the foot network, a cycling route on the bike
network: each has its own cached zones (`foot_*`, `bike_*`), and the engine
refuses a graph of another network (`network.check_network`). The API keeps
one ZoneGraphs for each and gives a route the one of its activity. What has
no activity, the themed routes and the directions of a route of "Explore",
is on foot, as before. A paddling route has no network: it is drawn on the
water of the cache (paddling.ServerWater, TASK-191). Nor has a snowshoe
route: it is drawn on the snow of the cache (snowshoeing.ServerSnow,
TASK-413).
"""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path

from route_engine.models import (
    FREE_ACTIVITIES,
    SNOW_ACTIVITIES,
    SUPPORTED_ACTIVITIES,
    WATER_ACTIVITIES,
    InvalidRequestError,
)
from route_engine.network import OsmnxSource, download_box
from route_engine.optimizer import GraphLoader
from route_engine.sailing import ACTIVITY as SAILING
from route_engine.walking import API_ACTIVITIES, drawn_as
from route_engine.water import WaterSource

from shaperoute_api.graphs import MAX_ZONES, ZoneGraphs
from shaperoute_api.paddling import ServerWater
from shaperoute_api.sailing import FilesOnlyWater
from shaperoute_api.snowshoeing import ServerSnow, SnowGround
from shaperoute_api.sports import API_SPORTS

# Zones kept in memory, for each activity on roads: each sport says it
# (shaperoute_api/sports, TASK-376), MAX_ZONES when it does not. A bike zone
# is two to three times the area of a foot zone: one at a time.
ZONES_IN_MEMORY: dict[str, int] = {
    sport.activity: sport.zones.in_memory or MAX_ZONES
    for sport in API_SPORTS
    if sport.zones is not None
}
# The activities of the contract drawn on roads, each on its network's zones;
# the others are drawn on the water (TASK-191) or on the snow (TASK-413).
ROAD_ACTIVITIES: tuple[str, ...] = tuple(
    activity for activity in SUPPORTED_ACTIVITIES if activity not in FREE_ACTIVITIES
)


def check_supported(activity: str) -> None:
    """The activities of the contract (walking.API_ACTIVITIES: those of
    models.SUPPORTED_ACTIVITIES and the walk, TASK-371): the engine may draw
    more, which the API does not offer before it gives them their network."""
    if activity not in API_ACTIVITIES:
        raise InvalidRequestError(
            f"unsupported activity {activity!r}; "
            f"choose one of: {', '.join(API_ACTIVITIES)}"
        )


class ActivityGraphs:
    """One graph loader for each activity of the contract on roads, the
    water for those on the water, and the snow for those on the snow."""

    def __init__(
        self,
        graphs: Mapping[str, GraphLoader],
        water: WaterSource | None = None,
        snow: SnowGround | None = None,
    ) -> None:
        self._graphs = dict(graphs)
        self.water = water
        self.snow = snow

    @classmethod
    def from_cache(cls, cache_dir: Path) -> ActivityGraphs:
        """Each activity's zones in `cache_dir`, the water in its `water/`
        folder and the snow in its `snow/` folder, with the heights in
        `heights/`, downloaded there when missing, as the CLI does
        (OsmnxSource.for_activity, water.OverpassWaterSource,
        snow.OverpassSnowSource, heights.TerrariumTiles). A zone not cached
        is downloaded wider than the request, on a grid (download_box)."""
        return cls(
            {
                activity: ZoneGraphs(
                    OsmnxSource.for_activity(cache_dir, activity),
                    max_zones=ZONES_IN_MEMORY[activity],
                    widen=download_box,
                )
                for activity in ROAD_ACTIVITIES
            },
            water=ServerWater(cache_dir),
            snow=ServerSnow(cache_dir),
        )

    def for_activity(self, activity: str) -> GraphLoader:
        check_supported(activity)
        # A walk on the foot network of a run, its zones already in memory.
        graphs = self._graphs.get(drawn_as(activity))
        if graphs is None:
            raise InvalidRequestError(f"no {activity} routes on this API")
        return graphs


# What the API is given to draw with: the graphs of each activity, or, in
# the tests, one graph loader for every route.
Graphs = ActivityGraphs | GraphLoader
# What a route is drawn on: the roads of its network, the water, or the snow.
Ground = GraphLoader | WaterSource | SnowGround


def source_for(graphs: Graphs, activity: str) -> GraphLoader:
    """The graphs a route of `activity` is drawn on: those of its network,
    or the only ones there are; on a network not its own the engine refuses
    to draw it (WrongNetworkError, an engine_error)."""
    if isinstance(graphs, ActivityGraphs):
        return graphs.for_activity(activity)
    return graphs


def water_for(graphs: Graphs, activity: str) -> WaterSource:
    """The water a route of `activity` is drawn on (TASK-191): an API with
    one graph loader only, as the tests give, has none. A sail's is the same
    water read from its files only (sailing.FilesOnlyWater, TASK-533 G2b)."""
    check_supported(activity)
    water = graphs.water if isinstance(graphs, ActivityGraphs) else None
    if water is None:
        raise InvalidRequestError(f"no {activity} routes on this API")
    if activity == SAILING:
        return FilesOnlyWater(water)
    return water


def snow_for(graphs: Graphs, activity: str) -> SnowGround:
    """The snow a route of `activity` is drawn on (TASK-413): an API with
    one graph loader only, as the tests give, has none."""
    check_supported(activity)
    snow = graphs.snow if isinstance(graphs, ActivityGraphs) else None
    if snow is None:
        raise InvalidRequestError(f"no {activity} routes on this API")
    return snow


def ground_for(graphs: Graphs, activity: str) -> Ground:
    """What a route of `activity` is drawn on: the water for one on the water
    (models.WATER_ACTIVITIES), the snow for one on the snow
    (models.SNOW_ACTIVITIES), else the graphs of its network."""
    if activity in WATER_ACTIVITIES:
        return water_for(graphs, activity)
    if activity in SNOW_ACTIVITIES:
        return snow_for(graphs, activity)
    return source_for(graphs, activity)
