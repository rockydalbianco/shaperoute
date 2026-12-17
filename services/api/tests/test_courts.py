"""The courts of basketball, tennis and padel near a point, from
OpenStreetMap (TASK-552 part J1, ADR-0436): Overpass faked, the cells on a
temporary disk, the process's budget of Overpass requests on a fake clock."""

from __future__ import annotations

import json
import logging
import math
import os
import urllib.error
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.geo import latlon_to_local, local_to_latlon
from test_personal_bests import (
    START,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    signed_up,
)

from shaperoute_api import courts as courts_module
from shaperoute_api.court_matches import (
    COURT_HEAT_ZONE_MAX_S,
    COURT_HEAT_ZONES,
    READS_COURT_HEAT,
)
from shaperoute_api.courts import (
    COURT_SIDE_MAX_M,
    COURT_SIDE_MIN_M,
    COURT_SPORTS,
    KEEP_DAYS,
    LOOKS_PER_MINUTE,
    MAX_COURTS,
    NEAR_M,
    Courts,
    CourtsBody,
    CourtsUnavailable,
    Misses,
    courts_dependency,
    courts_of,
    overpass,
    query_of,
    rectangle_of,
    sports_of,
)
from shaperoute_api.db import Database
from shaperoute_api.golf_courses import cell_of, rounded
from shaperoute_api.overpass_budget import BACK_OFF_S, CALLS_PER_MINUTE, OverpassBudget

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
CONTRACT = REPO / "packages" / "shared-types" / "src" / "match.ts"
NOW = datetime(2026, 12, 17, 9, tzinfo=UTC)

LatLon = tuple[float, float]


def at(x: float, y: float) -> LatLon:
    """The point `x` metres east and `y` north of START."""
    lat, lon = local_to_latlon(START, x, y)
    return round(lat, 7), round(lon, 7)


def court(
    x: float, y: float, length: float, width: float, turn_deg: float = 0.0
) -> list[LatLon]:
    """A rectangle `length` by `width` around (x, y), its long side turned
    `turn_deg` from east, closed as OpenStreetMap closes a way."""
    c, s = math.cos(math.radians(turn_deg)), math.sin(math.radians(turn_deg))
    half = [
        (-length / 2, -width / 2),
        (length / 2, -width / 2),
        (length / 2, width / 2),
        (-length / 2, width / 2),
    ]
    ring = [at(x + dx * c - dy * s, y + dx * s + dy * c) for dx, dy in half]
    return [*ring, ring[0]]


def element(
    kind: str, osm_id: int, points: list[LatLon], **tags: str
) -> dict[str, Any]:
    nodes = [{"lat": lat, "lon": lon} for lat, lon in points]
    if kind == "way":
        return {"type": "way", "id": osm_id, "tags": tags, "geometry": nodes}
    return {
        "type": "relation",
        "id": osm_id,
        "tags": tags,
        "members": [{"type": "way", "role": "outer", "geometry": nodes}],
    }


# Around START: a tennis court 36 by 18 m turned 20°, the court of the
# contract's example; a second beside it, also of basketball; a padel
# court; a basketball court drawn as a relation; a tennis centre drawn as
# one court (too large); a hoop's corner (too small); a football pitch; a
# tennis court 2 km away.
ELEMENTS = [
    element("way", 11, court(30, 10, 36, 18, 20), leisure="pitch", sport="tennis"),
    element(
        "way",
        12,
        court(36, -10, 36, 18, 20),
        leisure="pitch",
        sport="tennis;basketball",
    ),
    element("way", 13, court(-40, 0, 20, 10), leisure="pitch", sport="padel"),
    element(
        "relation", 14, court(0, 80, 32, 19, 90), leisure="pitch", sport="basketball"
    ),
    element("way", 15, court(100, 0, 120, 60), leisure="pitch", sport="tennis"),
    element("way", 16, court(-80, -60, 5, 5), leisure="pitch", sport="basketball"),
    element("way", 17, court(0, -150, 100, 60), leisure="pitch", sport="soccer"),
    element("way", 18, court(2000, 0, 36, 18), leisure="pitch", sport="tennis"),
]


