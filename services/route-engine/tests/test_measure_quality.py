"""The road quality the bench of TASK-601 A0 measures (measure_quality.py):
what a way is from its tags, and the shares of a route's length."""

from __future__ import annotations

import json
from pathlib import Path

import networkx as nx
import pytest
from measure_quality import (
    WEIGHTS,
    Kind,
    ZoneTags,
    bench,
    classify,
    compare,
    edge_kind,
    fits_target,
    max_speed,
    quantile,
    set_weights,
    shares,
    way_ids,
    zone_tags,
)

from route_engine import quality


@pytest.mark.parametrize(
    ("raw", "kmh"),
    [
        ("50", 50.0),
        ("30 mph", 48.28),
        ("IT:urban", 50.0),
        ("IT:rural", 90.0),
        ("none", None),
        (None, None),
    ],
)
def test_max_speed(raw: str | None, kmh: float | None) -> None:
    tags = {} if raw is None else {"maxspeed": raw}
    got = max_speed(tags)
    assert got == kmh if kmh is None else got == pytest.approx(kmh, abs=0.01)


def test_a_busy_road_without_a_sidewalk_is_car() -> None:
    assert classify({"highway": "secondary"}) == Kind(car=True, foot=False, lit=None)


def test_a_sidewalk_takes_a_busy_road_off_car() -> None:
    kind = classify({"highway": "primary", "sidewalk": "both", "lit": "yes"})
    assert kind == Kind(car=False, foot=True, lit=True)


def test_a_fast_residential_street_is_car() -> None:
    assert classify({"highway": "residential", "maxspeed": "70"}).car


def test_a_quiet_street_is_neither() -> None:
    kind = classify({"highway": "residential", "lit": "no"})
    assert kind == Kind(car=False, foot=False, lit=False)


def test_ways_free_of_cars_are_foot() -> None:
    for highway in ("footway", "pedestrian", "path", "cycleway", "track"):
        assert classify({"highway": highway}).foot


def test_an_edge_of_several_ways() -> None:
    quiet_lit = Kind(car=False, foot=True, lit=True)
    busy_dark = Kind(car=True, foot=False, lit=False)
    assert edge_kind([quiet_lit, busy_dark]) == Kind(car=True, foot=False, lit=None)
    assert edge_kind([quiet_lit, quiet_lit]) == quiet_lit
    assert edge_kind([quiet_lit, None]) is None
    assert edge_kind([]) is None


def test_shares_weigh_by_length() -> None:
    tags = {
        1: {"highway": "secondary", "lit": "yes"},
        2: {"highway": "footway"},
    }
    got = shares([([1], 300.0), ([2], 600.0), ([3], 100.0)], tags)
    assert got == pytest.approx(
        {"car": 0.3, "foot": 0.6, "lit": 0.3, "lit_unknown": 0.7, "unknown": 0.1}
    )


def test_no_length_no_shares() -> None:
    assert set(shares([], {}).values()) == {0.0}


@pytest.mark.parametrize(
    ("osmid", "ids"),
    [(42, [42]), ([1, 2], [1, 2]), ("[1, 2]", [1, 2]), ("7", [7])],
)
def test_way_ids(osmid: object, ids: list[int]) -> None:
    assert way_ids(osmid) == ids


def test_the_bench_is_the_plan() -> None:
    cases = bench()
    assert len(cases) == 78  # 81 less the word at 5 km in three towns
    assert len({c.name for c in cases}) == len(cases)
    assert {c.group for c in cases} == {
        "trento",
        "levico",
        "caldonazzo",
        "bike",
        "cities",
    }


def test_quantile_is_the_nearest_rank() -> None:
    values = [0.5, 0.1, 0.9, 0.3, 0.7]
    assert quantile(values, 0.0) == 0.1
    assert quantile(values, 0.5) == 0.5
    assert quantile(values, 1.0) == 0.9
    assert quantile([], 0.5) != quantile([], 0.5)  # nan


def test_fits_target() -> None:
    assert fits_target({"similarity": 0.92, "ratio": 1.08})
    assert not fits_target({"similarity": 0.89, "ratio": 1.0})
    assert not fits_target({"similarity": 0.99, "ratio": 0.85})


