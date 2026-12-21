"""The golf courses near a point, with their holes and greens, from
OpenStreetMap (TASK-552 part C2, ADR-0436): Overpass faked, the cells on a
temporary disk."""

from __future__ import annotations

import json
import logging
import math
import os
import threading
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

import shaperoute_api.golf_courses as golf_module
from shaperoute_api.access_log import ACCESS_LOGGER, HideQueryString
from shaperoute_api.db import Database
from shaperoute_api.golf_courses import (
    HOLES_MARGIN_M,
    KEEP_DAYS,
    LOOKS_PER_MINUTE,
    MAX_ANSWER_BYTES,
    MAX_COURSES,
    MAX_HOLES,
    NEAR_M,
    WAIT_S,
    CoursesUnavailable,
    GolfCourses,
    GolfCoursesBody,
    Misses,
    cell_box,
    cell_of,
    courses_of,
    golf_courses_dependency,
    green_points,
    query_of,
    read_whole,
    rounded,
)
from shaperoute_api.overpass_budget import OverpassBudget
from shaperoute_api.pitches import CELL_DEG

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
CONTRACT = REPO / "packages" / "shared-types" / "src" / "golf.ts"
NOW = datetime(2026, 12, 12, 9, tzinfo=UTC)

LatLon = tuple[float, float]


def at(x: float, y: float) -> LatLon:
    """The point `x` metres east and `y` north of START."""
    lat, lon = local_to_latlon(START, x, y)
    return round(lat, 7), round(lon, 7)


def nodes(points: list[LatLon]) -> list[dict[str, float]]:
    return [{"lat": lat, "lon": lon} for lat, lon in points]


def square(x: float, y: float, half: float) -> list[LatLon]:
    corners = [(-half, -half), (half, -half), (half, half), (-half, half)]
    return [at(x + dx, y + dy) for dx, dy in [*corners, corners[0]]]


def circle(x: float, y: float, radius: float, n: int = 24) -> list[LatLon]:
    ring = [
        at(
            x + radius * math.cos(2 * math.pi * k / n),
            y + radius * math.sin(2 * math.pi * k / n),
        )
        for k in range(n)
    ]
    return [*ring, ring[0]]


def element(
    kind: str, osm_id: int, points: list[LatLon], **tags: str
) -> dict[str, Any]:
    if kind == "way":
        return {"type": "way", "id": osm_id, "tags": tags, "geometry": nodes(points)}
    return {
        "type": "relation",
        "id": osm_id,
        "tags": tags,
        "members": [{"type": "way", "role": "outer", "geometry": nodes(points)}],
    }


