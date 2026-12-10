"""The quality factor in the costs of the network (TASK-601, ADR-0467):
nothing preferred, or a graph built before its edges kept the tags, and the
costs are the lengths as before, float for float."""

from __future__ import annotations

import networkx as nx
import numpy as np
import pytest

from route_engine.models import InvalidRequestError, RouteRequest
from route_engine.network import _corridor_costs
from route_engine.quality import TAGGED, W_BUSY, W_FOOT, preferring

ORIGIN = (46.0, 11.0)


def _graph(tagged: bool) -> nx.MultiDiGraph:
    """Three roads in a row, about 111 m each: a busy one without a
    sidewalk, a plain street, a footway."""
    graph = nx.MultiDiGraph(crs="epsg:4326")
    if tagged:
        graph.graph[TAGGED] = True
    for i in range(4):
        graph.add_node(i, y=46.0 + i * 0.001, x=11.0)
    roads = [
        {"highway": "secondary", "length": 111.2},
        {"highway": "residential", "length": 111.2},
        {"highway": "footway", "length": 111.2},
    ]
    for i, data in enumerate(roads):
        graph.add_edge(i, i + 1, **data)
        graph.add_edge(i + 1, i, **data)
    return graph


OUTLINE = np.array([[0.0, 0.0], [0.0, 400.0]])


def _costs(graph: nx.MultiDiGraph) -> dict[tuple[int, int], float]:
    return _corridor_costs(graph, ORIGIN, OUTLINE, 0.0, 50.0)


def test_nothing_preferred_is_the_length() -> None:
    graph = _graph(tagged=True)
    assert _costs(graph) == {key: 111.2 for key in _costs(graph)}


def test_quiet_weighs_the_roads() -> None:
    graph = _graph(tagged=True)
    with preferring(["quiet"]):
        costs = _costs(graph)
    assert costs[0, 1] == pytest.approx(111.2 * (1 + W_BUSY))
    assert costs[1, 2] == 111.2
    assert costs[2, 3] == pytest.approx(111.2 * (1 - W_FOOT))
    # Kept per preference: back to nothing preferred, back to the lengths.
    assert set(_costs(graph).values()) == {111.2}


def test_an_old_graph_is_left_as_it_is() -> None:
    graph = _graph(tagged=False)
    with preferring(["quiet"]):
        assert set(_costs(graph).values()) == {111.2}


def test_the_request_takes_known_preferences_only() -> None:
    asked = RouteRequest(start=ORIGIN, distance_m=5000, shape="heart")
    assert asked.prefer == ()
    RouteRequest(start=ORIGIN, distance_m=5000, shape="heart", prefer=("quiet",))
    with pytest.raises(InvalidRequestError, match="green"):
        RouteRequest(start=ORIGIN, distance_m=5000, shape="heart", prefer=("green",))
