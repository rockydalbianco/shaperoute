"""The football pitches near a point, from OpenStreetMap (TASK-552 part B5a,
ADR-0436): one request to Overpass a cell, kept 30 days, the nearest pitch
first, 503 when Overpass does not answer. Overpass is a fake here: the
tests never go to the network."""

from __future__ import annotations

import json
import os
import urllib.error
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_personal_bests import (
    START,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    signed_up,
)

import shaperoute_api.pitches as pitches_module
from shaperoute_api.db import Database
from shaperoute_api.overpass_budget import OverpassBudget
from shaperoute_api.pitches import (
    CELL_DEG,
    KEEP_DAYS,
    MISS_KEEP_S,
    NEAR_M,
    PITCH_SIDE_MAX_M,
    Misses,
    Pitches,
    PitchesUnavailable,
    cell_box,
    cell_of,
    pitches_dependency,
    query_of,
    rectangle_of,
    sides_m,
)

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
CONTRACT = REPO / "packages" / "shared-types" / "src" / "match.ts"
NOW = datetime(2026, 12, 5, 18, tzinfo=UTC)

LatLon = tuple[float, float]

# A pitch of eleven (100 by 64 m) and a futsal court (40 by 20), both
# turned, near START (as fixtures/pitches.json).
ELEVEN = [
    (46.0670355, 11.1209329),
    (46.0673431, 11.1221509),
    (46.0678839, 11.1218671),
    (46.0675764, 11.1206491),
]
COURT = [
    (46.0657805, 11.1215022),
    (46.0655742, 11.1219269),
    (46.0657215, 11.1220756),
    (46.0659279, 11.1216508),
]


def ring(corners: list[LatLon]) -> list[dict[str, float]]:
    return [{"lat": lat, "lon": lon} for lat, lon in [*corners, corners[0]]]


def way(osm_id: int, corners: list[LatLon], **tags: str) -> dict[str, Any]:
    return {
        "type": "way",
        "id": osm_id,
        "tags": {"leisure": "pitch", **tags},
        "geometry": ring(corners),
    }


def relation(osm_id: int, corners: list[LatLon], **tags: str) -> dict[str, Any]:
    return {
        "type": "relation",
        "id": osm_id,
        "tags": {"leisure": "pitch", **tags},
        "members": [{"type": "way", "role": "outer", "geometry": ring(corners)}],
    }


ELEMENTS = [
    way(123456789, ELEVEN, sport="soccer"),
    relation(4567, COURT, sport="basketball;futsal"),
]


class FakeOverpass:
    """Overpass, answering `elements`, counting the queries."""

    def __init__(self, elements: list[dict[str, Any]] | None = None) -> None:
        self.elements = ELEMENTS if elements is None else elements
        self.queries: list[str] = []
        self.down = False

    def __call__(self, query: str) -> dict[str, Any]:
        self.queries.append(query)
        if self.down:
            raise PitchesUnavailable("502 Bad Gateway")
        return {"elements": self.elements}


class Clock:
    def __init__(self) -> None:
        self.at = NOW

    def __call__(self) -> datetime:
        return self.at


@pytest.fixture
def overpass() -> FakeOverpass:
    return FakeOverpass()


@pytest.fixture(autouse=True)
def own_budget(monkeypatch: pytest.MonkeyPatch) -> OverpassBudget:
    """Each test its own budget of Overpass requests (part C5), not the
    process's: the tests of a minute would use it up."""
    budget = OverpassBudget(calls_per_minute=1000)
    monkeypatch.setattr(pitches_module, "BUDGET", budget)
    return budget


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def pitches(tmp_path: Path, overpass: FakeOverpass, clock: Clock) -> Pitches:
    # Its own cells not answered, on the same clock (part B8).
    misses = Misses(clock=lambda: clock.at.timestamp())
    return Pitches(tmp_path / "pitches", clock, overpass, misses)


# --- The geometry ---


