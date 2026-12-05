"""The engine faster, the same answers bit for bit (TASK-553 part M-a).

Each piece made faster is checked here against the code it replaced, kept
below as it was: the nearest nodes and the zones found through a window of
x instead of measuring every node, the sides drawn twice measured all at
once, the outlines read on first use, OSMnx imported only for a GraphML,
and the second run of a search that weighs its whiskers reusing what the
first one measured. The routes themselves are checked by the proof of the
API (services/api/tests/test_same_routes.py).
"""

from __future__ import annotations

import pickle
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import networkx as nx
import numpy as np
import pytest
from test_kept_per_graph import FIXTURE, LEVICO, TRENTO, _town

from route_engine import optimizer
from route_engine.geo import LatLon, latlon_to_local, latlon_to_local_array
from route_engine.network import (
    FileSource,
    _node_table,
    _NodeFinder,
    area_around,
    distance_to_segments,
    nearest_nodes,
    twice_drawn,
)
from route_engine.optimizer import SHAPE_POINTS, doubled_weight, search, tilt_limit
from route_engine.shapes import SHAPES, get_shape

ENGINE = Path(__file__).resolve().parents[1]


# --- The code of before, as it was ---


def nearest_before(
    graph: Any, points: Sequence[LatLon]
) -> tuple[list[Any], list[float]]:
    origin = points[0]
    node_ids, latlon = _node_table(graph)
    local = latlon_to_local_array(origin, latlon)
    nearest: list[Any] = []
    distances: list[float] = []
    for point in points:
        x, y = latlon_to_local(origin, point)
        d = np.hypot(local[:, 0] - x, local[:, 1] - y)
        i = int(np.argmin(d))
        nearest.append(node_ids[i])
        distances.append(float(d[i]))
    return nearest, distances


def zone_before(
    graph: Any, origin: LatLon, anchor: LatLon, radius_m: float
) -> tuple[np.ndarray, np.ndarray]:
    _, latlon = _node_table(graph)
    xy = latlon_to_local_array(origin, latlon)
    ax, ay = latlon_to_local(origin, anchor)
    d = np.hypot(xy[:, 0] - ax, xy[:, 1] - ay)
    zone = np.flatnonzero(d <= radius_m)
    if len(zone) == 0:
        zone = np.array([int(np.argmin(d))])
    return zone, d[zone]


def twice_before(xy: np.ndarray, near_m: float = 1.0) -> np.ndarray:
    a, b = xy[:-1], xy[1:]
    ab = b - a
    middles = (a + b) / 2
    twice = np.zeros(len(a), bool)
    for i, middle in enumerate(middles):
        back = (ab @ ab[i]) < 0
        if back.any():
            d = distance_to_segments(a[back], b[back], middle[None])
            twice[i] = bool(d[0] <= near_m)
    return twice


# --- Graphs ---