class FakeOverpass:
    """Overpass, answering `elements`, counting the queries."""

    def __init__(self, elements: list[dict[str, Any]] | None = None) -> None:
        self.elements = ELEMENTS if elements is None else elements
        self.queries: list[str] = []
        self.down = False
        self.remark: str | None = None

    def __call__(self, query: str) -> dict[str, Any]:
        self.queries.append(query)
        if self.down:
            raise CourtsUnavailable("502 Bad Gateway")
        answer: dict[str, Any] = {"elements": self.elements}
        if self.remark is not None:
            answer = {"elements": [], "remark": self.remark}
        return answer


class Clock:
    def __init__(self) -> None:
        self.at = NOW

    def __call__(self) -> datetime:
        return self.at

    def seconds(self) -> float:
        return self.at.timestamp()


@pytest.fixture
def overpass_fake() -> FakeOverpass:
    return FakeOverpass()


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def courts(tmp_path: Path, overpass_fake: FakeOverpass, clock: Clock) -> Courts:
    return Courts(
        tmp_path / "courts",
        clock,
        overpass_fake,
        Misses(clock=clock.seconds),
        budget=OverpassBudget(clock=clock.seconds),
    )


def metres(point: list[float] | tuple[float, float]) -> tuple[float, float]:
    x, y = latlon_to_local(START, (point[0], point[1]))
    return round(x, 1), round(y, 1)


# --- The geometry ---


def test_a_court_is_its_rectangle_long_side_first() -> None:
    corners = rectangle_of(court(0, 0, 36, 18, 20)[:-1])
    assert corners is not None
    xy = [latlon_to_local(corners[0], corner) for corner in corners]
    assert math.dist(xy[0], xy[1]) == pytest.approx(36, abs=0.05)
    assert math.dist(xy[1], xy[2]) == pytest.approx(18, abs=0.05)


@pytest.mark.parametrize(
    ("length", "width", "kept"),
    [
        (20, 10, True),  # padel
        (23.77, 10.97, True),  # tennis, the lines alone
        (28, 15, True),  # basketball
        (45, 30, True),
        (46, 30, False),
        (20, 7.9, False),
    ],
)
def test_a_court_has_the_sides_of_one(length: float, width: float, kept: bool) -> None:
    assert (rectangle_of(court(0, 0, length, width)[:-1]) is not None) is kept
    assert COURT_SIDE_MIN_M == 8 and COURT_SIDE_MAX_M == 45


def test_the_sports_are_read_from_a_list_of_sports() -> None:
    assert sports_of({"sport": "tennis;basketball"}) == ["basketball", "tennis"]
    assert sports_of({"sport": " padel ; soccer"}) == ["padel"]
    assert sports_of({"sport": "multi"}) == []
    assert sports_of({}) == []


def test_the_courts_are_the_pitches_of_the_three_sports_their_size() -> None:
    kept = {court["id"]: court["sports"] for court in courts_of(ELEMENTS)}
    assert kept == {
        "way/11": ["tennis"],
        "way/12": ["basketball", "tennis"],
        "way/13": ["padel"],
        "relation/14": ["basketball"],
        "way/18": ["tennis"],
    }


def test_odd_elements_are_left_out() -> None:
    odd = [
        {"type": "way", "id": "x", "tags": {"sport": "tennis"}, "geometry": []},
        {
            "type": "way",
            "id": 20,
            "tags": {"sport": "tennis"},
            "geometry": [{"lat": "nan", "lon": 11}, {"lat": None}],
        },
    ]
    assert courts_of(odd) == []


def test_the_query_holds_the_cells_box_and_nothing_of_the_point() -> None:
    query = query_of(cell_of(rounded(START)))
    assert "basketball|tennis|padel" in query
    assert "[maxsize:" in query
    assert "46.0671" not in query and "11.1214" not in query


# --- The cells ---


