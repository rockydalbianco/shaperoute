"""The road quality factor (TASK-601, ADR-0467): route_engine/quality.py."""

from __future__ import annotations

import pytest

from route_engine import quality
from route_engine.quality import (
    PREFER,
    Q_MAX,
    Q_MIN,
    W_BUSY,
    W_FOOT,
    W_LIT,
    busy_without_sidewalk,
    factor,
    for_feet,
    lit,
    preferring,
    speed_kmh,
    tagged,
    values,
)

QUIET = frozenset({"quiet"})
BOTH = frozenset({"quiet", "lit"})


def test_nothing_preferred_is_exactly_one() -> None:
    for data in ({}, {"highway": "primary"}, {"highway": "footway", "lit": "yes"}):
        assert factor(data, frozenset()) == 1.0


def test_a_busy_road_without_a_sidewalk_costs_more() -> None:
    assert factor({"highway": "secondary"}, QUIET) == pytest.approx(1 + W_BUSY)


def test_a_sidewalk_takes_the_malus_off() -> None:
    data = {"highway": "primary", "sidewalk": "both"}
    assert not busy_without_sidewalk(data)
    assert factor(data, QUIET) == pytest.approx(1 - W_FOOT)


def test_a_fast_street_counts_as_busy() -> None:
    assert busy_without_sidewalk({"highway": "residential", "maxspeed": "70"})
    assert busy_without_sidewalk({"highway": "unclassified", "maxspeed": "40 mph"})
    assert not busy_without_sidewalk({"highway": "residential", "maxspeed": "50"})


def test_a_way_free_of_cars_costs_less() -> None:
    assert factor({"highway": "footway"}, QUIET) == pytest.approx(1 - W_FOOT)
    assert factor({"highway": "residential"}, QUIET) == 1.0


def test_a_tag_that_is_missing_never_costs_more() -> None:
    assert factor({"highway": "residential"}, BOTH) == 1.0
    assert factor({}, BOTH) == 1.0


def test_light_only_when_asked() -> None:
    data = {"highway": "residential", "lit": "yes"}
    assert factor(data, QUIET) == 1.0
    assert factor(data, frozenset({"lit"})) == pytest.approx(1 - W_LIT)
    assert factor({"lit": "no"}, frozenset({"lit"})) == 1.0


def test_the_factor_stays_within_its_bounds(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(quality, "W_BUSY", 5.0)
    monkeypatch.setattr(quality, "W_FOOT", 5.0)
    assert factor({"highway": "primary"}, QUIET) == Q_MAX
    assert factor({"highway": "footway"}, QUIET) == Q_MIN


def test_an_edge_of_several_ways() -> None:
    joined = {"highway": ["footway", "secondary"], "lit": ["yes", "no"]}
    assert busy_without_sidewalk(joined)  # one busy way is enough
    assert not for_feet(joined)  # every way must be free of cars
    assert not lit(joined)  # every way must be lit
    assert for_feet({"highway": "['footway', 'path']"})  # read from GraphML


@pytest.mark.parametrize(
    ("raw", "out"),
    [
        (None, []),
        ("yes", ["yes"]),
        (["a", "b"], ["a", "b"]),
        ("['a', 'b']", ["a", "b"]),
        ("[broken", ["[broken"]),
    ],
)
def test_values(raw: object, out: list[str]) -> None:
    assert values(raw) == out


def test_speed() -> None:
    assert speed_kmh("50") == 50.0
    assert speed_kmh("30 mph") == pytest.approx(48.28, abs=0.01)
    assert speed_kmh("IT:urban") is None


def test_tagged() -> None:
    assert tagged({"quality_tags": True})
    assert tagged({"quality_tags": "True"})
    assert not tagged({})


def test_preferring_sets_and_restores() -> None:
    assert PREFER.get() == frozenset()
    with preferring(["quiet"]):
        assert PREFER.get() == QUIET
        with preferring([]):
            assert PREFER.get() == frozenset()
        assert PREFER.get() == QUIET
    assert PREFER.get() == frozenset()


def test_preferring_refuses_what_it_does_not_know() -> None:
    with pytest.raises(ValueError, match="green"):
        with preferring(["green"]):
            pass