def _scattered(n: int, seed: int, half_m: float = 4000.0) -> nx.MultiDiGraph:
    """`n` nodes at random around Trento, some sharing a place exactly and
    some a longitude: ties for the nearest node, in graph order."""
    rng = np.random.default_rng(seed)
    xy = rng.uniform(-half_m, half_m, (n, 2))
    xy[n // 2 : n // 2 + 20] = xy[:20]  # the same place twice
    xy[n // 3 : n // 3 + 20, 0] = xy[20:40, 0]  # the same longitude
    graph = nx.MultiDiGraph()
    for i, (x, y) in enumerate(xy):
        lat = TRENTO[0] + y / 111_195.0
        lon = TRENTO[1] + x / (111_195.0 * np.cos(np.radians(TRENTO[0])))
        graph.add_node(i, y=float(lat), x=float(lon))
    return graph


def _points(seed: int, count: int, half_m: float) -> list[LatLon]:
    rng = np.random.default_rng(seed)
    out = []
    for x, y in rng.uniform(-half_m, half_m, (count, 2)):
        lat = TRENTO[0] + y / 111_195.0
        lon = TRENTO[1] + x / (111_195.0 * np.cos(np.radians(TRENTO[0])))
        out.append((float(lat), float(lon)))
    return out


GRAPHS = {
    "scattered": lambda: _scattered(5000, 553),
    "town": lambda: _town(TRENTO),
    "levico": lambda: FileSource(FIXTURE).load(area_around([LEVICO])),
}


@pytest.mark.parametrize("name", list(GRAPHS))
def test_nearest_nodes_are_those_of_before(name: str) -> None:
    graph = GRAPHS[name]()
    _, latlon = _node_table(graph)
    centre = (float(latlon[:, 0].mean()), float(latlon[:, 1].mean()))
    near = [
        (p[0] - TRENTO[0] + centre[0], p[1] - TRENTO[1] + centre[1])
        for p in _points(1, 200, 3000.0)
    ]
    far = [(centre[0] + 0.2, centre[1] - 0.3), (centre[0] - 1.0, centre[1] + 2.0)]
    nodes = [tuple(map(float, latlon[i])) for i in range(0, len(latlon), 37)]
    for points in (near, near[::-1] + far, [*nodes, *far]):
        assert nearest_nodes(graph, points) == nearest_before(graph, points)


def test_a_tie_gives_the_first_node_in_graph_order() -> None:
    graph = nx.MultiDiGraph()
    for i, lon in enumerate([11.0, 11.002, 11.001, 11.002, 11.001]):
        graph.add_node(i, y=46.0, x=lon)
    points = [(46.0, 11.0015), (46.0, 11.0005), (46.0, 11.002)]
    assert nearest_nodes(graph, points) == nearest_before(graph, points)
    assert nearest_nodes(graph, points)[0][1] == 2


def test_an_empty_graph_fails_as_before() -> None:
    with pytest.raises(IndexError):
        nearest_before(nx.MultiDiGraph(), [TRENTO])
    with pytest.raises(IndexError):
        nearest_nodes(nx.MultiDiGraph(), [TRENTO])


@pytest.mark.parametrize("name", list(GRAPHS))
@pytest.mark.parametrize("radius", [0.5, 30.0, 120.0, 900.0])
def test_zones_are_those_of_before(name: str, radius: float) -> None:
    graph = GRAPHS[name]()
    _, latlon = _node_table(graph)
    origin = tuple(map(float, latlon[0]))
    finder = _NodeFinder(graph, origin)
    for anchor in _points(7, 60, 3500.0):
        anchor = (anchor[0] - TRENTO[0] + origin[0], anchor[1] - TRENTO[1] + origin[1])
        ax, ay = latlon_to_local(origin, anchor)
        zone, d = finder.within(ax, ay, radius)
        if len(zone) == 0:
            i, distance = finder.nearest(ax, ay)
            zone, d = np.array([i]), np.array([distance])
        before_zone, before_d = zone_before(graph, origin, anchor, radius)
        assert zone.tolist() == before_zone.tolist()
        assert d.tolist() == before_d.tolist()


# --- Sides drawn twice ---


@pytest.mark.parametrize("size_m", [1.0, 750.0, 2500.0])
@pytest.mark.parametrize("turn_deg", [0.0, 37.0, 90.0])
def test_sides_drawn_twice_are_those_of_before(size_m: float, turn_deg: float) -> None:
    t = np.radians(turn_deg)
    turn = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
    for name in SHAPES:
        xy = np.array(get_shape(name)(SHAPE_POINTS)) * size_m @ turn.T
        for near in (1e-9, 1.0, 40.0):
            assert (
                twice_drawn(xy, near).tolist() == twice_before(xy, near).tolist()
            ), name


def test_sides_drawn_twice_on_a_square_and_a_long_line() -> None:
    square = np.array([[0, 0], [3.1, 2.7], [0.4, 5.8], [-2.7, 3.1], [0, 0]], float)
    stroke = np.array([[0, 0], [10, 0], [20, 0], [10, 0], [0, 0]], float)
    rng = np.random.default_rng(3)
    long = np.vstack([rng.uniform(-50, 50, (3000, 2)), [[0.0, 0.0]]])
    long[0] = long[-1]
    for xy in (square, stroke, long, square[:1], square[:2]):
        assert twice_drawn(xy).tolist() == twice_before(xy).tolist()


# --- Read when needed ---


def _fresh(code: str) -> str:
    """`code` run in a new interpreter with this engine first."""
    done = subprocess.run(
        [sys.executable, "-c", code],
        capture_output=True,
        text=True,
        check=True,
        cwd=ENGINE,
        env={"PYTHONPATH": str(ENGINE), "PATH": ""},
    )
    return done.stdout.strip()


def test_importing_the_shapes_reads_no_outline() -> None:
    out = _fresh(
        "import route_engine.shapes as s; e = s.SHAPES._entries;"
        "print(sum(not isinstance(v, s._OnFirstUse) for v in e.values()));"
        "s.get_shape('cat');"
        "print(sum(not isinstance(v, s._OnFirstUse) for v in e.values()))"
    )
    assert out.split() == ["2", "3"]  # the circle and the heart, then the cat


def test_a_shape_read_on_first_use_is_the_outline_of_its_file() -> None:
    from route_engine.shapes import OUTLINES
    from route_engine.shapes.outline import read_outline

    for name in ("cat", "star", "sun"):
        assert get_shape(name)(SHAPE_POINTS) == read_outline(OUTLINES / f"{name}.json")(
            SHAPE_POINTS
        )


def test_a_zone_read_from_its_pickle_does_not_import_osmnx(tmp_path: Path) -> None:
    graphml = tmp_path / "zone.graphml"
    graphml.write_text("not read")
    graph = nx.MultiDiGraph()
    graph.add_node(1, y=46.0, x=11.0)
    graphml.with_suffix(".pickle").write_bytes(pickle.dumps(graph))
    out = _fresh(
        "import sys; from pathlib import Path;"
        "from route_engine.network import read_graph;"
        f"g = read_graph(Path({str(graphml)!r}));"
        "print(len(g), 'osmnx' in sys.modules)"
    )
    assert out == "1 False"


# --- The two runs of a search that weighs its whiskers ---


class _NeverKept(dict):  # type: ignore[type-arg]
    """A memo that never remembers: each value is worked out again."""

    def __contains__(self, key: object) -> bool:
        return False

    def __setitem__(self, key: object, value: object) -> None:
        super().__setitem__("last", value)

    def __getitem__(self, key: object) -> Any:
        return super().__getitem__("last")


def _summary(found: optimizer.Search) -> list[tuple[Any, ...]]:
    return [
        (a.placement, a.scale_m, a.similarity, a.cost, a.whiskers, a.route.points)
        for a in [found.best, *found.attempts]
    ]


# Searches on the town of Trento. Whether the first run of one is already
# clean, with no second run to compare, depends on the platform and on the
# versions of numpy, networkx and osmnx (TASK-577: on the server's, the heart
# at 6000 m is clean on Linux and not on the Mac). Each case without a second
# run is skipped; test_some_search_has_a_second_run keeps at least one.
SECOND_RUN_CASES = [
    (name, distance_m)
    for name in ("heart", "star")
    for distance_m in (4000.0, 6000.0, 8000.0)
]


def _second_run_search(
    name: str, distance_m: float, monkeypatch: pytest.MonkeyPatch
) -> tuple[Any, list[bool]]:
    """A function drawing the search of the case, and the runs it makes, each
    noted as whether it weighs its whiskers."""
    graph = _town(TRENTO)
    shape = tuple(get_shape(name)(SHAPE_POINTS))
    runs: list[bool] = []
    inner = optimizer._search

    def counted(*args: Any, **kwargs: Any) -> optimizer.Search:
        runs.append(kwargs.get("whiskers", False))
        return inner(*args, **kwargs)

    monkeypatch.setattr(optimizer, "_search", counted)

    def go() -> optimizer.Search:
        return search(
            graph,
            shape,
            TRENTO,
            distance_m,
            max_traces=8,
            tilted_traces=4,
            max_tilt_deg=tilt_limit(name),
            doubled=doubled_weight(name),
        )

    return go, runs


def test_some_search_has_a_second_run(monkeypatch: pytest.MonkeyPatch) -> None:
    clean = []
    for name, distance_m in SECOND_RUN_CASES:
        go, runs = _second_run_search(name, distance_m, monkeypatch)
        go()
        if True not in runs:
            clean.append(f"{name} {distance_m:.0f} m")
    assert len(clean) < len(
        SECOND_RUN_CASES
    ), "every first route was clean, no second run to compare: " + ", ".join(clean)


@pytest.mark.parametrize(("name", "distance_m"), SECOND_RUN_CASES)
def test_the_second_run_gives_what_measuring_again_gives(
    name: str, distance_m: float, monkeypatch: pytest.MonkeyPatch
) -> None:
    go, runs = _second_run_search(name, distance_m, monkeypatch)
    kept = go()
    if True not in runs:
        pytest.skip(f"{name} at {distance_m:.0f} m is clean here: no second run")

    class Forgetful(optimizer._Shared):
        def __post_init__(self) -> None:
            self.similarities = _NeverKept()
            self.whiskers = _NeverKept()
            self.road_fits = _NeverKept()

    monkeypatch.setattr(optimizer, "_Shared", Forgetful)
    assert _summary(go()) == _summary(kept)