@pytest.mark.parametrize("sport", COURT_SPORTS)
def test_the_courts_of_a_sport_the_nearest_first(courts: Courts, sport: str) -> None:
    found = courts.near(START, sport)
    assert all(one.sport == sport for one in found.courts)
    assert [one.distance_m for one in found.courts] == sorted(
        one.distance_m for one in found.courts
    )
    expected = {
        "basketball": ["way/12", "relation/14"],
        "tennis": ["way/11", "way/12"],
        "padel": ["way/13"],
    }[sport]
    assert sorted(one.id for one in found.courts) == sorted(expected)


def test_the_tennis_courts_are_the_contracts_example(courts: Courts) -> None:
    found = courts.near(START, "tennis")
    path = FIXTURES / "courts.json"
    assert found.model_dump(mode="json") == json.loads(path.read_text(encoding="utf-8"))


def test_one_cell_asks_overpass_once_for_the_three_sports(
    courts: Courts, overpass_fake: FakeOverpass, clock: Clock
) -> None:
    for sport in COURT_SPORTS:
        courts.near(START, sport)
    assert len(overpass_fake.queries) == 1
    clock.at = NOW + timedelta(days=KEEP_DAYS - 1)
    courts.near(START, "tennis")
    assert len(overpass_fake.queries) == 1
    clock.at = NOW + timedelta(days=KEEP_DAYS + 1)
    courts.near(START, "tennis")
    assert len(overpass_fake.queries) == 2


def test_the_disk_holds_the_cell_alone_its_day_alone(courts: Courts) -> None:
    courts.near(START, "tennis")
    (kept,) = courts.folder.iterdir()
    cell = cell_of(rounded(START))
    assert kept.name == f"{cell[0]}_{cell[1]}.json"
    written = json.loads(kept.read_text(encoding="utf-8"))
    day = NOW.replace(hour=0)
    assert written["fetched_at"] == day.isoformat()
    assert kept.stat().st_mtime == day.timestamp()
    text = kept.read_text(encoding="utf-8")
    assert "46.0671," not in text and "user" not in text


def test_the_cells_older_than_thirty_days_are_deleted(
    courts: Courts, clock: Clock
) -> None:
    folder = courts.folder
    courts.near(START, "tennis")
    (old,) = folder.iterdir()
    left = folder / "1_1.part"
    left.write_text("{", encoding="utf-8")
    day = NOW.replace(hour=0).timestamp()
    os.utime(left, (day, day))
    clock.at = NOW + timedelta(days=KEEP_DAYS + 1)
    courts.near((START[0] + 0.05, START[1]), "tennis")
    assert not old.exists() and not left.exists()
    assert len(list(folder.iterdir())) == 1


def test_a_cell_without_courts_is_kept_too(tmp_path: Path, clock: Clock) -> None:
    fake = FakeOverpass([])
    found = Courts(
        tmp_path,
        clock,
        fake,
        Misses(clock=clock.seconds),
        budget=OverpassBudget(clock=clock.seconds),
    )
    assert found.near(START, "tennis") == CourtsBody(courts=[])
    found.near(START, "padel")
    assert len(fake.queries) == 1


def test_overpass_down_keeps_nothing_and_is_left_alone_a_while(
    courts: Courts, overpass_fake: FakeOverpass, clock: Clock
) -> None:
    overpass_fake.down = True
    with pytest.raises(CourtsUnavailable):
        courts.near(START, "tennis")
    overpass_fake.down = False
    with pytest.raises(CourtsUnavailable):
        courts.near(START, "tennis")
    assert len(overpass_fake.queries) == 1
    assert not courts.folder.exists() or not list(courts.folder.iterdir())
    clock.at = NOW + timedelta(minutes=6)
    assert courts.near(START, "tennis").courts


def test_a_runtime_error_is_no_answer_and_is_not_kept(
    courts: Courts, overpass_fake: FakeOverpass
) -> None:
    overpass_fake.remark = (
        "runtime error: Query run out of memory using about 2048 MB of RAM."
    )
    with pytest.raises(CourtsUnavailable, match="time or memory"):
        courts.near(START, "tennis")
    assert not courts.folder.exists() or not list(courts.folder.iterdir())