def test_the_rectangle_of_an_outline_has_its_long_side_first() -> None:
    corners = rectangle_of(COURT)
    assert corners is not None and len(corners) == 4
    length, width = sides_m(corners)
    assert length == pytest.approx(40, abs=0.1)
    assert width == pytest.approx(20, abs=0.1)


def test_an_outline_with_more_points_is_held_by_its_rectangle() -> None:
    # The pitch's outline drawn with its rounded corners: the same box.
    middle = [
        ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        for a, b in zip(ELEVEN, [*ELEVEN[1:], ELEVEN[0]], strict=True)
    ]
    corners = rectangle_of([*ELEVEN, *middle])
    assert corners is not None
    assert sides_m(corners) == pytest.approx((100, 64), abs=0.1)


@pytest.mark.parametrize(
    "outline",
    [
        [],
        ELEVEN[:2],
        # A line: no area.
        [ELEVEN[0], ELEVEN[1], ELEVEN[1]],
        # Too small for a court, too large for a pitch.
        [(46.0, 11.0), (46.0, 11.0001), (46.0001, 11.0001), (46.0001, 11.0)],
        [(46.0, 11.0), (46.0, 11.003), (46.002, 11.003), (46.002, 11.0)],
    ],
)
def test_no_rectangle_for_what_no_pitch_is(outline: list[LatLon]) -> None:
    assert rectangle_of(outline) is None


def test_the_limits_are_the_contracts() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    assert f"PITCH_SIDE_MAX_M = {PITCH_SIDE_MAX_M:g};" in contract
    assert f"PITCH_NEAR_M = {NEAR_M:g};" in contract


# --- The cells ---


def test_the_query_holds_the_cell_and_nothing_of_the_point() -> None:
    cell = cell_of(START)
    query = query_of(cell)
    south, west, north, east = cell_box(cell)
    assert f"{south:.5f},{west:.5f},{north:.5f},{east:.5f}" in query
    assert str(START[0]) not in query and str(START[1]) not in query
    # Two points of the same cell ask the same.
    assert query_of(cell_of((START[0] + CELL_DEG / 10, START[1]))) == query
    assert '"leisure"="pitch"' in query and "soccer|futsal" in query


def test_the_box_has_the_margin_around_the_cell() -> None:
    i, j = cell_of(START)
    south, west, north, east = cell_box((i, j))
    assert south < i * CELL_DEG and north > (i + 1) * CELL_DEG
    assert (i * CELL_DEG - south) * 111_320 == pytest.approx(NEAR_M, rel=0.01)
    assert west < j * CELL_DEG and east > (j + 1) * CELL_DEG


# --- Near a point ---


def test_the_pitches_near_the_point_are_the_contracts_example(
    pitches: Pitches,
) -> None:
    near = pitches.near(START).model_dump(mode="json")
    expected = json.loads((FIXTURES / "pitches.json").read_text(encoding="utf-8"))
    assert near == expected


def test_a_pitch_of_another_sport_or_too_far_is_left_out(
    tmp_path: Path, clock: Clock
) -> None:
    far = [(lat + 0.006, lon) for lat, lon in ELEVEN]
    elements = [
        way(1, ELEVEN, sport="tennis"),
        way(2, ELEVEN),
        way(3, far, sport="soccer"),
        relation(4, COURT, sport="futsal"),
    ]
    near = Pitches(tmp_path, clock, FakeOverpass(elements)).near(START)
    assert [pitch.id for pitch in near.pitches] == ["relation/4"]


def test_overpass_is_asked_once_a_cell_for_thirty_days(
    pitches: Pitches, overpass: FakeOverpass, clock: Clock
) -> None:
    pitches.near(START)
    pitches.near((START[0] + 0.001, START[1] + 0.001))
    assert len(overpass.queries) == 1
    # Thirty days from the day it was asked (the file keeps the day alone).
    day = NOW.replace(hour=0)
    clock.at = day + timedelta(days=KEEP_DAYS) - timedelta(minutes=1)
    pitches.near(START)
    assert len(overpass.queries) == 1
    clock.at = day + timedelta(days=KEEP_DAYS, minutes=1)
    pitches.near(START)
    assert len(overpass.queries) == 2


