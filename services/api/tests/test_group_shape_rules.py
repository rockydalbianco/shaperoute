"""The pure rules of a group shape (TASK-602 part A, ADR-0468): the cut of a
real route into pieces of equal length, in metres, the same as the phone's
(packages/shared-types/fixtures/group-shape-pieces.json), and the judge of a
run against a piece. No database, network or clock."""

from __future__ import annotations

import json
import math
from pathlib import Path

import pytest
from route_engine.geo import haversine_m
from route_engine.track_score import TrackPoint

from shaperoute_api.group_shape_rules import (
    PIECE_COVERED,
    length_m,
    piece_done,
    pieces_of,
    same_sport,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
# A loop in Trento, about 1.6 km.
LOOP = [
    (46.067, 11.1215),
    (46.0702, 11.1231),
    (46.0716, 11.1262),
    (46.0689, 11.1276),
    (46.0664, 11.1247),
    (46.067, 11.1215),
]


def walked(line: list[tuple[float, float]], step_m: float = 5.0) -> list[TrackPoint]:
    """A track along `line`, a fix every `step_m`, at 3 m/s."""
    fixes: list[TrackPoint] = []
    seconds = 0.0
    for (lat_a, lon_a), (lat_b, lon_b) in zip(line, line[1:], strict=False):
        side = haversine_m((lat_a, lon_a), (lat_b, lon_b))
        steps = max(1, math.ceil(side / step_m))
        for k in range(steps):
            share = k / steps
            fixes.append(
                TrackPoint(
                    lat=lat_a + (lat_b - lat_a) * share,
                    lon=lon_a + (lon_b - lon_a) * share,
                    time_s=seconds,
                    accuracy_m=5.0,
                )
            )
            seconds += side / steps / 3.0
    fixes.append(TrackPoint(lat=line[-1][0], lon=line[-1][1], time_s=seconds))
    return fixes


def test_the_pieces_are_of_equal_length_and_join_end_to_start() -> None:
    for n in (1, 2, 3, 7, 20):
        pieces = pieces_of(LOOP, n)
        assert len(pieces) == n
        total = length_m(LOOP)
        for piece in pieces:
            # Each piece's own plane differs by centimetres from the route's.
            assert length_m(piece) == pytest.approx(total / n, abs=0.5)
        assert pieces[0][0] == LOOP[0]
        assert pieces[-1][-1] == LOOP[-1]
        for before, after in zip(pieces, pieces[1:], strict=False):
            assert before[-1] == after[0]


def test_the_cut_is_in_metres_not_in_degrees() -> None:
    # North 0.001° (111 m), then east 0.001° (77 m at 46°): half the route is
    # 94 m, in the first leg; in degrees it would be the corner.
    route = [(46.0, 11.0), (46.001, 11.0), (46.001, 11.001)]
    first, second = pieces_of(route, 2)
    middle = first[-1]
    assert middle == second[0]
    assert middle[1] == 11.0
    assert haversine_m(route[0], middle) == pytest.approx(length_m(route) / 2, abs=0.5)


def test_the_pieces_keep_the_route_s_points_and_round_only_their_ends() -> None:
    pieces = pieces_of(LOOP, 3)
    inside = [p for piece in pieces for p in piece[1:-1]]
    assert all(p in LOOP for p in inside)
    for piece in pieces:
        for lat, lon in (piece[0], piece[-1]):
            assert round(lat, 6) == lat and round(lon, 6) == lon


def test_the_phone_cuts_the_same() -> None:
    example = json.loads((FIXTURES / "group-shape-pieces.json").read_text("utf-8"))
    points = [(lat, lon) for lat, lon in example["points"]]
    for cut in example["cuts"]:
        expected = [[(lat, lon) for lat, lon in piece] for piece in cut["pieces"]]
        assert pieces_of(points, cut["n"]) == expected


def test_a_cut_needs_a_route_and_a_piece() -> None:
    with pytest.raises(ValueError):
        pieces_of(LOOP, 0)
    with pytest.raises(ValueError):
        pieces_of(LOOP[:1], 2)


def test_the_sports_of_a_family_draw_each_other_s_pieces() -> None:
    assert same_sport("running", "running")
    assert same_sport("running", "walking")
    assert same_sport("hiking", "running")
    assert same_sport("cycling", "gravel_biking")
    assert not same_sport("running", "cycling")
    assert not same_sport("paddling", "swimming")
    assert same_sport("paddling", "paddling")


def test_a_run_along_the_piece_draws_it() -> None:
    piece = pieces_of(LOOP, 3)[1]
    check = piece_done(walked(piece), piece, 0.94)
    assert check.done
    assert check.covered >= PIECE_COVERED


def test_a_run_along_half_the_piece_does_not() -> None:
    piece = pieces_of(LOOP, 2)[0]
    half = pieces_of(piece, 2)[0]
    check = piece_done(walked(half), piece, 0.94)
    assert not check.done
    assert 0.3 < check.covered < PIECE_COVERED


def test_a_run_elsewhere_or_too_short_covers_nothing() -> None:
    first, second = pieces_of(LOOP, 2)
    far = [(lat + 0.01, lon) for lat, lon in first]
    assert piece_done(walked(far), first, 0.94).covered == 0.0
    # A few metres: the engine cannot judge it, and nothing is raised.
    stub = walked(first)[:3]
    assert piece_done(stub, first, 0.94) == piece_done([], first, 0.94)
    assert not piece_done(stub, first, 0.94).done
    # Another piece of the same route is not this one.
    assert not piece_done(walked(second), first, 0.94).done
