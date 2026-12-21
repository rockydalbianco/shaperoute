"""From ICON's own cells to the regular grid of the wind job (TASK-533 part
D1a, ADR-0388 precisazione): each point takes its nearest cell, a point
outside the model takes nothing. Made-up cells, seeded: no network."""

from __future__ import annotations

import math

import numpy as np
import pytest

from shaperoute_api.winds.grid import Area
from shaperoute_api.winds.icosahedral import (
    EARTH_M_PER_DEG,
    nearest_cells,
    reach_m,
)

AREA = Area("test", 46.0, 46.5, 11.0, 11.8)


def scattered_cells(seed: int = 7) -> tuple[np.ndarray, np.ndarray]:
    """Cells some 2 km apart, scattered as triangles' centres, a little
    beyond the area on every side."""
    rng = np.random.default_rng(seed)
    count = 4000
    lat = rng.uniform(45.9, 46.6, count)
    lon = rng.uniform(10.9, 11.9, count)
    return lat, lon


def brute_nearest(
    cell_lat: np.ndarray, cell_lon: np.ndarray, lat: float, lon: float
) -> tuple[int, float]:
    dy = (cell_lat - lat) * EARTH_M_PER_DEG
    dx = (cell_lon - lon) * EARTH_M_PER_DEG * math.cos(math.radians(lat))
    distance = np.hypot(dx, dy)
    best = int(np.argmin(distance))
    return best, float(distance[best])


def test_every_point_takes_the_nearest_cell():
    lat, lon = scattered_cells()
    nearest = nearest_cells(lat, lon, AREA, 0.02)
    nlat, nlon = nearest.index.shape
    assert (nlat, nlon) == (26, 41)
    assert (nearest.lat0, nearest.lon0, nearest.dlat) == (46.0, 11.0, 0.02)
    for i in range(0, nlat, 3):
        for j in range(0, nlon, 4):
            best, _ = brute_nearest(lat, lon, 46.0 + i * 0.02, 11.0 + j * 0.02)
            assert nearest.index[i, j] == best


def test_the_values_follow_the_cells_and_nan_outside_the_model():
    # Cells over the western half only: the eastern points are outside.
    lat, lon = scattered_cells()
    west = lon < 11.3
    lat, lon = lat[west], lon[west]
    nearest = nearest_cells(lat, lon, AREA, 0.05)
    values = nearest.values(np.arange(len(lat), dtype=float))
    assert values.dtype == np.float32
    # The south-west corner: a cell's own number.
    best, _ = brute_nearest(lat, lon, 46.0, 11.0)
    assert values[0, 0] == best
    # Farther than the reach from every cell: nothing.
    assert np.isnan(values[:, -1]).all()
    assert (nearest.index[:, -1] == -1).all()
    _, far = brute_nearest(lat, lon, 46.0, 11.8)
    assert far > reach_m(AREA)


def test_longitudes_from_0_to_360_are_read_as_east_and_west():
    lat, lon = scattered_cells()
    turned = nearest_cells(lat, lon + 360.0, AREA, 0.1)
    plain = nearest_cells(lat, lon, AREA, 0.1)
    assert (turned.index == plain.index).all()
    across = Area("across", 46.0, 46.2, -0.2, 0.2)
    rng = np.random.default_rng(3)
    cell_lat = rng.uniform(45.9, 46.3, 500)
    cell_lon = rng.uniform(-0.3, 0.3, 500)
    nearest = nearest_cells(cell_lat, cell_lon % 360.0, across, 0.1)
    best, _ = brute_nearest(cell_lat, cell_lon, 46.0, -0.2)
    assert nearest.index[0, 0] == best


def test_values_of_another_grid_are_refused():
    lat, lon = scattered_cells()
    nearest = nearest_cells(lat, lon, AREA, 0.1)
    with pytest.raises(ValueError, match="cells"):
        nearest.values(np.zeros(len(lat) - 1))
    with pytest.raises(ValueError, match="CLAT and CLON"):
        nearest_cells(lat, lon[:-1], AREA, 0.1)


def test_the_reach_is_one_box_at_the_widest_latitude():
    assert reach_m(Area("equator", -1.0, 1.0, 0.0, 1.0), 0.1) == pytest.approx(
        0.1 * EARTH_M_PER_DEG * math.cos(math.radians(1.0))
    )
    assert reach_m(AREA, 0.1) == pytest.approx(
        0.1 * EARTH_M_PER_DEG * math.cos(math.radians(46.5))
    )