def test_a_cell_without_pitches_is_kept_too(tmp_path: Path, clock: Clock) -> None:
    overpass = FakeOverpass([])
    pitches = Pitches(tmp_path, clock, overpass)
    assert pitches.near(START).pitches == []
    assert pitches.near(START).pitches == []
    assert len(overpass.queries) == 1


def test_overpass_down_keeps_nothing(
    pitches: Pitches, overpass: FakeOverpass, clock: Clock
) -> None:
    overpass.down = True
    with pytest.raises(PitchesUnavailable):
        pitches.near(START)
    assert not pitches.path(cell_of(START)).exists()
    overpass.down = False
    # The cell is left alone for a while (part B8), then asked again.
    with pytest.raises(PitchesUnavailable):
        pitches.near(START)
    assert len(overpass.queries) == 1
    clock.at += timedelta(seconds=MISS_KEEP_S)
    assert len(pitches.near(START).pitches) == 2
    assert len(overpass.queries) == 2


def test_a_broken_file_is_asked_again(pitches: Pitches, overpass: FakeOverpass) -> None:
    pitches.near(START)
    pitches.path(cell_of(START)).write_text("{", encoding="utf-8")
    assert len(pitches.near(START).pitches) == 2
    assert len(overpass.queries) == 2


def test_an_answer_without_elements_is_no_answer(tmp_path: Path, clock: Clock) -> None:
    def odd(query: str) -> dict[str, Any]:
        return {"remark": "runtime error"}

    with pytest.raises(PitchesUnavailable):
        Pitches(tmp_path, clock, odd).near(START)


def test_a_runtime_error_is_no_answer_and_is_not_kept(
    tmp_path: Path, clock: Clock
) -> None:
    # What Overpass sends when out of time or of memory: 200, no elements,
    # and the error in the remark. Not an empty cell for thirty days.
    queries: list[str] = []

    def tired(query: str) -> dict[str, Any]:
        queries.append(query)
        return {
            "elements": [],
            "remark": 'runtime error: Query timed out in "query" at line 1.',
        }

    pitches = Pitches(
        tmp_path, clock, tired, Misses(clock=lambda: clock.at.timestamp())
    )
    for _ in range(2):
        with pytest.raises(PitchesUnavailable):
            pitches.near(START)
    assert len(queries) == 1
    assert list(tmp_path.iterdir()) == []


def test_the_cells_older_than_thirty_days_are_deleted(
    pitches: Pitches, clock: Clock
) -> None:
    folder = pitches.folder
    pitches.near(START)
    (kept,) = folder.iterdir()
    # The time on the disk is the day alone, not the minute of the request.
    day = NOW.replace(hour=0)
    assert json.loads(kept.read_text(encoding="utf-8"))["fetched_at"] == (
        day.isoformat()
    )
    assert kept.stat().st_mtime == day.timestamp()
    left = folder / "1_1.part"
    left.write_text("{", encoding="utf-8")
    os.utime(left, (day.timestamp(), day.timestamp()))
    fresh = folder / "2_2.json"
    fresh.write_text("{}", encoding="utf-8")
    later = NOW + timedelta(days=KEEP_DAYS + 1)
    os.utime(fresh, (later.timestamp(), later.timestamp()))
    clock.at = later
    # Writing another cell sweeps the old ones and keeps the fresh one.
    pitches.near((START[0] + 5 * CELL_DEG, START[1]))
    assert not kept.exists() and not left.exists()
    assert fresh.exists()
    assert len(list(folder.iterdir())) == 2


# --- The endpoint ---


@pytest.fixture
def served(
    client: TestClient,  # noqa: F811
    pitches: Pitches,
) -> Iterator[TestClient]:
    app: Any = client.app
    app.dependency_overrides[pitches_dependency] = lambda: pitches
    yield client
    app.dependency_overrides.clear()


