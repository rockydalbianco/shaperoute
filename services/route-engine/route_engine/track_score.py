"""Score of a track that was run, from 0 to 100 (docs/ROUTE_ENGINE.md §5).

The route says how much the plan looks like the shape (`similarity`); the
track says how much of the plan was run, and nothing else (`fidelity`).
The score is the two together, so running the planned route exactly scores
what the route scored (ADR-0090).

A word with the pen up (TASK-197) is judged on its letters alone: the run is
compared with the route without its walks, and the positions on a walk are
not counted, nor those on the straight line a paused recording draws from
where a walk begins to where it ends.
"""

from __future__ import annotations

import math
import xml.etree.ElementTree as ET
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

import numpy as np

from route_engine.geo import LatLon, haversine_m, latlon_to_local_array
from route_engine.network import distance_to_polyline, distance_to_segments
from route_engine.pen_up import Walk, drawn_pieces, walks_problem

# How far a position may be from the planned route and still be on it: the
# opposite pavement plus the error of a GPS between houses, as the app's
# OFF_ROUTE_M (ADR-0070).
TRACK_TOLERANCE_M = 40.0
# A position less sure than this says nothing about where the runner was.
MAX_ACCURACY_M = 40.0
# No runner is faster: a position that asks for more is a GPS jump. A faster
# sport says its own limit (`clean_track`, TASK-707).
MAX_SPEED_MPS = 12.0
# Under the limit of a faster sport, a position no runner reaches is either the
# sport's speed or a jump of the GPS (`_is_jump`). The track comes back from a
# jump: going by it is over JUMP_DETOUR times as long as going straight on, and
# either turning back there would take over 2 g (JUMP_MPS2), or both the way out
# and the way back are faster than JUMP_MPS, where the positions are too few to
# say how hard the turn is. Berms, gybes and carved turns stay under both; a
# glider's steepest spirals do not, and lose some of their positions.
JUMP_DETOUR = 1.5
JUMP_MPS2 = 2 * 9.81
JUMP_MPS = 20.0
# The positions looked at after it: ten seconds of a phone's GPS.
JUMP_LOOK_AHEAD = 10
# Positions closer than this to the one before add nothing.
MIN_STEP_M = 1.0
# Spacing of the samples along route and track, in metres.
SAMPLE_STEP_M = 10.0
# A track shorter than this share of the planned route is not a drawing yet.
MIN_TRACK_SHARE = 0.10


class TrackNotScorableError(ValueError):
    """The track cannot have a score; the message says why."""


@dataclass(frozen=True)
class TrackPoint:
    lat: float
    lon: float
    # Seconds, on any clock: only differences are used. None when unknown.
    time_s: float | None = None
    # Radius of the GPS error in metres. None when unknown.
    accuracy_m: float | None = None

    @property
    def latlon(self) -> LatLon:
        return self.lat, self.lon


@dataclass(frozen=True)
class TrackScore:
    # 0 to 100: round(100 * similarity of the route * fidelity).
    score: int
    # Harmonic mean of `covered` and `on_route`, from 0 to 1.
    fidelity: float
    # Share of the planned route with the track within TRACK_TOLERANCE_M.
    covered: float
    # Share of the track within TRACK_TOLERANCE_M of the planned route.
    on_route: float
    # Length of the cleaned track, in metres.
    distance_m: float


def _believed(point: TrackPoint) -> bool:
    """Whether the GPS says where `point` is, and is sure enough of it."""
    uncertain = point.accuracy_m is not None and point.accuracy_m > MAX_ACCURACY_M
    return math.isfinite(point.lat) and math.isfinite(point.lon) and not uncertain


