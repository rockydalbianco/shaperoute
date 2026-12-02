"""Whiskers as the eye sees them (TASK-447, ADR-0368).

retracing.py counts the pieces of the same edge a route runs twice. The
whiskers people see on the map are mostly not that: out on one pavement
and back on the other, out along a street and back along the parallel
one, and small loops, like the way to a nearby start and back by another
street. Here a whisker is any stretch of the route drawn close to another
stretch of it (validation.retraced, the visual retrace of §6), and any
small loop the route closes on itself; less what the shape itself draws
that way (the notch and the tip of a heart, the strokes of a butterfly).

A route is clean with whiskers up to CLEAN_SHARE of its length. For the
shapes that weigh their whiskers (optimizer.W_DOUBLED) a clean route is
shown first when its similarity is at least CLEAN_FLOOR, and 1% of
whiskers costs as much as 1 point of similarity (the user's choices,
TASK-447 part 0); below the floor the route of before stays.
"""

from __future__ import annotations

from collections.abc import Sequence

import numpy as np

from route_engine.geo import LatLon, latlon_to_local_array
from route_engine.validation import RETRACE_STEP_M, retraced

# The user's choices (TASK-447 part 0, 2026-12-02).
CLEAN_SHARE = 0.03  # a route with whiskers up to this share is clean
CLEAN_FLOOR = 0.85  # a clean route goes first only this alike or more
# Small loops: the route comes back within LOOP_NEAR_M of a point it
# passed LOOP_MIN_M to LOOP_MAX_M before, on the samples of
# validation.retraced. Under LOOP_MIN_M it is a corner; the whole route
# closing at its start is not a loop.
LOOP_STEP_M = RETRACE_STEP_M
LOOP_NEAR_M = 15.0
LOOP_MIN_M = 60.0
LOOP_MAX_M = 400.0


def _samples(points: Sequence[LatLon], step_m: float) -> np.ndarray:
    xy = latlon_to_local_array(points[0], np.array(points, dtype=float))
    cumulative = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))])
    s = np.arange(0.0, cumulative[-1], step_m)
    return np.column_stack(
        [np.interp(s, cumulative, xy[:, 0]), np.interp(s, cumulative, xy[:, 1])]
    )


def _drawn_twice(points: Sequence[LatLon]) -> np.ndarray:
    """For each sample, whether it is within reach of another stretch of
    the route (validation.retraced)."""
    if len(points) < 3:
        return np.zeros(0, bool)
    return retraced(points)


def _in_loops(points: Sequence[LatLon]) -> np.ndarray:
    """For each sample, whether it lies in a small loop: from a sample, the
    furthest later sample within LOOP_MIN_M..LOOP_MAX_M along the route and
    within LOOP_NEAR_M of it closes a loop, and the search goes on after
    it. The route's own closing, from near its start to near its end, is
    left out."""
    if len(points) < 3:
        return np.zeros(0, bool)
    p = _samples(points, LOOP_STEP_M)
    n = len(p)
    low = int(round(LOOP_MIN_M / LOOP_STEP_M))
    high = int(round(LOOP_MAX_M / LOOP_STEP_M))
    in_loop = np.zeros(n, bool)
    i = 0
    while i < n - low:
        window = p[i + low : min(n, i + high + 1)]
        close = np.nonzero(np.hypot(*(window - p[i]).T) < LOOP_NEAR_M)[0]
        if len(close):
            j = i + low + int(close[-1])
            closing = i < high and n - j <= high and j - i > n // 2
            if not closing:
                in_loop[i:j] = True
                i = j
                continue
        i += 1
    return in_loop


def _share(mask: np.ndarray) -> float:
    return float(mask.mean()) if len(mask) else 0.0


def drawn_twice_share(points: Sequence[LatLon]) -> float:
    """The share of the route within reach of another stretch of it: out
    and back on either pavement, or along two streets side by side."""
    return _share(_drawn_twice(points))


def loop_share(points: Sequence[LatLon]) -> float:
    """The share of the route in small loops."""
    return _share(_in_loops(points))


def raw_share(points: Sequence[LatLon]) -> float:
    """Whiskers of `points` before taking anything away: the share of the
    length drawn twice or in a small loop, each sample counted once."""
    twice, loops = _drawn_twice(points), _in_loops(points)
    if len(twice) != len(loops):  # the same samples; never, but safe
        return min(1.0, _share(twice) + _share(loops))
    return _share(twice | loops)


def whisker_share(
    points: Sequence[LatLon], shape: Sequence[LatLon] | None = None
) -> float:
    """The route's whiskers beyond those its placed `shape` draws itself,
    as a share of its length; 0 at least."""
    own = raw_share(shape) if shape else 0.0
    return max(0.0, raw_share(points) - own)


def clean(points: Sequence[LatLon], shape: Sequence[LatLon] | None = None) -> bool:
    return whisker_share(points, shape) <= CLEAN_SHARE