def test_get_pitches_answers_the_nearest_first(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(served, 1)
    answer = served.get(
        "/pitches", params={"lat": START[0], "lon": START[1]}, headers=me
    )
    assert answer.status_code == 200, answer.text
    assert [pitch["id"] for pitch in answer.json()["pitches"]] == [
        "way/123456789",
        "relation/4567",
    ]


def test_get_pitches_is_for_the_signed_in(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    answer = served.get("/pitches", params={"lat": START[0], "lon": START[1]})
    assert answer.status_code == 401


def test_get_pitches_without_overpass_is_503(
    served: TestClient,
    database: Database,  # noqa: F811
    overpass: FakeOverpass,
) -> None:
    me = signed_up(served, 1)
    overpass.down = True
    answer = served.get(
        "/pitches", params={"lat": START[0], "lon": START[1]}, headers=me
    )
    assert answer.status_code == 503
    assert answer.json()["error"]["code"] == "map_data_unavailable"


@pytest.mark.parametrize(
    "params", [{"lat": 91, "lon": 11}, {"lat": 46, "lon": -181}, {"lat": 46}]
)
def test_get_pitches_wants_a_point(
    served: TestClient,
    database: Database,  # noqa: F811
    params: dict[str, float],
) -> None:
    me = signed_up(served, 1)
    assert served.get("/pitches", params=params, headers=me).status_code == 422


# --- The budget of Overpass requests (part C5) ---


def test_a_kept_cell_takes_nothing_from_the_budget(
    tmp_path: Path, overpass: FakeOverpass, clock: Clock
) -> None:
    budget = OverpassBudget(calls_per_minute=1, clock=lambda: 0.0)
    misses = Misses(clock=lambda: clock.at.timestamp())
    pitches = Pitches(tmp_path, clock, overpass, misses, budget=budget)
    pitches.near(START)
    assert not budget.take()
    # The budget is over; the cell on disk is answered as before.
    for _ in range(5):
        assert pitches.near(START)
    assert len(overpass.queries) == 1


def test_no_budget_is_503_and_the_cell_is_not_left_alone(
    tmp_path: Path, overpass: FakeOverpass, clock: Clock
) -> None:
    now = [0.0]
    budget = OverpassBudget(calls_per_minute=1, clock=lambda: now[0])
    misses = Misses(clock=lambda: clock.at.timestamp())
    pitches = Pitches(tmp_path, clock, overpass, misses, budget=budget)
    pitches.near(START)
    far = (START[0] + 10 * CELL_DEG, START[1])
    with pytest.raises(PitchesUnavailable, match="budget"):
        pitches.near(far)
    assert len(overpass.queries) == 1
    assert not misses.recent(cell_of(far))
    # The minute after, the cell is asked.
    now[0] += 61
    pitches.near(far)
    assert len(overpass.queries) == 2


def test_overpass_answering_429_or_504_stops_the_budget(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for status in (429, 504):

        def refused(*args: Any, code: int = status, **kwargs: Any) -> Any:
            raise urllib.error.HTTPError(
                "http://overpass", code, "No", {}, None  # type: ignore[arg-type]
            )

        monkeypatch.setattr(pitches_module.urllib.request, "urlopen", refused)
        budget = OverpassBudget()
        with pytest.raises(PitchesUnavailable, match=str(status)):
            pitches_module.overpass("[out:json];", budget=budget)
        assert not budget.take()


def test_the_real_request_backs_off_the_pitches_own_budget(
    tmp_path: Path, clock: Clock, monkeypatch: pytest.MonkeyPatch
) -> None:
    def busy(*args: Any, **kwargs: Any) -> Any:
        raise urllib.error.HTTPError(
            "http://overpass", 504, "Busy", {}, None  # type: ignore[arg-type]
        )

    monkeypatch.setattr(pitches_module.urllib.request, "urlopen", busy)
    budget = OverpassBudget()
    misses = Misses(clock=lambda: clock.at.timestamp())
    pitches = Pitches(tmp_path, clock, misses=misses, budget=budget)
    with pytest.raises(PitchesUnavailable, match="504"):
        pitches.near(START)
    assert not budget.take()