# A course of 800 by 800 m around START. Hole 1, a par 4 going north, 350 m
# to a round green of 15 m; hole 2, a par 3 going east, its green 50 m
# beyond its end; hole 3 without a green; a hole without a par, one
# numbered 19, one outside every course; a second course 500 m beyond the
# first's edge and a third too far.
COURSE = square(0, 0, 400)
ELEMENTS = [
    element("way", 111, COURSE, leisure="golf_course", name="Lakeside Golf Club"),
    element("way", 1, [at(-100, -300), at(-100, 50)], golf="hole", ref="1", par="4"),
    element("way", 2, circle(-100, 50, 15), golf="green"),
    element("way", 3, [at(0, 0), at(150, 0)], golf="hole", ref="2", par="3"),
    element("way", 4, circle(200, 0, 10), golf="green"),
    element("way", 5, [at(0, 100), at(0, 300)], golf="hole", ref="3", par="5"),
    element("way", 6, [at(100, 100), at(100, 300)], golf="hole", ref="4"),
    element("way", 7, [at(200, 100), at(200, 300)], golf="hole", ref="19", par="4"),
    element("way", 8, [at(2000, 0), at(2200, 0)], golf="hole", ref="5", par="4"),
    element("relation", 222, square(1300, 0, 400), leisure="golf_course"),
    element("way", 333, square(0, 3000, 300), leisure="golf_course", name="Far"),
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
            raise CoursesUnavailable("502 Bad Gateway")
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
    monkeypatch.setattr(golf_module, "BUDGET", budget)
    return budget


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def courses(tmp_path: Path, overpass: FakeOverpass, clock: Clock) -> GolfCourses:
    misses = Misses(clock=lambda: clock.at.timestamp())
    return GolfCourses(tmp_path / "golf-courses", clock, overpass, misses)


def metres(point: list[float] | tuple[float, float]) -> tuple[float, float]:
    x, y = latlon_to_local(START, (point[0], point[1]))
    return round(x, 1), round(y, 1)


# --- The geometry ---


def test_front_middle_back_lie_along_the_hole() -> None:
    hole = [at(-100, -300), at(-100, 50)]
    found = green_points(hole[-1], hole, circle(-100, 50, 15))
    assert found is not None
    front, middle, back = (metres(found[name]) for name in ("front", "middle", "back"))
    assert middle == pytest.approx((-100, 50), abs=0.5)
    assert front == pytest.approx((-100, 35), abs=0.5)
    assert back == pytest.approx((-100, 65), abs=0.5)


def test_a_hole_going_east_has_its_front_to_the_west() -> None:
    hole = [at(0, 0), at(150, 0)]
    found = green_points(hole[-1], hole, circle(200, 0, 10))
    assert found is not None
    assert metres(found["front"]) == pytest.approx((190, 0), abs=0.5)
    assert metres(found["back"]) == pytest.approx((210, 0), abs=0.5)


def test_no_points_for_what_no_green_is() -> None:
    hole = [at(0, 0), at(0, 100)]
    assert green_points(hole[-1], hole, [at(0, 100), at(1, 100)]) is None
    assert green_points(hole[-1], hole, square(0, 100, 200)) is None
    assert green_points(hole[-1], hole[:1], circle(0, 100, 10)) is None


def test_the_holes_are_the_courses_with_a_number_and_a_par() -> None:
    kept = courses_of(ELEMENTS)
    assert [course["id"] for course in kept] == ["way/111", "relation/222", "way/333"]
    first = kept[0]
    assert first["name"] == "Lakeside Golf Club"
    assert [(hole["number"], hole["par"]) for hole in first["holes"]] == [
        (1, 4),
        (2, 3),
        (3, 5),
    ]
    one, two, three = first["holes"]
    assert one["green"] is not None and two["green"] is not None
    # Hole 2's green is 50 m past its end: within GREEN_SLACK_M.
    assert metres(two["green"]["middle"]) == pytest.approx((200, 0), abs=0.5)
    assert three["green"] is None
    # The course without a name, and no hole of the first in the others.
    assert kept[1]["name"] is None and kept[1]["holes"] == []


def test_a_number_twice_keeps_the_first() -> None:
    again = element(
        "way", 9, [at(-50, -300), at(-50, 0)], golf="hole", ref="1", par="5"
    )
    kept = courses_of([*ELEMENTS[:3], again])
    assert [(hole["number"], hole["par"]) for hole in kept[0]["holes"]] == [(1, 4)]


# --- The cells ---


def test_the_query_holds_the_cells_boxes_and_nothing_of_the_point() -> None:
    cell = cell_of(START)
    query = query_of(cell)
    near = ",".join(f"{value:.5f}" for value in cell_box(cell))
    wide = ",".join(f"{value:.5f}" for value in cell_box(cell, HOLES_MARGIN_M))
    assert f"({near})" in query and f"({wide})" in query
    assert str(START[0]) not in query and str(START[1]) not in query
    assert "[maxsize:8388608]" in query and "[timeout:10]" in query
    assert query_of(cell_of((START[0] + 0.001, START[1]))) == query


def test_the_point_is_rounded_as_it_comes_in() -> None:
    assert rounded((46.0671234, 11.1214567)) == (46.067, 11.121)


def test_the_courses_near_the_point_are_the_contracts_example(
    courses: GolfCourses,
) -> None:
    found = courses.near(START)
    path = FIXTURES / "golf-courses.json"
    example = GolfCoursesBody.model_validate_json(path.read_text(encoding="utf-8"))
    assert found == example
    # The first inside (0 m), the second about 500 m away; the third too far.
    assert [course.distance_m for course in found.courses][0] == 0
    assert [course.id for course in found.courses] == ["way/111", "relation/222"]
    assert all(course.distance_m <= NEAR_M for course in found.courses)


def test_the_answer_has_its_caps(tmp_path: Path, clock: Clock) -> None:
    many = [
        element("way", 1000 + n, square(0, 0, 100 + n), leisure="golf_course")
        for n in range(MAX_COURSES + 3)
    ]
    holes = [
        element(
            "way", 2000 + n, [at(0, 0), at(0, 50)], golf="hole", ref=str(n), par="4"
        )
        for n in range(1, 40)
    ]
    kept = GolfCourses(tmp_path, clock, FakeOverpass([*many, *holes]), Misses())
    found = kept.near(START).courses
    assert len(found) == MAX_COURSES
    assert all(len(course.holes) <= MAX_HOLES for course in found)
    assert [hole.number for hole in found[0].holes] == list(range(1, MAX_HOLES + 1))


def test_overpass_is_asked_once_a_cell_for_thirty_days(
    courses: GolfCourses, overpass: FakeOverpass, clock: Clock
) -> None:
    courses.near(START)
    courses.near((START[0] + 0.0004, START[1] - 0.0004))
    assert len(overpass.queries) == 1
    clock.at = NOW + timedelta(days=KEEP_DAYS, seconds=1)
    courses.near(START)
    assert len(overpass.queries) == 2


def test_the_disk_holds_the_cell_alone_written_whole(
    courses: GolfCourses, tmp_path: Path
) -> None:
    folder = tmp_path / "golf-courses"
    assert not folder.exists()
    asked = (46.06747, 11.12153)
    courses.near(asked)
    (only,) = folder.iterdir()
    cell = cell_of(rounded(asked))
    assert only.name == f"{cell[0]}_{cell[1]}.json"
    kept = json.loads(only.read_text(encoding="utf-8"))
    assert set(kept) == {"fetched_at", "courses"}
    text = only.read_text(encoding="utf-8")
    for said in asked:
        assert str(said) not in text
    assert "user" not in text


def test_a_cell_without_courses_is_kept_too(tmp_path: Path, clock: Clock) -> None:
    empty = FakeOverpass([])
    kept = GolfCourses(tmp_path, clock, empty, Misses())
    assert kept.near(START).courses == []
    assert kept.near(START).courses == []
    assert len(empty.queries) == 1


def test_overpass_down_keeps_nothing_and_is_left_alone_a_while(
    courses: GolfCourses, overpass: FakeOverpass, tmp_path: Path, clock: Clock
) -> None:
    overpass.down = True
    with pytest.raises(CoursesUnavailable):
        courses.near(START)
    with pytest.raises(CoursesUnavailable):
        courses.near(START)
    assert len(overpass.queries) == 1
    assert not (tmp_path / "golf-courses").exists()
    overpass.down = False
    clock.at = NOW + timedelta(minutes=6)
    assert courses.near(START).courses


def test_an_answer_without_elements_is_no_answer(tmp_path: Path, clock: Clock) -> None:
    class Broken(FakeOverpass):
        def __call__(self, query: str) -> dict[str, Any]:
            return {"remark": "an answer without elements"}

    with pytest.raises(CoursesUnavailable):
        GolfCourses(tmp_path, clock, Broken(), Misses()).near(START)


def test_a_runtime_error_is_no_answer_and_is_not_kept(
    tmp_path: Path, clock: Clock
) -> None:
    # What Overpass sends when out of time or of memory: 200, no elements,
    # and the error in the remark. Not an empty cell for thirty days.
    class OutOfMemory(FakeOverpass):
        def __call__(self, query: str) -> dict[str, Any]:
            self.queries.append(query)
            return {
                "elements": [],
                "remark": "runtime error: Query run out of memory using about 8 MB.",
            }

    tired = OutOfMemory()
    kept = GolfCourses(
        tmp_path, clock, tired, Misses(clock=lambda: clock.at.timestamp())
    )
    for _ in range(2):
        with pytest.raises(CoursesUnavailable):
            kept.near(START)
    assert len(tired.queries) == 1
    assert list(tmp_path.iterdir()) == []


def test_any_other_failure_is_503_and_left_alone_a_while(
    tmp_path: Path, clock: Clock
) -> None:
    # Odd elements (a hole whose tags are no object): no 500 that would
    # ask Overpass again at the next request.
    odd = FakeOverpass([*ELEMENTS[:1], {"type": "way", "id": 9, "tags": "hole"}])
    kept = GolfCourses(tmp_path, clock, odd, Misses(clock=lambda: clock.at.timestamp()))
    for _ in range(2):
        with pytest.raises(CoursesUnavailable):
            kept.near(START)
    assert len(odd.queries) == 1
    assert list(tmp_path.iterdir()) == []


def test_the_cell_is_read_again_after_the_wait(tmp_path: Path, clock: Clock) -> None:
    # Another request wrote the cell while this one waited for the lock:
    # Overpass is not asked again.
    folder = tmp_path / "golf-courses"
    writer = GolfCourses(folder, clock, FakeOverpass(), Misses())

    class WrittenMeanwhile:
        def __init__(self) -> None:
            self.lock = threading.Lock()

        def acquire(self, timeout: float = -1) -> bool:
            writer.near(START)
            return self.lock.acquire()

        def release(self) -> None:
            self.lock.release()

    late = FakeOverpass()
    waiting = GolfCourses(folder, clock, late, Misses(), WrittenMeanwhile())  # type: ignore[arg-type]
    assert waiting.near(START).courses
    assert late.queries == []


def test_pars_and_numbers_out_of_bounds_are_left_out() -> None:
    odd = [
        element("way", 41, [at(-50, -300), at(-50, 0)], golf="hole", ref="0", par="4"),
        element("way", 42, [at(50, -300), at(50, 0)], golf="hole", ref="6", par="2"),
        element("way", 43, [at(150, -300), at(150, 0)], golf="hole", ref="7", par="7"),
        element("way", 44, [at(250, -300), at(250, 0)], golf="hole", ref="8", par="6"),
    ]
    (course,) = courses_of([ELEMENTS[0], *odd])
    assert [(hole["number"], hole["par"]) for hole in course["holes"]] == [(8, 6)]


def test_a_course_with_an_odd_id_is_left_out() -> None:
    odd = {**ELEMENTS[0], "id": "12; drop"}
    assert courses_of([odd]) == []


class Trickle:
    """An answer read `size` bytes at a time, `step` seconds a read."""

    def __init__(self, total: int, size: int, step: float = 0.0) -> None:
        self.left, self.size, self.step, self.now = total, size, step, 0.0

    def read(self, most: int) -> bytes:
        self.now += self.step
        part = min(self.left, self.size, most)
        self.left -= part
        return b" " * part

    def clock(self) -> float:
        return self.now


def test_overpass_is_read_up_to_its_cap() -> None:
    assert len(read_whole(Trickle(MAX_ANSWER_BYTES, 1 << 20))) == MAX_ANSWER_BYTES
    with pytest.raises(CoursesUnavailable, match="too long"):
        read_whole(Trickle(MAX_ANSWER_BYTES + 1, 1 << 20))


def test_overpass_is_read_within_its_time_in_all() -> None:
    # Every read is quick for the socket, the whole is not.
    slow = Trickle(100, 1, step=1.0)
    with pytest.raises(CoursesUnavailable, match="slowly"):
        read_whole(slow, slow.clock)
    assert slow.now <= WAIT_S + 2


def test_the_cells_older_than_thirty_days_are_deleted(
    courses: GolfCourses, clock: Clock
) -> None:
    folder = courses.folder
    courses.near(START)
    (kept,) = folder.iterdir()
    # The time on the disk is the day alone, not the minute of the request.
    day = NOW.replace(hour=0)
    assert json.loads(kept.read_text(encoding="utf-8"))["fetched_at"] == day.isoformat()
    assert kept.stat().st_mtime == day.timestamp()
    left = folder / "1_1.part"
    left.write_text("{", encoding="utf-8")
    os.utime(left, (day.timestamp(), day.timestamp()))
    clock.at = NOW + timedelta(days=KEEP_DAYS + 1)
    # Writing another cell sweeps the old ones.
    courses.near((START[0] + 0.05, START[1]))
    assert [path.name for path in folder.iterdir()] != [kept.name]
    assert not kept.exists() and not left.exists()
    assert len(list(folder.iterdir())) == 1


def test_the_log_line_has_neither_the_point_nor_the_cell(
    courses: GolfCourses, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="shaperoute_api.golf_courses"):
        courses.near(START)
    (line,) = [record.getMessage() for record in caplog.records]
    cell = cell_of(rounded(START))
    assert "046" not in line and str(cell[0]) not in line and str(cell[1]) not in line


def test_the_access_log_line_has_no_position() -> None:
    record = logging.LogRecord(
        ACCESS_LOGGER,
        logging.INFO,
        __file__,
        1,
        '%s - "%s %s HTTP/%s" %d',
        ("127.0.0.1:5000", "GET", "/golf-courses?lat=46.0671&lon=11.1214", "1.1", 200),
        None,
    )
    assert HideQueryString().filter(record)
    assert record.getMessage() == '127.0.0.1:5000 - "GET /golf-courses HTTP/1.1" 200'


def test_the_limits_are_the_contracts() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    assert f"GOLF_COURSES_NEAR_M = {int(NEAR_M)};" in contract
    assert f"GOLF_COURSES_MAX = {MAX_COURSES};" in contract
    assert f"GOLF_COURSES_LOOKS_PER_MINUTE = {LOOKS_PER_MINUTE};" in contract


# --- The endpoint ---


@pytest.fixture
def served(
    client: TestClient,  # noqa: F811
    courses: GolfCourses,
) -> Iterator[TestClient]:
    app: Any = client.app
    app.dependency_overrides[golf_courses_dependency] = lambda: courses
    yield client
    app.dependency_overrides.clear()


POINT = {"lat": START[0], "lon": START[1]}


def test_get_golf_courses_answers_the_nearest_first(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(served, 1)
    answer = served.get("/golf-courses", params=POINT, headers=me)
    assert answer.status_code == 200, answer.text
    path = FIXTURES / "golf-courses.json"
    assert answer.json() == json.loads(path.read_text(encoding="utf-8"))


def test_get_golf_courses_is_for_the_signed_in(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    assert served.get("/golf-courses", params=POINT).status_code == 401


def test_get_golf_courses_without_overpass_is_503(
    served: TestClient,
    database: Database,  # noqa: F811
    overpass: FakeOverpass,
) -> None:
    me = signed_up(served, 1)
    overpass.down = True
    answer = served.get("/golf-courses", params=POINT, headers=me)
    assert answer.status_code == 503
    assert answer.json()["error"]["code"] == "map_data_unavailable"


def test_an_account_asks_ten_times_a_minute_at_most(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(served, 1), signed_up(served, 2)
    for _ in range(LOOKS_PER_MINUTE):
        assert served.get("/golf-courses", params=POINT, headers=me).status_code == 200
    answer = served.get("/golf-courses", params=POINT, headers=me)
    assert answer.status_code == 429
    assert answer.json()["error"]["code"] == "too_many_requests"
    assert int(answer.headers["Retry-After"]) > 0
    assert served.get("/golf-courses", params=POINT, headers=other).status_code == 200


@pytest.mark.parametrize(
    "params", [{"lat": 91, "lon": 11}, {"lat": 46, "lon": -181}, {"lat": 46}]
)
def test_get_golf_courses_wants_a_point(
    served: TestClient,
    database: Database,  # noqa: F811
    params: dict[str, float],
) -> None:
    me = signed_up(served, 1)
    assert served.get("/golf-courses", params=params, headers=me).status_code == 422


# --- The budget of Overpass requests (part C5) ---


def test_a_kept_cell_takes_nothing_from_the_budget(
    tmp_path: Path, overpass: FakeOverpass, clock: Clock
) -> None:
    budget = OverpassBudget(calls_per_minute=1, clock=lambda: 0.0)
    misses = Misses(clock=lambda: clock.at.timestamp())
    courses = GolfCourses(tmp_path, clock, overpass, misses, budget=budget)
    courses.near(START)
    assert not budget.take()
    # The budget is over; the cell on disk is answered as before.
    for _ in range(5):
        assert courses.near(START) is not None
    assert len(overpass.queries) == 1


def test_no_budget_is_503_and_the_cell_is_not_left_alone(
    tmp_path: Path, overpass: FakeOverpass, clock: Clock
) -> None:
    now = [0.0]
    budget = OverpassBudget(calls_per_minute=1, clock=lambda: now[0])
    misses = Misses(clock=lambda: clock.at.timestamp())
    courses = GolfCourses(tmp_path, clock, overpass, misses, budget=budget)
    courses.near(START)
    far = (START[0] + 10 * CELL_DEG, START[1])
    with pytest.raises(CoursesUnavailable, match="budget"):
        courses.near(far)
    assert len(overpass.queries) == 1
    assert not misses.recent(cell_of(far))
    # The minute after, the cell is asked.
    now[0] += 61
    courses.near(far)
    assert len(overpass.queries) == 2


def test_overpass_answering_429_or_504_stops_the_budget(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for status in (429, 504):

        def refused(*args: Any, code: int = status, **kwargs: Any) -> Any:
            raise urllib.error.HTTPError(
                "http://overpass", code, "No", {}, None  # type: ignore[arg-type]
            )

        monkeypatch.setattr(golf_module.urllib.request, "urlopen", refused)
        budget = OverpassBudget()
        with pytest.raises(CoursesUnavailable, match=str(status)):
            golf_module.overpass("[out:json];", budget=budget)
        assert not budget.take()


def test_the_real_request_backs_off_the_golf_courses_own_budget(
    tmp_path: Path, clock: Clock, monkeypatch: pytest.MonkeyPatch
) -> None:
    def busy(*args: Any, **kwargs: Any) -> Any:
        raise urllib.error.HTTPError(
            "http://overpass", 504, "Busy", {}, None  # type: ignore[arg-type]
        )

    monkeypatch.setattr(golf_module.urllib.request, "urlopen", busy)
    budget = OverpassBudget()
    misses = Misses(clock=lambda: clock.at.timestamp())
    courses = GolfCourses(tmp_path, clock, misses=misses, budget=budget)
    with pytest.raises(CoursesUnavailable, match="504"):
        courses.near(START)
    assert not budget.take()
