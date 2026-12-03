"""«Add from a photo» (TASK-489 part M, ADR-0397 notes 10 and 11): the two
addresses, the line and its brakes, what is kept and what is logged.

No Ollama, no network, no database: the model is a function of the test,
the account comes from the token as a number, the clocks are the test's and
the readings are read when the test says so (`run_next`)."""

from __future__ import annotations

import base64
import io
import json
import logging
import threading
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from PIL import Image
from route_engine.models import InvalidRequestError
from route_engine.network import FileSource
from shaperoute_ai.food_photo import KEEP_LOADED, FoodItem, FoodPhotoModel
from shaperoute_ai.reading import ModelUnavailableError

from shaperoute_api import food_photos
from shaperoute_api.accounts import NOT_SIGNED_IN, AccountError, current_user
from shaperoute_api.app import create_app
from shaperoute_api.food_photos import (
    BUSY_RETRY_S,
    KEEP_AFTER_READ_S,
    KEEP_S,
    MAX_PHOTO_BYTES,
    MAX_SIDE_PX,
    MAX_WAITING,
    MEMORY_POLL_S,
    MEMORY_WAIT_S,
    MIN_AVAILABLE_BYTES,
    MODEL_THREADS,
    MODEL_VARIABLE,
    OWN_READING_RETRY_S,
    PHOTOS_PER_ACCOUNT_PER_DAY,
    READING_TIMEOUT_S,
    ROUTE_POLL_S,
    ROUTE_WAIT_S,
    URL_VARIABLE,
    FoodPhotoReadingBody,
    FoodPhotoReadings,
    RoutesInFlight,
    available_bytes,
    install_food_photos,
    list_ready_push,
    photo_of,
    readings_from_env,
)
from shaperoute_api.push import PushEvent

REPO = Path(__file__).resolve().parents[3]
LEVICO_GRAPH = REPO / "services/route-engine/tests/fixtures/levico_walk_1km.graphml"
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
URL = "/me/food-photo-readings"
NOON = datetime(2026, 12, 2, 12, 0, tzinfo=UTC)
PASTA = [FoodItem("cooked pasta", 180), FoodItem("tomato sauce", 90)]