def _is_jump(
    last: TrackPoint, point: TrackPoint, after: Sequence[TrackPoint], before_mps: float
) -> bool:
    """Whether `point`, reached from `last` faster than a runner, is a jump of
    the GPS: at one of the positions `after` it the track is back, by a way too
    long, and too hard a turn or too fast, for a body to have gone by `point`.
    With none after it, when it is twice as fast as the step before it."""
    if last.time_s is None or point.time_s is None:
        return False
    out_m = haversine_m(last.latlon, point.latlon)
    out_s = point.time_s - last.time_s
    out_mps = out_m / out_s
    later = [
        (p.latlon, p.time_s - point.time_s)
        for p in after
        if _believed(p) and p.time_s is not None and p.time_s > point.time_s
    ]
    if not later:
        return out_mps > 2 * before_mps
    for i, (back, back_s) in enumerate(later):
        back_m = haversine_m(point.latlon, back)
        straight_m = haversine_m(last.latlon, back)
        if out_m + back_m <= JUMP_DETOUR * straight_m:
            continue
        back_mps = back_m / back_s
        # From one speed to the other, between the middles of the two ways.
        turn_mps2 = (out_mps + back_mps) / ((out_s + back_s) / 2)
        if turn_mps2 <= JUMP_MPS2 and min(out_mps, back_mps) <= JUMP_MPS:
            continue
        if i + 1 == len(later):
            return True
        # `point` or `back` is out of place: the one the way on is shorter without.
        then = later[i + 1][0]
        without_m = straight_m + haversine_m(back, then)
        if without_m < out_m + haversine_m(point.latlon, then):
            return True
    return False


def clean_track(
    track: Sequence[TrackPoint], max_speed_mps: float = MAX_SPEED_MPS
) -> list[TrackPoint]:
    """`track` without the positions that are not where the runner was:
    too uncertain, repeated, or a jump no runner makes.

    `max_speed_mps` is the most the sport goes, a runner's unless said
    (TASK-707). In a faster sport a position no runner reaches is kept up to
    it, unless it is a jump of the GPS all the same (`_is_jump`)."""
    kept: list[TrackPoint] = []
    before_mps = 0.0  # of the step to the last one kept
    for i, point in enumerate(track):
        if not _believed(point):
            continue
        step_mps = 0.0
        if kept:
            last = kept[-1]
            step_m = haversine_m(last.latlon, point.latlon)
            if step_m < MIN_STEP_M:
                continue
            if point.time_s is not None and last.time_s is not None:
                elapsed_s = point.time_s - last.time_s
                if elapsed_s <= 0:
                    continue
                step_mps = step_m / elapsed_s
                if step_mps > max_speed_mps:
                    continue
                if step_mps > MAX_SPEED_MPS:
                    after = track[i + 1 : i + 1 + JUMP_LOOK_AHEAD]
                    if _is_jump(last, point, after, before_mps):
                        continue
        before_mps = step_mps
        kept.append(point)
    return kept


def _length(xy: np.ndarray) -> float:
    return float(np.hypot(*np.diff(xy, axis=0).T).sum())


def _local(origin: LatLon, points: Sequence[LatLon]) -> np.ndarray:
    return latlon_to_local_array(origin, np.array(points, dtype=float))


def _sides(lines: Sequence[np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    """The sides of several lines, never one from a line to the next; a
    line of one point is a side of no length."""
    starts = [xy[:-1] if len(xy) > 1 else xy for xy in lines]
    ends = [xy[1:] if len(xy) > 1 else xy for xy in lines]
    return np.vstack(starts), np.vstack(ends)


def _dense(xy: np.ndarray) -> np.ndarray:
    """Points every SAMPLE_STEP_M along a polyline, both ends included."""
    cumulative = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))])
    n = max(2, math.ceil(cumulative[-1] / SAMPLE_STEP_M) + 1)
    targets = np.linspace(0.0, cumulative[-1], n)
    return np.column_stack(
        [
            np.interp(targets, cumulative, xy[:, 0]),
            np.interp(targets, cumulative, xy[:, 1]),
        ]
    )


