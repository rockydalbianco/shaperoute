import math
import random
import re
from pathlib import Path

import networkx as nx
import numpy as np
import pytest

import route_engine.__main__ as cli
import route_engine.track_score as track_score
from route_engine.__main__ import main
from route_engine.export_gpx import to_gpx
from route_engine.geo import haversine_m, local_to_latlon
from route_engine.track_score import (
    JUMP_LOOK_AHEAD,
    MAX_ACCURACY_M,
    MIN_STEP_M,
    TrackNotScorableError,
    TrackPoint,
    clean_track,
    read_gpx_track,
    score_track,
)

LEVICO = (46.0122, 11.2986)
SIMILARITY = 0.88


def _square(side_m: float = 1000.0, step_m: float = 20.0) -> list[tuple[float, float]]:
    """A closed square route from LEVICO, a point every `step_m`."""
    n = int(side_m / step_m)
    xy = (
        [(i * step_m, 0.0) for i in range(n)]
        + [(side_m, i * step_m) for i in range(n)]
        + [(side_m - i * step_m, side_m) for i in range(n)]
        + [(0.0, side_m - i * step_m) for i in range(n)]
        + [(0.0, 0.0)]
    )
    return [local_to_latlon(LEVICO, x, y) for x, y in xy]


def _track(points: list[tuple[float, float]]) -> list[TrackPoint]:
    """`points` run at 20 m every 8 s, 2.5 m/s."""
    return [TrackPoint(lat, lon, time_s=8.0 * i) for i, (lat, lon) in enumerate(points)]


def _moved(points: list[tuple[float, float]], east_m: float, north_m: float) -> list:
    return [local_to_latlon((lat, lon), east_m, north_m) for lat, lon in points]


def test_the_planned_route_run_exactly_scores_what_the_route_scored() -> None:
    route = _square()
    scored = score_track(_track(route), route, SIMILARITY)
    assert scored.score == round(SIMILARITY * 100)
    assert scored.fidelity == pytest.approx(1.0)
    assert scored.covered == pytest.approx(1.0)
    assert scored.distance_m == pytest.approx(4000.0, rel=1e-3)


def test_ten_metres_of_gps_noise_cost_at_most_five_points() -> None:
    route = _square()
    noise = np.random.default_rng(111).normal(0.0, 10.0, size=(len(route), 2))
    noisy = [
        local_to_latlon(point, east, north)
        for point, (east, north) in zip(route, noise, strict=True)
    ]
    # No times: 10 m of noise every 20 m is not a run at a steady pace.
    track = [TrackPoint(lat, lon) for lat, lon in noisy]
    exact = score_track(_track(route), route, SIMILARITY).score
    assert exact - 5 <= score_track(track, route, SIMILARITY).score <= exact