def jpeg(side: int = 64, kind: str = "JPEG") -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (side, side // 2), (200, 120, 40)).save(out, kind)
    return out.getvalue()


def photo(data: bytes | None = None) -> dict[str, str]:
    return {"image": base64.b64encode(jpeg() if data is None else data).decode()}


def token(user_id: int) -> dict[str, str]:
    return {"Authorization": f"Bearer {user_id}"}


class Model:
    """The model of the tests: answers `answer`, or raises it, and keeps the
    photos it was shown."""

    def __init__(self, answer: Any = PASTA) -> None:
        self.answer = answer
        self.seen: list[bytes] = []

    def __call__(self, photo: bytes) -> list[FoodItem]:
        self.seen.append(photo)
        if isinstance(self.answer, Exception):
            raise self.answer
        return list(self.answer)


class World:
    """An API with the readings on, and everything a test moves: the model,
    the two clocks, whether a route is being drawn, the memory free."""

    def __init__(self, answer: Any = PASTA) -> None:
        self.model = Model(answer)
        self.seconds = 0.0
        self.now = NOON
        self.routes_busy = False
        self.slept: list[float] = []
        # After this many pauses of a waiting reading the route has ended.
        self.route_ends_after: int | None = None
        # What the server has free; None where it cannot be known.
        self.available: int | None = None
        # After this many pauses of a waiting reading there is memory again.
        self.memory_frees_after: int | None = None
        # Who was told a list is ready: the account, the reading.
        self.told: list[tuple[int, str]] = []
        self.readings = FoodPhotoReadings(
            self.model,
            routes_busy=lambda: self.routes_busy,
            available=lambda: self.available,
            clock=lambda: self.seconds,
            now=lambda: self.now,
            sleep=self._sleep,
            worker=False,
            ready=lambda user_id, reading_id: self.told.append((user_id, reading_id)),
        )
        self.client = client_with(self.readings)

    def _sleep(self, seconds: float) -> None:
        self.slept.append(seconds)
        self.seconds += seconds
        if (
            self.route_ends_after is not None
            and len(self.slept) >= self.route_ends_after
        ):
            self.routes_busy = False
        if (
            self.memory_frees_after is not None
            and len(self.slept) >= self.memory_frees_after
        ):
            self.available = MIN_AVAILABLE_BYTES

    def send(self, user_id: int = 1, data: bytes | None = None) -> Any:
        return self.client.post(URL, json=photo(data), headers=token(user_id))

    def sent(self, user_id: int = 1) -> str:
        answer = self.send(user_id)
        assert answer.status_code == 202, answer.text
        reading_id: str = answer.json()["id"]
        return reading_id

    def read(self, reading_id: str, user_id: int = 1) -> Any:
        return self.client.get(f"{URL}/{reading_id}", headers=token(user_id))

    def status(self, reading_id: str, user_id: int = 1) -> str:
        answer = self.read(reading_id, user_id)
        assert answer.status_code == 200, answer.text
        status: str = answer.json()["status"]
        return status


def signed_in(request: Request) -> Any:
    """The account of the tests: the token is its id."""
    given = request.headers.get("Authorization", "").removeprefix("Bearer ")
    if not given.isdigit():
        raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
    return SimpleNamespace(id=int(given))


def client_with(readings: FoodPhotoReadings | None) -> TestClient:
    app = create_app(FileSource(LEVICO_GRAPH))
    app.dependency_overrides[current_user] = signed_in
    app.state.food_photos = readings
    return TestClient(app)


def error_of(answer: Any) -> str:
    code: str = answer.json()["error"]["code"]
    return code


# --- Off -------------------------------------------------------------------


def test_without_a_model_both_addresses_answer_503() -> None:
    client = client_with(None)

    sent = client.post(URL, json=photo(), headers=token(1))
    asked = client.get(f"{URL}/abc", headers=token(1))

    assert (sent.status_code, error_of(sent)) == (503, "ai_unavailable")
    assert (asked.status_code, error_of(asked)) == (503, "ai_unavailable")
    # Off for everybody: said before the account is asked for.
    assert client.post(URL, json=photo()).status_code == 503
    assert client.get(f"{URL}/abc").status_code == 503


def test_the_api_starts_with_the_readings_off(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(MODEL_VARIABLE, raising=False)
    app = create_app(FileSource(LEVICO_GRAPH))
    assert app.state.food_photos is None


def test_the_model_comes_from_the_environment() -> None:
    assert readings_from_env(lambda: False, {}) is None
    assert readings_from_env(lambda: False, {MODEL_VARIABLE: "  "}) is None

    here = readings_from_env(lambda: False, {MODEL_VARIABLE: " qwen3-vl:2b "})
    there = readings_from_env(
        lambda: False,
        {MODEL_VARIABLE: "qwen3-vl:2b", URL_VARIABLE: "http://ollama:11434"},
    )

    assert here is not None and there is not None
    model = here._read.__self__  # type: ignore[attr-defined]
    assert isinstance(model, FoodPhotoModel)
    assert model.model == "qwen3-vl:2b"
    assert model.url == "http://127.0.0.1:11434"
    # The brakes of this file are the ones the model gets: two of the four
    # vCPUs, and five minutes (the slowest reading measured took 128 s).
    assert (model.timeout_s, model.threads) == (READING_TIMEOUT_S, MODEL_THREADS)
    assert (model.timeout_s, model.threads) == (300.0, 2)
    # And the server's own memory is what a reading looks at.
    assert here._available is available_bytes
    assert there._read.__self__.url == "http://ollama:11434"  # type: ignore[attr-defined]


# --- The two requests -------------------------------------------------------


def test_a_photo_is_queued_then_read() -> None:
    world = World()

    sent = world.send()
    assert sent.status_code == 202
    reading_id = sent.json()["id"]
    assert sent.json() == {"id": reading_id, "status": "queued", "items": None}
    assert world.status(reading_id) == "queued"

    assert world.readings.run_next() is True
    assert world.readings.run_next() is False

    assert world.read(reading_id).json() == {
        "id": reading_id,
        "status": "done",
        "items": [
            {"name": "cooked pasta", "grams": 180},
            {"name": "tomato sauce", "grams": 90},
        ],
    }


def test_the_answer_has_the_shape_of_the_fixture() -> None:
    fixture = json.loads((FIXTURES / "food-photo-reading.json").read_text("utf-8"))
    assert FoodPhotoReadingBody.model_validate(fixture).model_dump() == fixture

    world = World()
    reading_id = world.sent()
    world.readings.run_next()
    answer = world.read(reading_id).json()

    assert set(answer) == set(fixture)
    assert all(set(item) == {"name", "grams"} for item in answer["items"])


def test_a_photo_with_no_food_is_done_with_no_items() -> None:
    world = World(answer=[])
    reading_id = world.sent()
    world.readings.run_next()

    assert world.read(reading_id).json()["status"] == "done"
    assert world.read(reading_id).json()["items"] == []


def test_the_model_sees_the_photo_as_it_was_sent() -> None:
    world = World()
    data = jpeg(side=MAX_SIDE_PX)
    world.send(data=data)
    world.readings.run_next()

    assert world.model.seen == [data]


def test_while_the_model_reads_the_status_is_reading() -> None:
    world = World()
    seen: list[str] = []
    reading_id = world.sent()
    world.model.answer = PASTA

    def reads(photo: bytes) -> list[FoodItem]:
        seen.append(world.status(reading_id))
        return PASTA

    world.readings._read = reads
    world.readings.run_next()

    assert seen == ["reading"]
    assert world.status(reading_id) == "done"


def test_a_model_that_fails_gives_a_failed_reading() -> None:
    world = World(answer=ModelUnavailableError("Ollama does not answer"))
    reading_id = world.sent()
    world.readings.run_next()

    assert world.read(reading_id).json() == {
        "id": reading_id,
        "status": "failed",
        "items": None,
    }


def test_any_other_error_is_a_failed_reading_too() -> None:
    world = World(answer=RuntimeError("boom"))
    reading_id = world.sent()

    assert world.readings.run_next() is True
    assert world.status(reading_id) == "failed"


def test_the_photos_are_read_in_the_order_they_came() -> None:
    world = World()
    first, second = world.sent(1), world.sent(2)

    world.readings.run_next()
    assert (world.status(first, 1), world.status(second, 2)) == ("done", "queued")
    world.readings.run_next()
    assert world.status(second, 2) == "done"


# --- Whose it is ------------------------------------------------------------


def test_both_addresses_need_an_account() -> None:
    world = World()
    reading_id = world.sent()

    sent = world.client.post(URL, json=photo())
    asked = world.client.get(f"{URL}/{reading_id}")

    assert (sent.status_code, error_of(sent)) == (401, "not_signed_in")
    assert (asked.status_code, error_of(asked)) == (401, "not_signed_in")
    assert world.model.seen == []


def test_a_reading_is_only_its_owners() -> None:
    world = World()
    reading_id = world.sent(1)
    world.readings.run_next()

    other = world.read(reading_id, user_id=2)
    unknown = world.read("nothing", user_id=1)

    assert (other.status_code, error_of(other)) == (404, "http_error")
    assert unknown.status_code == 404
    assert world.status(reading_id, 1) == "done"


# --- The photo is not kept ---------------------------------------------------


@pytest.mark.parametrize(
    "answer",
    [PASTA, ModelUnavailableError("off"), RuntimeError("boom")],
    ids=["done", "model off", "other error"],
)
def test_the_photo_is_dropped_when_the_reading_ends(answer: Any) -> None:
    world = World(answer=answer)
    reading_id = world.sent()
    assert world.readings._readings[reading_id].jpeg is not None

    world.readings.run_next()

    assert world.readings._readings[reading_id].jpeg is None


def test_the_photo_is_dropped_when_the_routes_never_pause() -> None:
    world = World()
    world.routes_busy = True
    reading_id = world.sent()
    world.readings.run_next()

    assert world.readings._readings[reading_id].jpeg is None


def test_the_log_has_no_foods_no_photo_and_no_account(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO, logger="shaperoute_api.food_photos")
    world = World()
    done = world.sent(987654321)
    world.seconds += 30
    world.readings.run_next()
    world.model.answer = RuntimeError("cooked pasta 180 g")
    failed = world.sent(987654321)
    world.readings.run_next()

    text = caplog.text
    assert f"food photo {done}: done, 2 foods" in text
    assert f"food photo {failed}: failed (RuntimeError), 0 foods" in text
    assert "after 30 s in line" in text
    assert "pasta" not in text and "tomato" not in text
    assert "987654321" not in text
    assert base64.b64encode(jpeg()).decode()[:40] not in text


# --- The brakes ---------------------------------------------------------------


def test_two_may_wait_and_the_next_is_told_to_try_later() -> None:
    world = World()
    for user_id in range(1, 2 + MAX_WAITING):
        world.sent(user_id)

    full = world.send(user_id=99)

    assert (full.status_code, error_of(full)) == (503, "ai_unavailable")
    assert full.headers["Retry-After"] == str(BUSY_RETRY_S)
    # One is read: there is room for one more, and 99 lost none of its day.
    world.readings.run_next()
    assert world.send(user_id=99).status_code == 202


def test_an_account_waits_for_its_own_photo() -> None:
    world = World()
    first = world.sent(1)

    again = world.send(1)

    assert (again.status_code, error_of(again)) == (429, "too_many_requests")
    assert again.headers["Retry-After"] == str(OWN_READING_RETRY_S)
    world.readings.run_next()
    assert world.status(first) == "done"
    assert world.send(1).status_code == 202


def test_ten_photos_a_day_for_an_account_then_tomorrow() -> None:
    world = World()
    for _ in range(PHOTOS_PER_ACCOUNT_PER_DAY):
        world.sent(1)
        world.readings.run_next()

    over = world.send(1)

    assert (over.status_code, error_of(over)) == (429, "too_many_requests")
    assert "10 photos" in over.json()["error"]["message"]
    assert over.headers["Retry-After"] == str(12 * 3600)
    assert len(world.model.seen) == PHOTOS_PER_ACCOUNT_PER_DAY
    # Another account still has its own ten, and at midnight UTC so does 1.
    assert world.send(2).status_code == 202
    world.now = NOON + timedelta(hours=12)
    assert world.send(1).status_code == 202


def test_a_failed_reading_counts_against_the_day() -> None:
    # The model was asked, and took its minutes of every vCPU.
    world = World(answer=ModelUnavailableError("too slow"))
    for _ in range(PHOTOS_PER_ACCOUNT_PER_DAY):
        world.sent(1)
        world.readings.run_next()

    assert world.send(1).status_code == 429


def test_a_photo_refused_does_not_count_against_the_day() -> None:
    world = World()
    for _ in range(PHOTOS_PER_ACCOUNT_PER_DAY + 2):
        assert world.send(1, data=jpeg(kind="PNG")).status_code == 422

    assert world.send(1).status_code == 202


def test_the_whole_server_has_a_day_too(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(food_photos, "PHOTOS_PER_DAY", 3)
    world = World()
    for user_id in (1, 2, 3):
        world.sent(user_id)
        world.readings.run_next()

    over = world.send(4)

    assert (over.status_code, error_of(over)) == (503, "ai_unavailable")
    assert over.headers["Retry-After"] == str(12 * 3600)
    world.now = NOON + timedelta(days=1)
    assert world.send(4).status_code == 202


def test_a_reading_waits_for_the_route_being_drawn() -> None:
    world = World()
    world.routes_busy = True
    world.route_ends_after = 3
    reading_id = world.sent()
    seen: list[bool] = []
    world.readings._read = lambda photo: seen.append(world.routes_busy) or PASTA

    world.readings.run_next()

    assert world.slept == [ROUTE_POLL_S] * 3
    # The model was asked only once no route was being drawn.
    assert seen == [False]
    assert world.status(reading_id) == "done"


def test_a_reading_stays_queued_while_it_waits_for_a_route() -> None:
    world = World()
    world.routes_busy = True
    reading_id = world.sent()
    seen: list[str] = []
    pause = world.readings._sleep

    def looking(seconds: float) -> None:
        seen.append(world.status(reading_id))
        pause(seconds)

    world.readings._sleep = looking
    world.readings.run_next()

    assert set(seen) == {"queued"}


def test_routes_without_a_pause_fail_the_reading_and_give_the_day_back() -> None:
    world = World()
    world.routes_busy = True
    for _ in range(PHOTOS_PER_ACCOUNT_PER_DAY + 2):
        reading_id = world.sent(1)
        world.slept.clear()
        world.readings.run_next()

        assert world.status(reading_id) == "failed"
        assert sum(world.slept) == ROUTE_WAIT_S
        # Collected: forgotten before the next one is sent.
        world.seconds += KEEP_AFTER_READ_S + 1

    # The model was never asked: none of them counted.
    assert world.model.seen == []
    world.routes_busy = False
    assert world.send(1).status_code == 202


# --- The memory ---------------------------------------------------------------


def test_a_reading_waits_for_the_memory_the_model_needs() -> None:
    world = World()
    world.available = MIN_AVAILABLE_BYTES - 1
    world.memory_frees_after = 2
    reading_id = world.sent()

    world.readings.run_next()

    assert world.slept == [MEMORY_POLL_S] * 2
    assert world.status(reading_id) == "done"


def test_memory_short_all_the_while_fails_the_reading_and_gives_the_day_back() -> None:
    world = World()
    world.available = MIN_AVAILABLE_BYTES - 1
    for _ in range(PHOTOS_PER_ACCOUNT_PER_DAY + 2):
        reading_id = world.sent(1)
        world.slept.clear()
        world.readings.run_next()

        assert world.status(reading_id) == "failed"
        assert sum(world.slept) == MEMORY_WAIT_S
        world.seconds += KEEP_AFTER_READ_S + 1

    # The model was never asked: nothing was loaded, none of them counted.
    assert world.model.seen == []
    world.available = MIN_AVAILABLE_BYTES
    assert world.send(1).status_code == 202


def test_the_photo_is_dropped_when_the_memory_never_frees() -> None:
    world = World()
    world.available = 0
    world.sent()

    world.readings.run_next()

    assert [r.jpeg for r in world.readings._readings.values()] == [None]


def test_the_memory_the_loaded_model_holds_does_not_stop_the_next_photo() -> None:
    world = World()
    first, second = world.sent(1), world.sent(2)
    world.readings.run_next()
    # Ollama still holds the model: what is missing is the model itself.
    world.available = 600_000_000
    world.seconds += KEEP_LOADED - 10

    world.readings.run_next()

    assert world.slept == []
    assert (world.status(first), world.status(second, 2)) == ("done", "done")


def test_once_ollama_has_let_the_model_go_the_memory_is_looked_at_again() -> None:
    world = World()
    world.sent(1)
    world.readings.run_next()
    world.available = 600_000_000
    world.seconds += KEEP_LOADED + 1
    late = world.sent(2)

    world.readings.run_next()

    assert sum(world.slept) == MEMORY_WAIT_S
    assert world.status(late, 2) == "failed"


def test_where_the_memory_cannot_be_known_there_is_no_brake() -> None:
    world = World()
    world.available = None
    reading_id = world.sent()

    world.readings.run_next()

    assert world.slept == []
    assert world.status(reading_id) == "done"


def test_routes_and_memory_are_each_waited_for() -> None:
    world = World()
    world.routes_busy = True
    world.route_ends_after = 2
    world.available = 0
    world.memory_frees_after = 4
    reading_id = world.sent()

    world.readings.run_next()

    assert world.slept == [ROUTE_POLL_S] * 2 + [MEMORY_POLL_S] * 2
    assert world.status(reading_id) == "done"


def test_the_memory_free_is_read_from_the_kernel(tmp_path: Path) -> None:
    meminfo = tmp_path / "meminfo"
    meminfo.write_text(
        "MemTotal:        7937012 kB\n"
        "MemFree:          213456 kB\n"
        "MemAvailable:    4160000 kB\n"
    )
    assert available_bytes(str(meminfo)) == 4_160_000 * 1024
    # The model fits in what the server has free with nothing loaded.
    assert 4_160_000 * 1024 >= MIN_AVAILABLE_BYTES

    meminfo.write_text("MemTotal: 7937012 kB\n")
    assert available_bytes(str(meminfo)) is None
    meminfo.write_text("MemAvailable: many kB\n")
    assert available_bytes(str(meminfo)) is None
    assert available_bytes(str(tmp_path / "none")) is None


# --- The account is told its list is ready -----------------------------------


def test_a_list_with_foods_is_told_to_its_account_once() -> None:
    world = World()
    first = world.sent(user_id=7)
    second = world.sent(user_id=8)

    world.readings.run_next()
    assert world.told == [(7, first)]
    world.readings.run_next()
    assert world.told == [(7, first), (8, second)]
    # Asking for the list tells nobody again.
    assert world.status(first, 7) == "done"
    assert world.readings.run_next() is False
    assert len(world.told) == 2


@pytest.mark.parametrize(
    "answer", [[], ModelUnavailableError("Ollama does not answer"), RuntimeError("x")]
)
def test_an_empty_list_and_a_failed_reading_tell_nobody(answer: Any) -> None:
    world = World(answer=answer)
    world.sent()

    assert world.readings.run_next() is True

    assert world.told == []


def test_a_reading_the_model_was_never_asked_tells_nobody() -> None:
    world = World()
    world.routes_busy = True
    reading_id = world.sent()
    world.readings.run_next()
    assert world.status(reading_id) == "failed"
    assert world.told == []

    short = World()
    short.available = MIN_AVAILABLE_BYTES - 1
    reading_id = short.sent()
    short.readings.run_next()
    assert short.status(reading_id) == "failed"
    assert short.told == []


def test_a_telling_that_fails_leaves_the_reading_done(
    caplog: pytest.LogCaptureFixture,
) -> None:
    world = World()

    def broken(user_id: int, reading_id: str) -> None:
        raise RuntimeError("cooked pasta")

    world.readings.ready = broken
    reading_id = world.sent()
    with caplog.at_level(logging.INFO, logger="shaperoute_api.food_photos"):
        assert world.readings.run_next() is True

    assert world.status(reading_id) == "done"
    assert "was not told (RuntimeError)" in caplog.text
    # The type of the error only: never its words, which may carry anything.
    assert "pasta" not in caplog.text


class Told:
    """A pusher that keeps what it is asked to notify."""

    def __init__(self) -> None:
        self.events: list[PushEvent] = []

    def notify(self, event: PushEvent) -> None:
        self.events.append(event)


def test_the_api_tells_with_a_push_to_the_account_s_own_phones() -> None:
    app = FastAPI()
    app.state.pusher = Told()
    readings = FoodPhotoReadings(Model(PASTA), worker=False)
    install_food_photos(app, readings=readings)

    reading_id = readings.submit(5, jpeg()).id
    readings.run_next()

    # The account is both who "acted" and who is told; the reading's id
    # tells this list from the next one of the same day.
    assert app.state.pusher.events == [
        PushEvent("food_list_ready", 5, 5, key=reading_id)
    ]


def test_readings_given_their_own_telling_keep_it() -> None:
    app = FastAPI()
    app.state.pusher = Told()
    told: list[int] = []
    readings = FoodPhotoReadings(
        Model(PASTA), worker=False, ready=lambda user_id, _: told.append(user_id)
    )
    install_food_photos(app, readings=readings)

    readings.submit(5, jpeg())
    readings.run_next()

    assert told == [5]
    assert app.state.pusher.events == []


def test_without_a_pusher_a_list_is_ready_and_nobody_is_told() -> None:
    app = FastAPI()
    tell = list_ready_push(app)

    tell(5, "a-reading")  # No pusher on the app: nothing, and no error.

    app.state.pusher = None
    tell(5, "a-reading")


# --- How long a reading is kept ----------------------------------------------


def test_a_reading_nobody_collects_is_forgotten_after_half_an_hour() -> None:
    assert KEEP_S == 30 * 60
    for later, status in ((KEEP_S - 1, 200), (KEEP_S + 1, 404)):
        world = World()
        reading_id = world.sent()
        world.readings.run_next()

        world.seconds += later

        assert world.read(reading_id).status_code == status


def test_a_reading_collected_can_be_asked_again_for_a_minute() -> None:
    world = World()
    reading_id = world.sent()
    world.readings.run_next()

    assert world.status(reading_id) == "done"
    world.seconds += KEEP_AFTER_READ_S - 1
    assert world.status(reading_id) == "done"
    world.seconds += 2

    assert world.read(reading_id).status_code == 404


def test_a_reading_still_in_line_is_never_forgotten() -> None:
    world = World()
    reading_id = world.sent()
    assert world.status(reading_id) == "queued"

    world.seconds += 10 * KEEP_S

    assert world.status(reading_id) == "queued"


# --- What a photo must be ----------------------------------------------------


@pytest.mark.parametrize(
    ("data", "fragment"),
    [
        (jpeg(kind="PNG"), "only JPEG"),
        (jpeg(side=MAX_SIDE_PX + 1), f"at most {MAX_SIDE_PX} px"),
        (b"not a picture at all", "cannot read the photo"),
        (b"", "cannot read the photo"),
    ],
    ids=["png", "too large", "not a picture", "empty"],
)
def test_what_is_not_a_small_jpeg_is_refused(data: bytes, fragment: str) -> None:
    world = World()

    answer = world.send(data=data)

    assert (answer.status_code, error_of(answer)) == (422, "invalid_request")
    assert fragment in answer.json()["error"]["message"]
    assert world.readings.run_next() is False


def test_a_body_that_is_not_base64_or_has_more_is_refused() -> None:
    world = World()

    garbled = world.client.post(URL, json={"image": "@@@"}, headers=token(1))
    extra = world.client.post(URL, json={**photo(), "meal": "lunch"}, headers=token(1))
    heavy = world.client.post(
        URL, json={"image": "A" * (4 * MAX_PHOTO_BYTES)}, headers=token(1)
    )

    assert [a.status_code for a in (garbled, extra, heavy)] == [422, 422, 422]
    assert "base64" in garbled.json()["error"]["message"]
    assert world.readings.run_next() is False


def test_a_photo_over_a_megabyte_is_refused() -> None:
    data = jpeg() + b"\0" * (MAX_PHOTO_BYTES + 1)
    with pytest.raises(AccountError) as refused:
        photo_of(base64.b64encode(data).decode())
    assert (refused.value.status, refused.value.code) == (422, "invalid_request")

    assert photo_of(base64.b64encode(jpeg(MAX_SIDE_PX)).decode()) == jpeg(MAX_SIDE_PX)


# --- A route being drawn -------------------------------------------------------


def test_routes_in_flight_counts_the_calls_of_the_planner() -> None:
    routes = RoutesInFlight()
    seen: list[bool] = []

    def planner(shape: str, fail: bool = False) -> str:
        seen.append(routes.busy())
        if fail:
            raise ValueError(shape)
        return shape.upper()

    counted = routes.counting(planner)

    assert routes.busy() is False
    assert counted("heart") == "HEART"
    with pytest.raises(ValueError):
        counted("star", fail=True)
    assert seen == [True, True]
    assert routes.busy() is False


def test_the_api_counts_its_own_planner(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(MODEL_VARIABLE, "qwen3-vl:2b")
    seen: list[bool] = []

    def planner(request: Any, ground: Any) -> Any:
        seen.append(app.state.food_photos._routes_busy())
        raise InvalidRequestError("no route in this test")

    app = create_app(FileSource(LEVICO_GRAPH), planner=planner)
    body = {
        "start": [46.0122, 11.2986],
        "shape": "circle",
        "distance_m": 1500,
        "activity": "running",
    }

    answer = TestClient(app).post("/routes", json=body)

    assert answer.status_code == 422
    assert seen == [True]
    assert app.state.food_photos._routes_busy() is False


# --- The thread ----------------------------------------------------------------


def test_the_first_photo_starts_the_thread_that_reads() -> None:
    shown = threading.Event()

    def reads(photo: bytes) -> list[FoodItem]:
        shown.set()
        return PASTA

    readings = FoodPhotoReadings(reads)
    assert readings._thread is None

    first = readings.submit(1, jpeg())
    assert shown.wait(5)
    second = readings.submit(2, jpeg())

    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        ended = [readings.get(1, first.id), readings.get(2, second.id)]
        if all(body is not None and body.status == "done" for body in ended):
            break
        time.sleep(0.01)
    else:
        pytest.fail("the readings were not read by the thread")
    assert readings._thread is not None and readings._thread.daemon
