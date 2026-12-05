"""From ICON's own cells to a regular grid (TASK-533 part D1a, ADR-0388
precisazione): since 2026-12-03 DWD gives ICON-D2 only on the model's
icosahedral cells (`gridType = unstructured_grid`), each a value with no
row or column, the cells' centres in two fields of their own, CLAT and
CLON. The wind job keeps a regular latitude–longitude grid (WindGrid), so
each point of the grid takes the value of the nearest cell's centre.

Numpy only, no k-d tree: the cells go into boxes of BOX_DEG, and a point
looks for its nearest cell in its own box and the eight around it. A cell
found that way is the nearest one whenever it lies within `reach_m`; a
point farther than that from every cell is outside the model and stays
NaN. Distances in metres on a local plane (latitude, and longitude times
the cosine of the latitude): at a few kilometres the error is nothing.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from shaperoute_api.winds.grid import Area

EARTH_M_PER_DEG = 111_195.0
# Boxes of the search: ICON-D2's cells are some 1.7 km apart, ICON-EU's
# some 5 km; a box of 0.1° holds tens of them.
BOX_DEG = 0.1
# Points looked for at once: keeps the candidates' table to some tens of MB.
CHUNK = 4096


@dataclass(frozen=True)
class Nearest:
    """For each point of a regular grid, the index of its nearest cell, or
    −1 outside the model. Rows south to north, columns west to east."""

    lat0: float
    lon0: float
    dlat: float
    dlon: float
    index: np.ndarray  # int32 (nlat, nlon)
    cells: int

    def values(self, cell_values: np.ndarray) -> np.ndarray:
        """The values of the cells on the grid, NaN outside the model."""
        if cell_values.shape != (self.cells,):
            raise ValueError(
                f"{cell_values.shape[0]} values for a grid of {self.cells} cells"
            )
        picked = cell_values.astype(np.float32)[np.maximum(self.index, 0)]
        picked[self.index < 0] = np.nan
        return picked


def reach_m(area: Area, box_deg: float = BOX_DEG) -> float:
    """How far a point is sure to find its nearest cell among the nine
    boxes around it: one box, east to west, at the area's widest latitude."""
    widest = max(abs(area.south), abs(area.north))
    return box_deg * EARTH_M_PER_DEG * math.cos(math.radians(widest))


def nearest_cells(
    cell_lat: np.ndarray,
    cell_lon: np.ndarray,
    area: Area,
    step_deg: float,
    box_deg: float = BOX_DEG,
) -> Nearest:
    """The nearest cell of each point of `area` every `step_deg`, from its
    south-west corner."""
    if cell_lat.shape != cell_lon.shape or cell_lat.ndim != 1:
        raise ValueError("CLAT and CLON do not match")
    cell_lat = cell_lat.astype(np.float64)
    cell_lon = ((cell_lon.astype(np.float64) + 180.0) % 360.0) - 180.0
    nlat = int(math.floor((area.north - area.south) / step_deg + 1e-9)) + 1
    nlon = int(math.floor((area.east - area.west) / step_deg + 1e-9)) + 1
    lats = area.south + np.arange(nlat) * step_deg
    lons = area.west + np.arange(nlon) * step_deg
    reach = reach_m(area, box_deg)

    # The cells near the area only, in boxes counted from the area's
    # corner one box out.
    margin = box_deg
    near = (
        (cell_lat >= area.south - margin)
        & (cell_lat <= area.north + margin)
        & (cell_lon >= area.west - margin)
        & (cell_lon <= area.east + margin)
    )
    kept = np.flatnonzero(near)
    south = area.south - margin
    west = area.west - margin
    rows = int(math.ceil((area.north - area.south + 2 * margin) / box_deg)) + 1
    cols = int(math.ceil((area.east - area.west + 2 * margin) / box_deg)) + 1
    box_i = np.clip(((cell_lat[kept] - south) / box_deg).astype(np.int64), 0, rows - 1)
    box_j = np.clip(((cell_lon[kept] - west) / box_deg).astype(np.int64), 0, cols - 1)
    box = box_i * cols + box_j
    order = np.argsort(box, kind="stable")
    kept, box = kept[order], box[order]
    counts = np.bincount(box, minlength=rows * cols)
    starts = np.concatenate(([0], np.cumsum(counts)[:-1]))
    widest = int(counts.max()) if len(counts) else 0
    # Each box's cells in one row, padded with −1.
    table = np.full((rows * cols, max(widest, 1)), -1, dtype=np.int64)
    slot = np.arange(len(box)) - starts[box]
    table[box, slot] = kept

    point_lat = np.repeat(lats, nlon)
    point_lon = np.tile(lons, nlat)
    index = np.full(nlat * nlon, -1, dtype=np.int32)
    offsets = [(di, dj) for di in (-1, 0, 1) for dj in (-1, 0, 1)]
    for first in range(0, len(point_lat), CHUNK):
        plat = point_lat[first : first + CHUNK]
        plon = point_lon[first : first + CHUNK]
        pi = ((plat - south) / box_deg).astype(np.int64)
        pj = ((plon - west) / box_deg).astype(np.int64)
        candidates = np.concatenate(
            [
                table[
                    np.clip(pi + di, 0, rows - 1) * cols + np.clip(pj + dj, 0, cols - 1)
                ]
                for di, dj in offsets
            ],
            axis=1,
        )
        valid = candidates >= 0
        safe = np.where(valid, candidates, 0)
        dy = (cell_lat[safe] - plat[:, None]) * EARTH_M_PER_DEG
        dx = (
            (cell_lon[safe] - plon[:, None])
            * EARTH_M_PER_DEG
            * np.cos(np.radians(plat))[:, None]
        )
        distance = np.where(valid, np.hypot(dx, dy), np.inf)
        best = np.argmin(distance, axis=1)
        rows_at = np.arange(len(plat))
        found = distance[rows_at, best] <= reach
        index[first : first + CHUNK] = np.where(
            found, candidates[rows_at, best], -1
        ).astype(np.int32)
    return Nearest(
        float(area.south),
        float(area.west),
        float(step_deg),
        float(step_deg),
        index.reshape(nlat, nlon),
        int(cell_lat.shape[0]),
    )
