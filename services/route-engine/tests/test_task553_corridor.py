"""The corridor faster, the same costs bit for bit (TASK-553 part M-b).

Each road point is now measured only against the sides of the outline that
can be its nearest. The distances are checked here against the code that
measured every side, kept below as it was, on synthetic points and outlines
(empty cells, long sides, points on the outline) and on the costs of a
whole graph. The routes themselves are checked by the proof of the API
(services/api/tests/test_same_routes.py).
"""

from __future__ import annotations

import numpy as np
import pytest
from test_kept_per_graph import TRENTO, _town

from route_engine import network
from route_engine.network import _corridor_costs, _distance_to_polyline_pruned
from route_engine.optimizer import SHAPE_POINTS
from route_engine.shapes import SHAPES, get_shape

# --- The code of before, as it was ---


def distance_before(polyline: np.ndarray, points: np.ndarray) -> np.ndarray:
    a, b = polyline[:-1], polyline[1:]
    ab = b - a
    ab2 = np.maximum((ab**2).sum(axis=1), 1e-12)
    ax, ay, abx, aby = a[:, 0], a[:, 1], ab[:, 0], ab[:, 1]
    result = np.empty(len(points))
    chunk = max(1, 2**20 // max(1, len(a)))
    for s in range(0, len(points), chunk):
        px = points[s : s + chunk, 0][:, None]
        py = points[s : s + chunk, 1][:, None]
        t = np.clip(((px - ax) * abx + (py - ay) * aby) / ab2, 0.0, 1.0)
        d = np.hypot(px - (ax + t * abx), py - (ay + t * aby))
        result[s : s + chunk] = d.min(axis=1)
    return result


def _same(polyline: np.ndarray, points: np.ndarray) -> None:
    got = _distance_to_polyline_pruned(polyline, points)
    assert got.tolist() == distance_before(polyline, points).tolist()


def _outline(name: str, size_m: float, turn_deg: float) -> np.ndarray:
    t = np.radians(turn_deg)
    turn = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
    return np.array(get_shape(name)(SHAPE_POINTS)) * size_m @ turn.T


# --- Synthetic points and outlines ---


@pytest.mark.parametrize("size_m", [40.0, 900.0, 2500.0])
@pytest.mark.parametrize("turn_deg", [0.0, 37.0])
def test_every_shape_gives_the_distances_of_before(
    size_m: float, turn_deg: float
) -> None:
    rng = np.random.default_rng(553)
    points = rng.uniform(-2.5 * size_m, 2.5 * size_m, (8000, 2))
    for name in SHAPES:
        _same(_outline(name, size_m, turn_deg), points)


def test_points_far_apart_leave_most_cells_empty() -> None:
    rng = np.random.default_rng(1)
    points = np.vstack(
        [
            rng.normal((-4000.0, -3000.0), 30.0, (3000, 2)),
            rng.normal((5000.0, 4000.0), 30.0, (3000, 2)),
            [[0.0, 0.0]],
        ]
    )
    for name in ("heart", "star", "cat"):
        _same(_outline(name, 2000.0, 0.0), points)


def test_long_sides_and_a_side_of_no_length() -> None:
    rng = np.random.default_rng(2)
    points = rng.uniform(-12_000, 12_000, (20_000, 2))
    long = np.array([[-10_000, -9000], [11_000, 8000], [-9000, 10_000]], float)
    still = np.array([[0, 0], [500, 0], [500, 0], [500, 700], [0, 0]], float)
    for polyline in (long, still):
        _same(polyline, points)


def test_points_on_the_outline() -> None:
    outline = _outline("star", 1500.0, 12.0)
    middles = (outline[:-1] + outline[1:]) / 2
    rng = np.random.default_rng(3)
    points = np.vstack([outline, middles, rng.uniform(-3000, 3000, (5000, 2))])
    _same(outline, points)
    assert (_distance_to_polyline_pruned(outline, outline) == 0.0).all()


def test_every_side_as_near_as_the_others() -> None:
    # The middle of a circle: every side can be the nearest, nothing is left
    # out, the measure of before is used as it is.
    circle = _outline("circle", 3000.0, 0.0)
    rng = np.random.default_rng(4)
    _same(circle, rng.uniform(-50, 50, (4000, 2)))


def test_pairs_measured_a_few_at_a_time(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(network, "_CORRIDOR_PAIRS", 997)
    rng = np.random.default_rng(5)
    _same(_outline("heart", 2000.0, 0.0), rng.uniform(-5000, 5000, (6000, 2)))


@pytest.mark.parametrize("cell_m", [1.0, 25.0, 400.0, 5000.0])
def test_any_cell_size_gives_the_same(
    cell_m: float, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(network, "CORRIDOR_CELL_M", cell_m)
    rng = np.random.default_rng(6)
    _same(_outline("cat", 1800.0, 64.0), rng.uniform(-4000, 4000, (6000, 2)))


def test_few_points_one_side_none_and_not_numbers() -> None:
    outline = _outline("heart", 1000.0, 0.0)
    _same(outline, np.array([[123.0, -456.0]]))
    _same(outline[:2], np.random.default_rng(7).uniform(-2000, 2000, (500, 2)))
    assert len(_distance_to_polyline_pruned(outline, np.empty((0, 2)))) == 0
    odd = np.array([[0.0, 0.0], [np.nan, 5.0], [3.0, np.inf]])
    got = _distance_to_polyline_pruned(outline, odd)
    want = distance_before(outline, odd)
    assert np.array_equal(got, want, equal_nan=True)


# --- The costs of a whole graph ---


@pytest.mark.parametrize("name", ["heart", "star", "circle"])
@pytest.mark.parametrize("band_m", [15.0, 120.0])
def test_corridor_costs_are_those_of_before(
    name: str, band_m: float, monkeypatch: pytest.MonkeyPatch
) -> None:
    graph = _town(TRENTO)
    outline = _outline(name, 700.0, 20.0)
    costs = _corridor_costs(graph, TRENTO, outline, 4.0, band_m)
    monkeypatch.setattr(network, "_distance_to_polyline_pruned", distance_before)
    assert costs == _corridor_costs(graph, TRENTO, outline, 4.0, band_m)