def test_weights_are_set_for_the_process(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in WEIGHTS:
        monkeypatch.setattr(quality, name, getattr(quality, name))
    assert set_weights(None) == {n: getattr(quality, n) for n in WEIGHTS}
    assert set_weights("0.15,0.05,0.05,0.9,1.25") == dict(
        zip(WEIGHTS, (0.15, 0.05, 0.05, 0.9, 1.25), strict=True)
    )
    assert quality.W_BUSY == 0.15 and quality.Q_MAX == 1.25
    with pytest.raises(ValueError, match="5 numbers"):
        set_weights("0.1,0.2")


def _rows(path: Path, rows: list[dict[str, object]]) -> Path:
    path.write_text("".join(json.dumps(r) + "\n" for r in rows))
    return path


def _row(case: str, sim: float, way: int, seconds: float = 2.0) -> dict[str, object]:
    return {
        "case": case,
        "group": "levico",
        "similarity": sim,
        "ratio": 1.0,
        "seconds": seconds,
        "edges": [[[way], 100.0]],
    }


def test_compare_passes_a_candidate_off_busy_roads(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    index = tmp_path / "ways.json"
    index.write_text(
        json.dumps({"1": {"highway": "secondary"}, "2": {"highway": "footway"}})
    )
    base = _rows(tmp_path / "W0.jsonl", [_row("a", 0.95, 1), _row("b", 0.92, 1)])
    rows = _rows(tmp_path / "W1.jsonl", [_row("a", 0.95, 2), _row("b", 0.92, 2)])
    compare(rows, base, index)
    out = capsys.readouterr().out
    assert "PASS" in out
    assert "car share cut where W0 > 5 % (2 routes): median 100%" in out


def test_compare_fails_a_candidate_that_loses_the_shape(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    index = tmp_path / "ways.json"
    index.write_text(json.dumps({"1": {"highway": "secondary"}}))
    base = _rows(tmp_path / "W0.jsonl", [_row("a", 0.95, 1), _row("b", 0.95, 1)])
    rows = _rows(
        tmp_path / "W3.jsonl", [_row("a", 0.88, 1), _row("b", 0.95, 1, seconds=3.0)]
    )
    compare(rows, base, index)
    out = capsys.readouterr().out
    assert "FAIL" in out
    assert "good → not good: a" in out
    assert "a -0.07" in out
    assert "time p95 ×1.50" in out


def test_zone_tags_put_the_tags_as_the_engine_does(tmp_path: Path) -> None:
    http = tmp_path / "http"
    http.mkdir()
    answer = {
        "elements": [
            {"type": "way", "id": 1, "tags": {"highway": "primary", "lit": "yes"}},
            {"type": "way", "id": 2, "tags": {"lit": "no", "sidewalk": "both"}},
            {"type": "way", "id": 3, "tags": {"highway": "residential"}},
            {"type": "node", "id": 9},
        ]
    }
    (http / "a.json").write_text(json.dumps(answer))
    (http / "broken.json").write_text("{")
    out = tmp_path / "zone_tags.json"
    zone_tags(http, out, max_mb=10)
    zone = ZoneTags(out)
    assert zone.seen == {1, 2, 3}
    graph = nx.MultiDiGraph()
    graph.add_edge("a", "b", osmid=1, highway="primary")
    graph.add_edge("b", "c", osmid=[1, 2], highway=["primary", "secondary"])
    graph.add_edge("c", "d", osmid=3, highway="residential")
    zone.put(graph)
    assert graph.graph[quality.TAGGED] is True
    assert graph["a"]["b"][0]["lit"] == "yes"
    assert graph["b"]["c"][0]["lit"] == ["no", "yes"]
    assert graph["b"]["c"][0]["sidewalk"] == "both"
    assert "lit" not in graph["c"]["d"][0]
    assert zone.unseen_share([[[1], 100.0], [[3, 4], 300.0]]) == 0.75
    assert zone.unseen_share([]) == 0.0