def score_track(
    track: Sequence[TrackPoint],
    route: Sequence[LatLon],
    similarity: float,
    walks: Sequence[Walk] = (),
    max_speed_mps: float = MAX_SPEED_MPS,
) -> TrackScore:
    """Score the `track` run along the planned `route`, whose similarity to
    its shape is `similarity` (RouteResult.points and .similarity); with the
    `walks` of a word with the pen up (RouteResult.walks), against its
    letters alone. The track is cleaned first, with the most the sport goes
    (`clean_track`).

    Raises TrackNotScorableError when there is too little track to judge.
    """
    if len(route) < 2:
        raise TrackNotScorableError("the planned route has fewer than 2 points")
    if not 0.0 <= similarity <= 1.0:
        raise ValueError(f"similarity must be in [0, 1], got {similarity}")
    problem = walks_problem(walks, len(route))
    if problem is not None:
        raise ValueError(problem)
    clean = clean_track(track, max_speed_mps)
    if len(clean) < 2:
        raise TrackNotScorableError(
            f"the track has {len(clean)} usable positions, 2 are needed"
        )

    origin = route[0]
    # The letters of a word with the pen up; the whole route otherwise.
    pieces = [_local(origin, piece) for piece in drawn_pieces(route, walks)]
    run = _local(origin, [p.latlon for p in clean])
    planned_m, run_m = sum(_length(piece) for piece in pieces), _length(run)
    if run_m < MIN_TRACK_SHARE * planned_m:
        raise TrackNotScorableError(
            f"the track is {run_m:.0f} m long, less than {MIN_TRACK_SHARE:.0%} "
            f"of the {planned_m:.0f} m planned"
        )

    to_track = distance_to_polyline(run, np.vstack([_dense(p) for p in pieces]))
    samples = _dense(run)
    to_route = distance_to_segments(*_sides(pieces), samples)
    counted = np.ones(len(samples), bool)
    if walks:
        # Walked, or the straight line of a recording paused meanwhile.
        ways = [_local(origin, route[a : b + 1]) for a, b in walks]
        ways += [_local(origin, [route[a], route[b]]) for a, b in walks]
        on_walk = distance_to_segments(*_sides(ways), samples) <= TRACK_TOLERANCE_M
        counted = ~on_walk | (to_route <= TRACK_TOLERANCE_M)
    covered = float((to_track <= TRACK_TOLERANCE_M).mean())
    near = to_route[counted] <= TRACK_TOLERANCE_M
    on_route = float(near.mean()) if len(near) else 0.0
    total = covered + on_route
    fidelity = 0.0 if total == 0 else 2 * covered * on_route / total
    return TrackScore(
        score=round(100 * similarity * fidelity),
        fidelity=fidelity,
        covered=covered,
        on_route=on_route,
        distance_m=run_m,
    )


def _local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def read_gpx_track(text: str) -> list[TrackPoint]:
    """The track points of a GPX document, in order, with their time when
    the file has it. Raises TrackNotScorableError when it is not a GPX."""
    try:
        root = ET.fromstring(text)
    except ET.ParseError as exc:
        raise TrackNotScorableError(f"not a GPX file: {exc}") from None
    points: list[TrackPoint] = []
    first: datetime | None = None
    for element in root.iter():
        if _local_name(element.tag) != "trkpt":
            continue
        try:
            lat, lon = float(element.attrib["lat"]), float(element.attrib["lon"])
        except (KeyError, ValueError):
            raise TrackNotScorableError(
                "a track point has no valid lat and lon"
            ) from None
        time_s: float | None = None
        for child in element:
            if _local_name(child.tag) == "time" and child.text:
                try:
                    when = datetime.fromisoformat(child.text.strip())
                except ValueError:
                    break
                if when.tzinfo is None:
                    break
                first = first or when
                time_s = (when - first).total_seconds()
                break
        points.append(TrackPoint(lat, lon, time_s))
    return points
