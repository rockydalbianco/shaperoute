"""The registers of networks and activities (TASK-376, ADR-0320) give the
tables models.py and network.py wrote by hand before them, value for value
and in the same order: moving them drew no route otherwise
(services/api/tests/test_same_routes.py)."""

from __future__ import annotations

import ast
from pathlib import Path

import route_engine
from route_engine import models, network
from route_engine.activities import ENGINE_ACTIVITIES, ENGINE_ONLY
from route_engine.networks import NETWORKS_BY_NAME, bike, foot, hike, mtb, roller, wheel

ENGINE = Path(route_engine.__file__).parent

# The tables as they were written before the registers.
BEFORE_SUPPORTED = ("running", "cycling", "paddling", "swimming")
BEFORE_LIMITS = {
    "running": (1_000, 50_000),
    "cycling": (10_000, 30_000),
    "paddling": (1_000, 5_000),
    "swimming": (500, 3_000),
}
BEFORE_NETWORKS = {"running": "foot", "cycling": "bike"}
# Added since, each by a line of its register: a hike (TASK-377), an MTB
# ride (TASK-378), a skate (TASK-380), snowshoeing on the snow (TASK-413,
# in ENGINE_ONLY until its part A2), a wheelchair or a stroller (TASK-414).
SINCE_SUPPORTED = (
    "hiking",
    "mountain_biking",
    "inline_skating",
    "snowshoeing",
    "wheelchair",
)
SINCE_LIMITS = {
    "hiking": (1_000, 30_000),
    "mountain_biking": (10_000, 30_000),
    "inline_skating": (5_000, 30_000),
    "snowshoeing": (500, 3_000),
    "wheelchair": (1_000, 5_000),
}
# Drawn by the engine before the contract has it, by a line of ENGINE_ONLY:
# sailing (TASK-533 G1, ADR-0448), 2-10 nautical miles.
ENGINE_ONLY_LIMITS: dict[str, tuple[int, int]] = {"sailing": (3_704, 18_520)}
SINCE_NETWORKS = {
    "hiking": "hike",
    "mountain_biking": "mtb",
    "inline_skating": "roller",
    "wheelchair": "wheel",
}


def test_the_activities_are_those_of_before_in_their_order() -> None:
    assert models.SUPPORTED_ACTIVITIES == BEFORE_SUPPORTED + SINCE_SUPPORTED
    assert models.ACTIVITIES == (
        BEFORE_SUPPORTED + SINCE_SUPPORTED + tuple(ENGINE_ONLY_LIMITS)
    )
    assert list(models.DISTANCE_LIMITS_M.items()) == [
        *BEFORE_LIMITS.items(),
        *SINCE_LIMITS.items(),
        *ENGINE_ONLY_LIMITS.items(),
    ]
    assert (models.MIN_DISTANCE_M, models.MAX_DISTANCE_M) == (1_000, 50_000)
    assert models.WATER_ACTIVITIES == {"paddling", "swimming", "sailing"}
    assert models.DRAWN_ON_WATER == {"swimming"}
    assert models.SNOW_ACTIVITIES == {"snowshoeing"}
    assert models.FREE_ACTIVITIES == {"paddling", "swimming", "sailing", "snowshoeing"}


def test_the_networks_are_those_of_before() -> None:
    assert list(network.NETWORKS.items()) == [
        *BEFORE_NETWORKS.items(),
        *SINCE_NETWORKS.items(),
    ]
    assert network.FILTERS == {
        "foot": network.FOOT_FILTER,
        "bike": network.BIKE_FILTER,
        "hike": hike.HIKE_FILTER,
        "mtb": network.BIKE_FILTER,
        "roller": roller.ROLLER_FILTER,
        "wheel": wheel.WHEEL_FILTER,
    }
    assert network.FOOT_NETWORK_NAME == "foot"
    assert network.BIKE_NETWORK_NAME == "bike"
    # The names of before are still read from network.py.
    assert network.rideable is bike.rideable
    assert network.download_bike_graph is bike.download_bike_graph


def test_every_activity_is_on_a_network_of_the_register_or_on_the_water() -> None:
    # ... or on the snow (TASK-413), never two of them.
    drawn = (*ENGINE_ACTIVITIES, *ENGINE_ONLY)
    names = [activity.name for activity in drawn]
    assert len(names) == len(set(names))
    for activity in drawn:
        free = activity.on_water or activity.on_snow
        assert (activity.network is None) == free, activity.name
        assert not (activity.on_water and activity.on_snow), activity.name
        assert activity.network is None or activity.network in NETWORKS_BY_NAME
        assert not activity.drawn_on_water or activity.on_water
        low, high = activity.distance_m
        assert 0 < low < high, activity.name


def test_every_network_is_registered_under_its_own_name() -> None:
    assert NETWORKS_BY_NAME == {
        "foot": foot.NETWORK,
        "bike": bike.NETWORK,
        "hike": hike.NETWORK,
        "mtb": mtb.NETWORK,
        "roller": roller.NETWORK,
        "wheel": wheel.NETWORK,
    }
    for name, registered in NETWORKS_BY_NAME.items():
        assert registered.name == name


def test_the_source_of_an_activity_is_its_network_s() -> None:
    source = network.OsmnxSource.for_activity(Path("cache"), "cycling")
    assert (source.network_name, source.custom_filter) == ("bike", bike.BIKE_FILTER)
    source = network.OsmnxSource.for_activity(Path("cache"), "running")
    assert (source.network_name, source.custom_filter) == ("foot", foot.FOOT_FILTER)
    source = network.OsmnxSource.for_activity(Path("cache"), "mountain_biking")
    assert (source.network_name, source.custom_filter) == ("mtb", bike.BIKE_FILTER)
    source = network.OsmnxSource.for_activity(Path("cache"), "inline_skating")
    assert (source.network_name, source.custom_filter) == (
        "roller",
        roller.ROLLER_FILTER,
    )


def test_one_way_streets_are_a_property_of_the_network() -> None:
    # Before TASK-378 only the bike network's name kept them (ADR-0322).
    assert {name: n.by_bike for name, n in NETWORKS_BY_NAME.items()} == {
        "foot": False,
        "bike": True,
        "hike": False,
        "mtb": True,
        "roller": False,
        "wheel": False,
    }
    for name, registered in NETWORKS_BY_NAME.items():
        graph = network.Graph(network=name)
        assert network.one_way_streets(graph) is registered.by_bike
    assert not network.one_way_streets(network.Graph())
    assert not network.one_way_streets(network.Graph(network="elsewhere"))


def _imports(path: Path) -> set[str]:
    found: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text("utf-8"))):
        if isinstance(node, ast.ImportFrom) and node.module:
            found.add(node.module)
        elif isinstance(node, ast.Import):
            found.update(alias.name for alias in node.names)
    return found


def test_the_registers_import_nothing_that_draws() -> None:
    # A network or an activity is data and its own rules: what draws reads
    # them, never the other way round, so a register has no import loop.
    allowed = {"route_engine.activities", "route_engine.networks"}
    for folder in ("activities", "networks"):
        for path in sorted((ENGINE / folder).glob("*.py")):
            ours = {m for m in _imports(path) if m.startswith("route_engine")}
            assert all(m.rpartition(".")[0] in allowed or m in allowed for m in ours), (
                path.name,
                ours,
            )