def test_half_the_route_covers_half_and_scores_less() -> None:
    route = _square()
    half = score_track(_track(route[: len(route) // 2]), route, SIMILARITY)
    assert half.covered == pytest.approx(0.5, abs=0.03)
    assert half.on_route == pytest.approx(1.0)
    assert half.score < round(SIMILARITY * 100) - 20


def test_a_detour_lowers_the_score_without_lowering_the_cover() -> None:
    route = _square()
    away = [local_to_latlon(LEVICO, -20.0 * i, -20.0 * i) for i in range(1, 40)]
    detour = score_track(_track(away[::-1] + route), route, SIMILARITY)
    assert detour.covered == pytest.approx(1.0)
    assert detour.on_route < 0.85
    assert detour.score < round(SIMILARITY * 100)


def test_a_track_somewhere_else_scores_zero() -> None:
    route = _square()
    elsewhere = _moved(route, 5000.0, 5000.0)
    scored = score_track(_track(elsewhere), route, SIMILARITY)
    assert scored.score == 0
    assert scored.covered == 0.0


def test_the_parallel_street_is_not_the_route() -> None:
    route = _square()
    beside = score_track(_track(_moved(route, 60.0, 60.0)), route, SIMILARITY)
    assert beside.score < round(SIMILARITY * 100) / 2


@pytest.mark.parametrize(
    ("track", "reason"),
    [
        ([], "0 usable positions"),
        ([TrackPoint(*LEVICO)], "1 usable positions"),
        (_track(_square()[:10]), "less than 10%"),
    ],
)
def test_an_empty_or_too_short_track_has_no_score(
    track: list[TrackPoint], reason: str
) -> None:
    with pytest.raises(TrackNotScorableError, match=reason):
        score_track(track, _square(), SIMILARITY)


def test_a_route_without_a_line_cannot_score_a_track() -> None:
    with pytest.raises(TrackNotScorableError, match="planned route"):
        score_track(_track(_square()), [LEVICO], SIMILARITY)


def test_cleaning_drops_uncertain_repeated_and_impossible_positions() -> None:
    a = TrackPoint(*LEVICO, time_s=0.0, accuracy_m=5.0)
    b = TrackPoint(*local_to_latlon(LEVICO, 20.0, 0.0), time_s=8.0, accuracy_m=5.0)
    c = TrackPoint(*local_to_latlon(LEVICO, 40.0, 0.0), time_s=16.0, accuracy_m=5.0)
    uncertain = TrackPoint(
        *local_to_latlon(LEVICO, 30.0, 0.0), time_s=10.0, accuracy_m=MAX_ACCURACY_M + 1
    )
    repeated = TrackPoint(b.lat, b.lon, time_s=9.0, accuracy_m=5.0)
    jump = TrackPoint(*local_to_latlon(LEVICO, 20.0, 900.0), time_s=12.0)
    not_a_number = TrackPoint(float("nan"), LEVICO[1], time_s=13.0)
    track = [a, b, uncertain, repeated, jump, not_a_number, c]
    assert clean_track(track) == [a, b, c]


def test_a_gps_jump_does_not_change_the_score() -> None:
    route = _square()
    track = _track(route)
    lat, lon = local_to_latlon(LEVICO, 3000.0, 3000.0)
    track.insert(50, TrackPoint(lat, lon, time_s=8.0 * 49 + 4.0))
    assert score_track(track, route, SIMILARITY) == score_track(
        _track(route), route, SIMILARITY
    )


# --- A sport faster than a run (TASK-707) ---

# As the API asks for a day on skis (track_speeds.py).
SKI_MPS = 200 / 3.6


def _metres(track: list[TrackPoint]) -> float:
    return sum(
        haversine_m(a.latlon, b.latlon) for a, b in zip(track, track[1:], strict=False)
    )


def _going(*legs: tuple[float, float, float]) -> list[TrackPoint]:
    """A position a second along `legs`, each (seconds, metres a second,
    degrees turned a second), from LEVICO to the north to begin with."""
    x = y = heading = 0.0
    xy = [(x, y)]
    for seconds, speed_mps, turn_deg in legs:
        for _ in range(round(seconds * 10)):
            heading += math.radians(turn_deg) / 10
            x += speed_mps * math.sin(heading) / 10
            y += speed_mps * math.cos(heading) / 10
            xy.append((x, y))
    return [
        TrackPoint(*local_to_latlon(LEVICO, x, y), time_s=float(k), accuracy_m=5.0)
        for k, (x, y) in enumerate(xy[::10])
    ]


def _off(point: TrackPoint, east_m: float, north_m: float) -> TrackPoint:
    lat, lon = local_to_latlon(point.latlon, east_m, north_m)
    return TrackPoint(lat, lon, point.time_s, point.accuracy_m)


def _cleaned_before(track: list[TrackPoint]) -> list[TrackPoint]:
    """clean_track as it was before TASK-707, for every sport."""
    kept: list[TrackPoint] = []
    for point in track:
        if not (math.isfinite(point.lat) and math.isfinite(point.lon)):
            continue
        if point.accuracy_m is not None and point.accuracy_m > MAX_ACCURACY_M:
            continue
        if kept:
            last = kept[-1]
            step_m = haversine_m(last.latlon, point.latlon)
            if step_m < MIN_STEP_M:
                continue
            if point.time_s is not None and last.time_s is not None:
                elapsed_s = point.time_s - last.time_s
                if elapsed_s <= 0 or step_m / elapsed_s > 12.0:
                    continue
        kept.append(point)
    return kept


@pytest.mark.parametrize("seed", range(20))
def test_a_run_is_cleaned_as_before_position_by_position(seed: int) -> None:
    # Speeds about the limit, jumps, positions uncertain, with no place, with
    # no time or with one gone back.
    rnd = random.Random(seed)
    track = []
    legs = [(20, rnd.uniform(0, 16), rnd.uniform(-9, 9)) for _ in range(20)]
    for point in _going(*legs):
        size_m = rnd.choice([0.5, 0.5, 0.5, 4.0, 30.0, 500.0])
        point = _off(point, rnd.gauss(0, size_m), rnd.gauss(0, size_m))
        lat, time_s, accuracy_m = point.lat, point.time_s, point.accuracy_m
        strange = rnd.random()
        if strange < 0.02:
            lat = math.nan
        elif strange < 0.04:
            time_s = None
        elif strange < 0.06:
            time_s = max(0.0, (time_s or 0.0) - 3)
        elif strange < 0.10:
            accuracy_m = rnd.choice([None, math.nan, 40.0, 41.0])
        track.append(TrackPoint(lat, point.lon, time_s, accuracy_m))
    cleaned = clean_track(track)
    assert [id(p) for p in cleaned] == [id(p) for p in _cleaned_before(track)]
    assert 2 < len(cleaned) < len(track)


def test_a_faster_sport_keeps_its_fast_stretches_with_its_own_limit() -> None:
    # A lift, then a piste at 72 km/h: a runner's limit drops the piste.
    day = _going((60, 5, 0), (90, 20, 3), (60, 5, 0), (90, 20, -3))
    assert _metres(clean_track(day)) < 0.75 * _metres(day)
    assert clean_track(day, SKI_MPS) == day
    # Faster than its own limit, it is the GPS again.
    assert len(clean_track(day, 15.0)) < len(day)


@pytest.mark.parametrize("speed_mps", [5.0, 9.0, 12.5, 15.0, 18.0, 22.0, 28.0])
@pytest.mark.parametrize("size_m", [20, 40, 60, 80, 120, 200, 500, 5000])
def test_a_jump_goes_in_a_faster_sport_too(size_m: float, speed_mps: float) -> None:
    # All north, so that a position out of place is east or west of the line.
    day = _going((60, 5, 0), (60, speed_mps, 0), (60, 5, 0))
    for turn in range(24):
        angle = 2 * math.pi * turn / 24
        jump = _off(day[90], size_m * math.sin(angle), size_m * math.cos(angle))
        cleaned = clean_track([*day[:90], jump, *day[91:]], SKI_MPS)
        added_m = _metres(cleaned) - _metres(day)
        aside_m = max(haversine_m(p.latlon, (p.lat, LEVICO[1])) for p in cleaned)
        assert cleaned[-1] == day[-1]
        if size_m >= 60:  # gone, in any direction
            assert abs(added_m) < 0.1 and aside_m < 0.1, turn
        else:  # as little as the GPS's own error
            assert -0.1 < added_m <= 1.5 * size_m, turn


def test_a_jump_after_standing_still_goes_too() -> None:
    # No position for half a minute, as the phone sends one every 5 m: the jump
    # is slow from the last one, and quick from the next.
    lift = _going((60, 5, 0))
    after = [TrackPoint(p.lat, p.lon, (p.time_s or 0) + 30, 5.0) for p in lift[31:]]
    jump = _off(after[0], 900.0, 0.0)
    assert clean_track([*lift[:31], jump, *after[1:]], SKI_MPS) == [
        *lift[:31],
        *after[1:],
    ]


def test_the_last_position_is_judged_by_the_step_before_it() -> None:
    # Nothing after it says whether it is a jump: a ride that ends downhill
    # keeps it, a skier who stood still for half a minute does not.
    ride = _going((60, 8, 0), (60, 15, 0))
    assert clean_track(ride, 25.0) == ride
    lift = _going((60, 5, 0))
    away = _off(lift[-1], 900.0, 0.0)
    indoors = TrackPoint(away.lat, away.lon, time_s=90.0, accuracy_m=30.0)
    lost = TrackPoint(away.lat, away.lon, time_s=91.0, accuracy_m=90.0)
    assert clean_track([*lift, indoors], SKI_MPS) == lift
    assert clean_track([*lift, indoors, lost], SKI_MPS) == lift


@pytest.mark.parametrize("fixes", [2, 3])
@pytest.mark.parametrize("size_m", [60.0, 150.0, 1000.0])
def test_a_jump_of_a_few_seconds_on_a_lift_goes_whole(
    fixes: int, size_m: float
) -> None:
    lift = _going((120, 5, 0))
    away = [_off(point, size_m, 0.0) for point in lift[60 : 60 + fixes]]
    assert clean_track([*lift[:60], *away, *lift[60 + fixes :]], SKI_MPS) == [
        *lift[:60],
        *lift[60 + fixes :],
    ]


def test_a_jump_between_sparse_positions_leaves_little() -> None:
    # A flight as an IGC file has it, a position every 5 to 10 seconds. A jump
    # that goes and comes back faster than 72 km/h is gone; a slower one is
    # within what a wing does.
    flight = _going((600, 13, 0))
    for every in (5, 8, 10):
        sparse = flight[::every]
        for size_m in (150, 300, 450, 700):
            for turn in range(12):
                angle = 2 * math.pi * turn / 12
                jump = _off(
                    sparse[30], size_m * math.sin(angle), size_m * math.cos(angle)
                )
                cleaned = clean_track([*sparse[:30], jump, *sparse[31:]], 50.0)
                added_m = _metres(cleaned) - _metres(sparse)
                assert added_m < 2 * 20.0 * every, (every, size_m, turn)


# (seconds, metres a second, degrees a second): the ways of sports that go
# over 43 km/h and turn hard, none a jump; each ends straight.
TURNS = {
    # By road bike: 58 km/h, brakes, 10 m of radius at 25 km/h.
    "hairpin": [
        *[(30, 16, 0), (1, 13, 0), (1, 9, 0), (4.5, 7, 40)],
        *[(3, 10, 0), (30, 16, 0)],
    ],
    # In a bike park: banked half turns on 8 m of radius at 42 km/h, 1.7 g.
    "berms": [
        *[(5, 13, 0), (2.1, 11.7, 84), (5, 13, 0), (2.1, 11.7, -84)] * 10,
        (40, 13, 0),
    ],
    # On skis at 72 km/h, 45 degrees a second at the most.
    "piste": [*[(2, 20, 45), (2, 20, -45)] * 20, (40, 20, 0)],
    # Carved across the whole piste on a board: 50 km/h, 1.9 g.
    "carved": [*[(2.1, 14, 77), (2.1, 14, -77)] * 20, (40, 14, 0)],
    # A windsurfer's gybe: half a turn in four seconds.
    "gybe": [(30, 14, 0), (4, 8, 45), (40, 14, 0)],
    # A kite's: 65 km/h on 17 m of radius, 1.9 g.
    "kite": [
        *[(12, 18, 0), (3, 18, 60), (12, 18, 0), (3, 18, -60)] * 10,
        (40, 18, 0),
    ],
    # A thermal, a turn in 16 seconds, then a glide with the wind behind.
    "thermal": [(160, 11, 22.5), (120, 19, 0)],
    # A sprint and a dead stop.
    "stop": [(30, 18, 0), (30, 0, 0)],
}


@pytest.mark.parametrize("name", TURNS)
def test_a_real_turn_is_no_jump(name: str) -> None:
    # Whole at a position a second, and at one every two to ten.
    track = _going(*TURNS[name])
    for every in (1, 2, 3, 4, 5, 8, 10):
        thinner = track[::every]
        cleaned = clean_track(thinner, SKI_MPS)
        assert _metres(cleaned) == pytest.approx(_metres(thinner), abs=1.0), every


def test_a_steep_spiral_loses_little() -> None:
    # The one real turn harder than 2 g: half a minute of it, 80 degrees a
    # second on 13 m of radius, at the end of a flight.
    flight = _going((600, 11, 22.5), (600, 14, 0), (30, 18, 80))
    kept_m = _metres(clean_track(flight, 50.0))
    assert 0.98 * _metres(flight) < kept_m <= _metres(flight)


def test_only_a_few_positions_are_looked_at_after_each(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # A track of thousands of positions in a few seconds, all fast: the work
    # stays in proportion to their number.
    measured = 0

    def counted(a: tuple[float, float], b: tuple[float, float]) -> float:
        nonlocal measured
        measured += 1
        return haversine_m(a, b)

    monkeypatch.setattr(track_score, "haversine_m", counted)
    track = [
        TrackPoint(*local_to_latlon(LEVICO, 1.5 * k, 0.0), time_s=0.05 * k)
        for k in range(2000)
    ]
    assert clean_track(track, SKI_MPS) == track
    assert measured <= len(track) * (2 + 2 * JUMP_LOOK_AHEAD)


def test_a_fast_ride_is_scored_with_its_own_limit() -> None:
    # The square ridden at 54 km/h, right-angled corners and all.
    route = _square()
    ride = [
        TrackPoint(lat, lon, time_s=i * 20 / 15) for i, (lat, lon) in enumerate(route)
    ]
    walked = score_track(_track(route), route, SIMILARITY)
    assert score_track(ride, route, SIMILARITY, max_speed_mps=25.0) == walked
    # With a runner's limit most of it was not there to judge.
    assert score_track(ride, route, SIMILARITY).score < walked.score / 2


def test_a_gpx_track_is_read_with_its_times() -> None:
    gpx = """<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
 <trk><trkseg>
  <trkpt lat="46.0122" lon="11.2986"><time>2026-09-30T08:00:00Z</time></trkpt>
  <trkpt lat="46.0123" lon="11.2987"><time>2026-09-30T08:00:05Z</time></trkpt>
  <trkpt lat="46.0124" lon="11.2988"/>
 </trkseg></trk>
</gpx>"""
    assert read_gpx_track(gpx) == [
        TrackPoint(46.0122, 11.2986, 0.0),
        TrackPoint(46.0123, 11.2987, 5.0),
        TrackPoint(46.0124, 11.2988, None),
    ]


@pytest.mark.parametrize(
    "text",
    ["not xml at all", '<gpx><trk><trkseg><trkpt lat="x"/></trkseg></trk></gpx>'],
)
def test_a_file_that_is_not_a_gpx_track_says_so(text: str) -> None:
    with pytest.raises(TrackNotScorableError):
        read_gpx_track(text)


# --- --score-track: the CLI scores a recorded run ---


def _grid(spacing_m: float = 50.0, half_m: float = 2000.0) -> nx.MultiDiGraph:
    """Streets every 50 m around LEVICO, both directions."""
    graph = nx.MultiDiGraph()
    n = int(half_m / spacing_m)
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            lat, lon = local_to_latlon(LEVICO, i * spacing_m, j * spacing_m)
            graph.add_node((i, j), y=lat, x=lon)
    for i, j in list(graph.nodes):
        for b in ((i + 1, j), (i, j + 1)):
            if b in graph:
                graph.add_edge((i, j), b, length=spacing_m)
                graph.add_edge(b, (i, j), length=spacing_m)
    return graph


class _GridSource:
    def __init__(self, cache_dir: Path) -> None:
        self.graph = _grid()

    def is_cached(self, bbox: tuple[float, float, float, float]) -> bool:
        return True

    def load(self, bbox: tuple[float, float, float, float]) -> nx.MultiDiGraph:
        return self.graph


REQUEST = ["--shape=circle", "--distance=5000", "--start=46.0122,11.2986"]


def test_the_cli_scores_the_planned_route_as_the_route(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(cli, "OsmnxSource", _GridSource)
    run = tmp_path / "run.gpx"
    assert main([*REQUEST, f"--out={run}"]) == 0
    capsys.readouterr()

    assert main([*REQUEST, f"--score-track={run}"]) == 0
    printed = capsys.readouterr().out
    similarity = re.search(r"similarity: (\d\.\d\d)", printed)
    score = re.search(r"Track score: (\d+) out of 100", printed)
    assert similarity and score
    assert int(score.group(1)) == round(float(similarity.group(1)) * 100)
    assert "100% of the route run" in printed
    assert "Wrote" not in printed


def test_the_cli_says_why_a_track_has_no_score(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(cli, "OsmnxSource", _GridSource)
    run = tmp_path / "short.gpx"
    when = cli.datetime.now(cli.UTC)
    run.write_text(to_gpx(_square()[:3], "short", when), encoding="utf-8")
    assert main([*REQUEST, f"--score-track={run}"]) == 1
    assert "No score: the track is" in capsys.readouterr().err


def test_the_cli_refuses_a_track_file_it_cannot_read(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(SystemExit) as exit_info:
        main([*REQUEST, f"--score-track={tmp_path / 'missing.gpx'}"])
    assert exit_info.value.code == 2
    assert "missing.gpx" in capsys.readouterr().err
