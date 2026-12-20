"""The limits of GET /pitches (TASK-552 part B8, ADR-0436; the scan of
2026-12-05, defect d): the wait for the request asking Overpass, the cells
it did not answer for, and the requests of an account."""

from __future__ import annotations

import threading
from collections.abc import Iterator
from datetime import timedelta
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
from test_pitches import Clock, FakeOverpass

from shaperoute_api import pitches as pitches_module
from shaperoute_api.db import Database
from shaperoute_api.pitches import (
    CELL_DEG,
    LOOKS_PER_MINUTE,
    MISS_KEEP_S,
    Misses,
    Pitches,
    PitchesUnavailable,
    cell_of,
    pitches_dependency,
)

# A point one cell to the north of START.
NORTH = (START[0] + CELL_DEG, START[1])


@pytest.fixture
def overpass() -> FakeOverpass:
    return FakeOverpass()


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def misses(clock: Clock) -> Misses:
    return Misses(clock=lambda: clock.at.timestamp())


@pytest.fixture
def lock() -> threading.Lock:
    return threading.Lock()


@pytest.fixture
def pitches(
    tmp_path: Path,
    overpass: FakeOverpass,
    clock: Clock,
    misses: Misses,
    lock: threading.Lock,
) -> Pitches:
    return Pitches(tmp_path / "pitches", clock, overpass, misses, lock, 0.05)


# --- The wait for the request asking Overpass ---


def test_a_request_waits_a_moment_for_another_then_gives_up(
    pitches: Pitches, overpass: FakeOverpass, lock: threading.Lock
) -> None:
    with lock:
        with pytest.raises(PitchesUnavailable):
            pitches.near(START)
    assert overpass.queries == []
    # Not a cell Overpass did not answer for: asked as soon as it is free.
    assert len(pitches.near(START).pitches) == 2


def test_a_kept_cell_answers_while_another_request_asks(
    pitches: Pitches, overpass: FakeOverpass, lock: threading.Lock
) -> None:
    pitches.near(START)
    with lock:
        assert len(pitches.near(START).pitches) == 2
    assert len(overpass.queries) == 1


def test_the_lock_is_let_go_when_overpass_does_not_answer(
    pitches: Pitches, overpass: FakeOverpass, lock: threading.Lock
) -> None:
    overpass.down = True
    with pytest.raises(PitchesUnavailable):
        pitches.near(START)
    assert not lock.locked()


# --- The cells Overpass did not answer for ---


def test_a_cell_not_answered_is_left_alone_for_a_while(
    pitches: Pitches, overpass: FakeOverpass, clock: Clock
) -> None:
    overpass.down = True
    for _ in range(3):
        with pytest.raises(PitchesUnavailable):
            pitches.near(START)
    assert len(overpass.queries) == 1
    overpass.down = False
    clock.at += timedelta(seconds=MISS_KEEP_S - 1)
    with pytest.raises(PitchesUnavailable):
        pitches.near(START)
    clock.at += timedelta(seconds=1)
    assert len(pitches.near(START).pitches) == 2
    assert len(overpass.queries) == 2


def test_another_cell_is_still_asked(pitches: Pitches, overpass: FakeOverpass) -> None:
    overpass.down = True
    with pytest.raises(PitchesUnavailable):
        pitches.near(START)
    overpass.down = False
    assert cell_of(NORTH) != cell_of(START)
    pitches.near(NORTH)
    assert len(overpass.queries) == 2


def test_an_answer_without_elements_is_remembered_too(
    tmp_path: Path, clock: Clock, misses: Misses
) -> None:
    asked: list[str] = []

    def odd(query: str) -> dict[str, Any]:
        asked.append(query)
        return {"remark": "runtime error"}

    odd_pitches = Pitches(tmp_path, clock, odd, misses)
    for _ in range(2):
        with pytest.raises(PitchesUnavailable):
            odd_pitches.near(START)
    assert len(asked) == 1


def test_the_misses_forget_the_cells_whose_time_is_over(clock: Clock) -> None:
    misses = Misses(clock=lambda: clock.at.timestamp())
    misses.remember((1, 1))
    clock.at += timedelta(seconds=MISS_KEEP_S)
    assert not misses.recent((1, 1))
    misses.remember((2, 2))
    assert misses._until.keys() == {(2, 2)}


def test_the_api_shares_one_lock_and_one_memory(tmp_path: Path, clock: Clock) -> None:
    one = Pitches(tmp_path, clock)
    other = Pitches(tmp_path, clock)
    assert one.misses is other.misses is pitches_module._misses
    assert one.lock is other.lock is pitches_module._asking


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


def ask(served: TestClient, headers: Any) -> Any:
    return served.get(
        "/pitches", params={"lat": START[0], "lon": START[1]}, headers=headers
    )


def test_an_account_asks_a_few_times_a_minute(
    served: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(served, 1), signed_up(served, 2)
    for _ in range(LOOKS_PER_MINUTE):
        assert ask(served, me).status_code == 200
    answer = ask(served, me)
    assert answer.status_code == 429
    assert answer.json()["error"]["code"] == "too_many_requests"
    assert 0 < int(answer.headers["Retry-After"]) <= 60
    # Each account has its own.
    assert ask(served, other).status_code == 200


def test_overpass_down_is_asked_once_for_many_requests(
    served: TestClient,
    database: Database,  # noqa: F811
    overpass: FakeOverpass,
) -> None:
    me = signed_up(served, 1)
    overpass.down = True
    for _ in range(3):
        answer = ask(served, me)
        assert answer.status_code == 503
        assert answer.json()["error"]["code"] == "map_data_unavailable"
    assert len(overpass.queries) == 1
