"""The rules of a group shape (TASK-602 part A, ADR-0468): pure, no
database, network or clock.

`pieces_of` cuts the real route into pieces of equal length along it, as
`game_rules.pieces_of` cuts a shape of the game, but on the ground: the
lengths are metres on the plane tangent at the route's first point
(route_engine.geo), never degrees. The phone cuts the same way
(packages/shared-types/fixtures/group-shape-pieces.json holds a cut both
read).

`piece_done` says whether a run did a piece: the engine's own judge of a
track against a planned route (route_engine.track_score), here against the
piece alone. The engine does not change, and nothing here makes a route.
"""

from __future__ import annotations

import bisect
import math
from collections.abc import Sequence
from dataclasses import dataclass

from route_engine.geo import EARTH_RADIUS_M, LatLon
from route_engine.track_score import TrackNotScorableError, TrackPoint, score_track

# The pieces' ends, read between two points of the route: to the sixth
# decimal, a tenth of a metre.
POINT_DECIMALS = 6
# How much of a piece a run must cover to do it: the engine's `covered`,
# the share of the piece within TRACK_TOLERANCE_M of the track.
PIECE_COVERED = 0.8
# The sports that do each other's pieces: a run on foot does a piece on
# foot, a ride a piece by bike. Any other sport does only its own.
ON_FOOT: frozenset[str] = frozenset({"running", "walking", "hiking"})
BY_BIKE: frozenset[str] = frozenset(
    {"cycling", "gravel_biking", "mountain_biking", "e_biking"}
)


def _along(points: Sequence[LatLon]) -> list[float]:
    """The metres from the first point to each point, on the plane tangent
    at the first point: x east, y north, as route_engine.geo.latlon_to_local."""
    lat0, lon0 = points[0]
    east = EARTH_RADIUS_M * math.cos(math.radians(lat0))
    along = [0.0]
    for (lat_a, lon_a), (lat_b, lon_b) in zip(points, points[1:], strict=False):
        dx = math.radians(lon_b - lon_a) * east
        dy = math.radians(lat_b - lat_a) * EARTH_RADIUS_M
        along.append(along[-1] + math.sqrt(dx * dx + dy * dy))
    return along


def _rounded(point: LatLon) -> LatLon:
    return (round(point[0], POINT_DECIMALS), round(point[1], POINT_DECIMALS))


def _point_at(
    points: Sequence[LatLon], along: Sequence[float], metres: float
) -> LatLon:
    """The point `metres` along the route, on the segment it falls in. The
    plane is a linear map of (lat, lon) around one point, so a share of a
    segment on the plane is the same share of it in degrees."""
    if metres <= 0:
        return points[0]
    if metres >= along[-1]:
        return points[-1]
    i = bisect.bisect_right(along, metres) - 1
    side = along[i + 1] - along[i]
    share = (metres - along[i]) / side if side > 0 else 0.0
    (lat_a, lon_a), (lat_b, lon_b) = points[i], points[i + 1]
    return (lat_a + (lat_b - lat_a) * share, lon_a + (lon_b - lon_a) * share)


def length_m(points: Sequence[LatLon]) -> float:
    """The route's length, as pieces_of measures it."""
    return _along(points)[-1] if points else 0.0


def pieces_of(points: Sequence[LatLon], n: int) -> list[list[LatLon]]:
    """The route cut into `n` pieces of equal length along it, from its first
    point on: piece k (from 0) runs from k·L/n to (k+1)·L/n metres, L the
    route's length; the last ends at L itself. A piece has its two ends,
    read on the segment they fall in and rounded to POINT_DECIMALS, and the
    route's points strictly between them, as they are."""
    if n < 1:
        raise ValueError("a route is cut into at least one piece")
    if len(points) < 2:
        raise ValueError("a route has two points at least")
    along = _along(points)
    length = along[-1]
    pieces: list[list[LatLon]] = []
    for k in range(n):
        start = length * k / n
        end = length if k == n - 1 else length * (k + 1) / n
        piece = [_rounded(_point_at(points, along, start))]
        piece += [
            (float(p[0]), float(p[1]))
            for p, d in zip(points, along, strict=True)
            if start < d < end
        ]
        piece.append(_rounded(_point_at(points, along, end)))
        pieces.append(piece)
    return pieces


def same_sport(shape_activity: str, run_activity: str) -> bool:
    """Whether a run of `run_activity` may do a piece of a shape of
    `shape_activity`."""
    if shape_activity == run_activity:
        return True
    return any(
        shape_activity in family and run_activity in family
        for family in (ON_FOOT, BY_BIKE)
    )


@dataclass(frozen=True)
class PieceCheck:
    """How much of the piece the run covered, and whether that does it."""

    covered: float
    done: bool


def piece_done(
    track: Sequence[TrackPoint], piece: Sequence[LatLon], similarity: float
) -> PieceCheck:
    """The run's track judged against the piece: done when it covers at
    least PIECE_COVERED of it. A track the engine cannot judge (too short
    for the piece, no position to believe) covers nothing."""
    try:
        scored = score_track(track, piece, similarity)
    except TrackNotScorableError:
        return PieceCheck(covered=0.0, done=False)
    covered = round(float(scored.covered), 3)
    return PieceCheck(covered=covered, done=covered >= PIECE_COVERED)