def test_any_other_failure_is_no_answer_and_left_alone(
    tmp_path: Path, clock: Clock
) -> None:
    def broken(query: str) -> dict[str, Any]:
        return {
            "elements": [
                {"type": "way", "id": 1, "tags": {"sport": "tennis"}, "geometry": 7}
            ]
        }

    found = Courts(
        tmp_path,
        clock,
        broken,
        Misses(clock=clock.seconds),
        budget=OverpassBudget(clock=clock.seconds),
    )
    with pytest.raises(CourtsUnavailable):
        found.near(START, "tennis")
    with pytest.raises(CourtsUnavailable, match="a moment ago"):
        found.near(START, "tennis")


def test_an_answer_holds_max_courts_at_most(tmp_path: Path, clock: Clock) -> None:
    many = [
        element(
            "way",
            100 + k,
            court(-200 + 15 * k, 200, 20, 10),
            leisure="pitch",
            sport="padel",
        )
        for k in range(MAX_COURTS + 5)
    ]
    found = Courts(
        tmp_path,
        clock,
        FakeOverpass(many),
        Misses(clock=clock.seconds),
        budget=OverpassBudget(clock=clock.seconds),
    )
    assert len(found.near(START, "padel").courts) == MAX_COURTS


def test_the_log_line_has_neither_the_point_nor_the_cell(
    courts: Courts, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="shaperoute_api.courts"):
        courts.near(START, "tennis")
    (line,) = [record.getMessage() for record in caplog.records]
    cell = cell_of(rounded(START))
    assert "046" not in line and str(cell[0]) not in line and str(cell[1]) not in line


# --- The budget of Overpass requests ---


def test_the_process_asks_overpass_so_many_cells_a_minute(
    tmp_path: Path, clock: Clock
) -> None:
    fake = FakeOverpass([])
    budget = OverpassBudget(clock=clock.seconds)
    found = Courts(tmp_path, clock, fake, Misses(clock=clock.seconds), budget=budget)
    for k in range(CALLS_PER_MINUTE):
        found.near((START[0] + 0.02 * k, START[1]), "tennis")
    with pytest.raises(CourtsUnavailable, match="budget"):
        found.near((START[0] - 0.5, START[1]), "tennis")
    assert len(fake.queries) == CALLS_PER_MINUTE
    # A cell already kept needs no budget; a new one waits the minute.
    found.near(START, "tennis")
    clock.at = NOW + timedelta(seconds=61)
    found.near((START[0] - 0.5, START[1]), "tennis")
    assert len(fake.queries) == CALLS_PER_MINUTE + 1


def test_a_429_or_504_from_overpass_stops_every_request_a_while() -> None:
    now = [1000.0]
    budget = OverpassBudget(clock=lambda: now[0])
    budget.answered(200)
    assert budget.take()
    budget.answered(429)
    assert not budget.take()
    now[0] += BACK_OFF_S + 1
    assert budget.take()
    budget.answered(504)
    assert not budget.take()


def test_the_real_request_backs_off_the_courts_own_budget(
    tmp_path: Path, clock: Clock, monkeypatch: pytest.MonkeyPatch
) -> None:
    def busy(*args: Any, **kwargs: Any) -> Any:
        raise urllib.error.HTTPError(
            "http://overpass", 504, "Busy", {}, None  # type: ignore[arg-type]
        )

    monkeypatch.setattr(courts_module.urllib.request, "urlopen", busy)
    budget = OverpassBudget(clock=clock.seconds)
    found = Courts(tmp_path, clock, misses=Misses(clock=clock.seconds), budget=budget)
    with pytest.raises(CourtsUnavailable, match="504"):
        found.near(START, "tennis")
    assert not budget.take()


def test_the_query_reads_a_sport_after_a_space() -> None:
    assert " *(basketball|tennis|padel) *" in query_of(cell_of(rounded(START)))


def test_overpass_answering_429_backs_off(monkeypatch: pytest.MonkeyPatch) -> None:
    def refused(*args: Any, **kwargs: Any) -> Any:
        raise urllib.error.HTTPError("http://overpass", 429, "Too Many", {}, None)  # type: ignore[arg-type]

    monkeypatch.setattr(courts_module.urllib.request, "urlopen", refused)
    budget = OverpassBudget()
    with pytest.raises(CourtsUnavailable, match="429"):
        overpass("[out:json];", budget)
    assert not budget.take()


# --- The contract ---


def test_the_limits_are_the_contracts() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    assert f"COURT_NEAR_M = {int(NEAR_M)};" in contract
    assert f"COURTS_MAX = {MAX_COURTS};" in contract
    assert f"COURTS_LOOKS_PER_MINUTE = {LOOKS_PER_MINUTE};" in contract
    assert f"COURT_SIDE_MIN_M = {int(COURT_SIDE_MIN_M)};" in contract
    assert f"COURT_SIDE_MAX_M = {int(COURT_SIDE_MAX_M)};" in contract
    zones = ", ".join(f"{sport}: {n}" for sport, n in COURT_HEAT_ZONES.items())
    assert f"COURT_HEAT_ZONES = {{ {zones} }} as const;" in contract
    assert f"COURT_HEAT_ZONE_MAX_S = {COURT_HEAT_ZONE_MAX_S};" in contract
    assert f'READS_COURT_HEAT = "{READS_COURT_HEAT}";' in contract


# --- The endpoint ---


@pytest.fixture
def served(
    client: TestClient,  # noqa: F811
    courts: Courts,
) -> Iterator[TestClient]:
    app: Any = client.app
    app.dependency_overrides[courts_dependency] = lambda: courts
    yield client
    app.dependency_overrides.clear()


POINT = {"lat": START[0], "lon": START[1], "sport": "tennis"}


def test_get_courts_answers_the_contracts_example(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(served, 1)
    answer = served.get("/courts", params=POINT, headers=me)
    assert answer.status_code == 200, answer.text
    path = FIXTURES / "courts.json"
    assert answer.json() == json.loads(path.read_text(encoding="utf-8"))


def test_get_courts_is_for_the_signed_in(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    assert served.get("/courts", params=POINT).status_code == 401


def test_get_courts_without_overpass_is_503(
    served: TestClient,
    database: Database,  # noqa: F811
    overpass_fake: FakeOverpass,
) -> None:
    me = signed_up(served, 1)
    overpass_fake.down = True
    answer = served.get("/courts", params=POINT, headers=me)
    assert answer.status_code == 503
    assert answer.json()["error"]["code"] == "map_data_unavailable"


def test_an_account_asks_ten_times_a_minute_at_most(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(served, 1), signed_up(served, 2)
    for _ in range(LOOKS_PER_MINUTE):
        assert served.get("/courts", params=POINT, headers=me).status_code == 200
    answer = served.get("/courts", params=POINT, headers=me)
    assert answer.status_code == 429
    assert answer.json()["error"]["code"] == "too_many_requests"
    assert int(answer.headers["Retry-After"]) > 0
    assert served.get("/courts", params=POINT, headers=other).status_code == 200


@pytest.mark.parametrize(
    "params",
    [
        {"lat": 91, "lon": 11, "sport": "tennis"},
        {"lat": 46, "lon": -181, "sport": "tennis"},
        {"lat": 46, "lon": 11},
        {"lat": 46, "lon": 11, "sport": "soccer"},
        {"lat": "nan", "lon": 11, "sport": "tennis"},
        {"lat": 46, "lon": "inf", "sport": "tennis"},
    ],
)
def test_get_courts_wants_a_point_and_a_court_sport(
    served: TestClient,
    database: Database,  # noqa: F811
    params: dict[str, Any],
) -> None:
    me = signed_up(served, 1)
    assert served.get("/courts", params=params, headers=me).status_code == 422
