"""«Add from a photo» in the food diary (TASK-489 part M, ADR-0397 notes 10
and 11, docs/API.md, «Le foto del cibo»).

The app sends a photo of a meal, already reduced and written again as a
JPEG; a model that sees, in Ollama on this server, proposes the foods and
their grams (shaperoute_ai.food_photo). The model never gives calories: the
app works them out from its food table, and the user confirms every row.

In two requests, as the route jobs (ADR-0032), because a reading takes
minutes: POST /me/food-photo-readings answers at once with an id, GET
/me/food-photo-readings/{id} says queued, reading, done with the foods, or
failed. Everything lives in memory, in this process: no table, no file.

The photo is never written to disk and is dropped as soon as the model has
answered. The log has the time, the seconds, how many foods and how it
ended: never the photo, the foods or the account.

A reading that ends with at least one food is told to the account's phones
(push.py, «Your food list is ready.»), by the rules of every push: only
with «Push notifications» on, and never the foods in its text. An empty
list and a failed reading tell nobody (the user's choice of 2026-12-03):
the app shows them when it is opened.

Off until SHAPEROUTE_FOOD_PHOTO_MODEL names a model pulled in Ollama: both
addresses answer 503 ai_unavailable.
"""

from __future__ import annotations

import binascii
import io
import logging
import math
import os
import threading
import time
import uuid
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal, ParamSpec, TypeVar

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from PIL import Image
from pydantic import BaseModel, ConfigDict, Field
from shaperoute_ai.food_photo import (
    KEEP_LOADED,
    MAX_FOODS,
    MAX_GRAMS,
    MIN_GRAMS,
    FoodItem,
    FoodPhotoModel,
)
from shaperoute_ai.ollama import DEFAULT_URL
from shaperoute_ai.reading import ModelUnavailableError

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    UserBody,
    current_user,
)
from shaperoute_api.push import Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# The brakes, all here and nowhere else. The model reads on the four shared
# vCPUs that also draw the routes, for minutes, on a server with no swap
# (ADR-0397, note 11). The times and the memory are the ones measured on the
# real server on 2026-12-03 (step «M2s», docs/AI.md): 119 s a photo with two
# threads, 3.4 GiB held by the model while it is loaded. docs/API.md and
# docs/DEPLOY.md repeat the numbers: change them together.
# ---------------------------------------------------------------------------

# The photo as the app sends it: a JPEG reduced to this long side, at most
# this heavy before base64. A larger one costs the model more minutes.
MAX_PHOTO_BYTES = 1_000_000
MAX_PHOTO_BASE64 = 4 * -(-MAX_PHOTO_BYTES // 3)
MAX_SIDE_PX = 1024
# The user's choice, «10 al giorno, con l'account»: may move between 5 and 20
# without asking again (task file, part M, choice 5). A day is a UTC day.
PHOTOS_PER_ACCOUNT_PER_DAY = 10
# For the whole server, whoever asks: at two minutes a photo this is two
# hours a day with half the vCPUs busy.
PHOTOS_PER_DAY = 60
# One reading at a time; this many more may wait behind it, then the server
# says to try again later.
MAX_WAITING = 2
# What a client is told to wait when the line is full: about one reading.
BUSY_RETRY_S = 180
# What an account is told to wait while its own photo is still being read.
OWN_READING_RETRY_S = 30
# A reading that takes longer than this has failed: the slowest measured
# took 128 s, and the model may have to be read from disk first.
READING_TIMEOUT_S = 300.0
# A reading does not start while a route is being drawn: it waits for the
# routes, looking again every ROUTE_POLL_S, and after ROUTE_WAIT_S of routes
# without a pause it fails, without counting against the day.
ROUTE_WAIT_S = 300.0
ROUTE_POLL_S = 2.0
# The threads Ollama gives the model: two of the four vCPUs, so two stay
# for the routes. Measured: 119 s a photo instead of 63 s with four, and a
# route drawn meanwhile takes 20 s instead of 19 s.
MODEL_THREADS = 2
# A reading does not start with less memory than this available: the model
# takes 3.4 GiB to load, and the server has no swap. While the model is
# still loaded from the reading before (KEEP_LOADED, less a margin) the
# memory is not looked at: what is missing is the model itself. Otherwise
# the reading waits, looking again every MEMORY_POLL_S, and after
# MEMORY_WAIT_S it fails, without counting against the day.
MIN_AVAILABLE_BYTES = 3_800_000_000
MEMORY_WAIT_S = 60.0
MEMORY_POLL_S = 5.0
STILL_LOADED_S = KEEP_LOADED - 5.0
# A finished reading is kept this long for the app to collect, and this long
# after the app has collected it (an answer lost on the way is asked again).
# Half an hour: the app asks only while it is open, and who put the phone
# away for the minutes of a reading comes back later than ten minutes.
KEEP_S = 1800.0
KEEP_AFTER_READ_S = 60.0

# ---------------------------------------------------------------------------

MODEL_VARIABLE = "SHAPEROUTE_FOOD_PHOTO_MODEL"
URL_VARIABLE = "SHAPEROUTE_FOOD_PHOTO_URL"

OFF = "This API was started without the model that reads food photos."
BUSY = "Other photos are being read: try again in a few minutes."
SERVER_DAY_FULL = "No more photos can be read today: try again tomorrow."
ACCOUNT_DAY_FULL = (
    f"You have used today's {PHOTOS_PER_ACCOUNT_PER_DAY} photos: try again tomorrow."
)
OWN_READING = "Your last photo is still being read: wait for it first."
UNKNOWN_READING = (
    f"Unknown reading: not yours, collected, finished more than {KEEP_S / 60:.0f} "
    "minutes ago, or the API was restarted."
)
NOT_BASE64 = "image: not valid base64"
TOO_HEAVY = f"image: at most {MAX_PHOTO_BYTES // 1_000_000} MB"
NOT_A_PHOTO = "image: cannot read the photo"
NOT_JPEG = "image: only JPEG photos are read"
TOO_LARGE = f"image: at most {MAX_SIDE_PX} px on the long side"

Status = Literal["queued", "reading", "done", "failed"]

# Reads a JPEG: the foods, or ModelUnavailableError (FoodPhotoModel.read).
Reader = Callable[[bytes], list[FoodItem]]
# Told of a list with foods in it: the account, the reading's id.
Ready = Callable[[int, str], None]

P = ParamSpec("P")
T = TypeVar("T")


class RoutesInFlight:
    """How many routes the engine is drawing now, counted around the planner
    of the API (create_app): a reading waits while there is one. The themed
    routes have a planner of their own and are not counted."""

    def __init__(self) -> None:
        self._count = 0
        self._lock = threading.Lock()

    def counting(self, planner: Callable[P, T]) -> Callable[P, T]:
        def counted(*args: P.args, **kwargs: P.kwargs) -> T:
            with self._lock:
                self._count += 1
            try:
                return planner(*args, **kwargs)
            finally:
                with self._lock:
                    self._count -= 1

        return counted

    def busy(self) -> bool:
        with self._lock:
            return self._count > 0


class FoodPhotoRequestBody(BaseModel):
    """POST /me/food-photo-readings."""

    model_config = ConfigDict(extra="forbid")

    image: str = Field(
        max_length=MAX_PHOTO_BASE64,
        description=(
            f"A JPEG file in base64, at most {MAX_SIDE_PX} px on its long side "
            f"and {MAX_PHOTO_BYTES // 1_000_000} MB before encoding."
        ),
    )


class FoodPhotoItemBody(BaseModel):
    """One food the model proposes. No calories: the app works them out."""

    name: str = Field(description="A few plain English words, lowercase.")
    grams: int = Field(ge=MIN_GRAMS, le=MAX_GRAMS, description="An estimate.")


class FoodPhotoReadingBody(BaseModel):
    """packages/shared-types/fixtures/food-photo-reading.json."""

    id: str
    status: Status
    items: list[FoodPhotoItemBody] | None = Field(
        default=None,
        max_length=MAX_FOODS,
        description="Only when done; empty when the photo shows no food.",
    )


@dataclass
class _Reading:
    id: str
    user_id: int
    day: date
    # Until the model has answered, then None: nothing keeps the photo.
    jpeg: bytes | None
    queued_at: float
    status: Status = "queued"
    items: list[FoodItem] | None = None
    finished_at: float | None = None
    collected_at: float | None = None

    def body(self) -> FoodPhotoReadingBody:
        items = None
        if self.status == "done":
            items = [
                FoodPhotoItemBody(name=item.name, grams=item.grams)
                for item in self.items or []
            ]
        return FoodPhotoReadingBody(id=self.id, status=self.status, items=items)


def now_utc() -> datetime:
    return datetime.now(UTC)


MEMINFO = "/proc/meminfo"


def available_bytes(path: str = MEMINFO) -> int | None:
    """The memory the kernel says can be taken without swapping, MemAvailable
    of /proc/meminfo; inside a container it is the whole server's. None where
    there is no such file or line (a Mac): then there is no brake."""
    try:
        with open(path, encoding="ascii", errors="replace") as meminfo:
            for line in meminfo:
                if line.startswith("MemAvailable:"):
                    return int(line.split()[1]) * 1024
    except (OSError, ValueError, IndexError):
        return None
    return None


def photo_of(image: str) -> bytes:
    """The JPEG sent in base64, as it arrived; AccountError 422, which says
    why, when it is not a JPEG within the limits. Only its header is read:
    the pixels are the model's to look at."""
    try:
        data = binascii.a2b_base64(image.encode("ascii"), strict_mode=True)
    except (binascii.Error, UnicodeEncodeError):
        raise AccountError(422, "invalid_request", NOT_BASE64) from None
    if len(data) > MAX_PHOTO_BYTES:
        raise AccountError(422, "invalid_request", TOO_HEAVY)
    try:
        with Image.open(io.BytesIO(data)) as picture:
            kind, sides = picture.format, picture.size
    except (OSError, ValueError, Image.DecompressionBombError):
        raise AccountError(422, "invalid_request", NOT_A_PHOTO) from None
    if kind != "JPEG":
        raise AccountError(422, "invalid_request", NOT_JPEG)
    if max(sides) > MAX_SIDE_PX:
        raise AccountError(422, "invalid_request", TOO_LARGE)
    return data


class FoodPhotoReadings:
    """The readings asked for, in memory: one is read at a time, in a
    thread of its own that starts with the first photo.

    `worker=False` leaves the reading to whoever calls `run_next`: the
    tests, which also give the clocks and the pause."""

    def __init__(
        self,
        read: Reader,
        routes_busy: Callable[[], bool] = lambda: False,
        available: Callable[[], int | None] = lambda: None,
        clock: Callable[[], float] = time.monotonic,
        now: Callable[[], datetime] = now_utc,
        sleep: Callable[[float], None] = time.sleep,
        worker: bool = True,
        ready: Ready | None = None,
    ) -> None:
        self._read = read
        # Who is told of a list with foods in it: install_food_photos sets
        # the push, unless one was given.
        self.ready = ready
        self._routes_busy = routes_busy
        self._available = available
        # When the model last answered or failed: until KEEP_LOADED later
        # Ollama still holds it.
        self._last_asked: float | None = None
        self._clock = clock
        self._now = now
        self._sleep = sleep
        self._worker = worker
        self._thread: threading.Thread | None = None
        # In the order they were asked: the oldest queued one is read next.
        self._readings: dict[str, _Reading] = {}
        # The photos accepted today, for each account and in all; a restart
        # forgets them: a brake for the routes, not bookkeeping.
        self._day: date | None = None
        self._per_account: dict[int, int] = {}
        self._in_all = 0
        self._lock = threading.Lock()
        self._wake = threading.Condition(self._lock)

    def submit(self, user_id: int, jpeg: bytes) -> FoodPhotoReadingBody:
        """The photo takes its place in the line; AccountError when a brake
        says no, and then it does not count against the day."""
        now = self._now()
        tomorrow_s = _seconds_to_tomorrow(now)
        with self._lock:
            self._forget_old()
            self._turn_day(now.date())
            unfinished = [
                reading
                for reading in self._readings.values()
                if reading.finished_at is None
            ]
            if any(reading.user_id == user_id for reading in unfinished):
                raise AccountError(
                    429, "too_many_requests", OWN_READING, OWN_READING_RETRY_S
                )
            if self._per_account.get(user_id, 0) >= PHOTOS_PER_ACCOUNT_PER_DAY:
                raise AccountError(
                    429, "too_many_requests", ACCOUNT_DAY_FULL, tomorrow_s
                )
            if self._in_all >= PHOTOS_PER_DAY:
                raise AccountError(503, "ai_unavailable", SERVER_DAY_FULL, tomorrow_s)
            if len(unfinished) >= 1 + MAX_WAITING:
                raise AccountError(503, "ai_unavailable", BUSY, BUSY_RETRY_S)
            reading = _Reading(
                id=uuid.uuid4().hex[:12],
                user_id=user_id,
                day=now.date(),
                jpeg=jpeg,
                queued_at=self._clock(),
            )
            self._readings[reading.id] = reading
            self._per_account[user_id] = self._per_account.get(user_id, 0) + 1
            self._in_all += 1
            body = reading.body()
            waiting = len(unfinished)
            if self._worker and self._thread is None:
                self._thread = threading.Thread(
                    target=self._work, name="food-photo", daemon=True
                )
                self._thread.start()
            self._wake.notify()
        log.info("food photo %s: queued behind %d", body.id, waiting)
        return body

    def get(self, user_id: int, reading_id: str) -> FoodPhotoReadingBody | None:
        """The reading as it is now; None when unknown, forgotten, or of
        another account."""
        with self._lock:
            self._forget_old()
            reading = self._readings.get(reading_id)
            if reading is None or reading.user_id != user_id:
                return None
            if reading.finished_at is not None and reading.collected_at is None:
                reading.collected_at = self._clock()
            return reading.body()

    def run_next(self) -> bool:
        """Reads the oldest photo in the line, in the caller's thread; False
        when none waits. Whatever happens the reading ends done or failed,
        and its photo is dropped."""
        with self._lock:
            reading = next(
                (r for r in self._readings.values() if r.status == "queued"), None
            )
        if reading is None:
            return False
        # The routes first: the model would take their vCPUs for minutes.
        # Then the memory: the model must fit without pushing anything out.
        for_routes = for_memory = 0.0
        while True:
            if self._routes_busy():
                if for_routes >= ROUTE_WAIT_S:
                    self._end(reading, None, "failed, routes drawn all the while")
                    self._give_back(reading)
                    return True
                self._sleep(ROUTE_POLL_S)
                for_routes += ROUTE_POLL_S
            elif self._memory_short():
                if for_memory >= MEMORY_WAIT_S:
                    self._end(reading, None, "failed, not enough memory free")
                    self._give_back(reading)
                    return True
                self._sleep(MEMORY_POLL_S)
                for_memory += MEMORY_POLL_S
            else:
                break
        with self._lock:
            reading.status = "reading"
            jpeg = reading.jpeg
        began = self._clock()
        try:
            items = self._read(jpeg or b"")
        except ModelUnavailableError as exc:
            # Its words say what failed, never what the model saw.
            self._end(reading, None, f"failed ({exc})", began)
        except Exception as exc:
            # The name only: an unknown error may carry the answer.
            self._end(reading, None, f"failed ({type(exc).__name__})", began)
        else:
            self._end(reading, items, "done", began)
            if items:
                self._tell(reading)
        self._last_asked = self._clock()
        return True

    def _tell(self, reading: _Reading) -> None:
        """The account hears its list is ready. Whatever goes wrong here
        is logged by its type alone, and the reading stays done."""
        if self.ready is None:
            return
        try:
            self.ready(reading.user_id, reading.id)
        except Exception as exc:
            log.warning(
                "food photo %s: its account was not told (%s)",
                reading.id,
                type(exc).__name__,
            )

    def _memory_short(self) -> bool:
        """Whether loading the model now could leave the server without
        memory. Not while Ollama still holds it from the reading before:
        then the memory missing is the model's own."""
        asked = self._last_asked
        if asked is not None and self._clock() - asked < STILL_LOADED_S:
            return False
        available = self._available()
        return available is not None and available < MIN_AVAILABLE_BYTES

    def _end(
        self,
        reading: _Reading,
        items: list[FoodItem] | None,
        how: str,
        began: float | None = None,
    ) -> None:
        """The reading has its answer and no photo any more. `began`: when
        the model was asked, None when it never was."""
        with self._lock:
            now = self._clock()
            reading.jpeg = None
            reading.items = items
            reading.status = "failed" if items is None else "done"
            reading.finished_at = now
        asked = now if began is None else began
        log.info(
            "food photo %s: %s, %d foods, read in %.0f s after %.0f s in line",
            reading.id,
            how,
            len(items or []),
            now - asked,
            asked - reading.queued_at,
        )

    def _give_back(self, reading: _Reading) -> None:
        """A reading the model was never asked does not count against the
        day it was sent."""
        with self._lock:
            if reading.day != self._day:
                return
            left = self._per_account.get(reading.user_id, 0) - 1
            if left > 0:
                self._per_account[reading.user_id] = left
            else:
                self._per_account.pop(reading.user_id, None)
            self._in_all = max(0, self._in_all - 1)

    def _work(self) -> None:
        while True:
            with self._wake:
                while not any(r.status == "queued" for r in self._readings.values()):
                    self._wake.wait()
            self.run_next()

    def _turn_day(self, today: date) -> None:
        if today != self._day:
            self._day, self._per_account, self._in_all = today, {}, 0

    def _forget_old(self) -> None:
        now = self._clock()
        for reading in list(self._readings.values()):
            if reading.finished_at is None:
                continue
            collected = reading.collected_at
            if now - reading.finished_at > KEEP_S or (
                collected is not None and now - collected > KEEP_AFTER_READ_S
            ):
                del self._readings[reading.id]


def _seconds_to_tomorrow(now: datetime) -> int:
    """To the next UTC midnight, when the day's counts start again."""
    tomorrow = datetime.combine(now.date() + timedelta(days=1), datetime.min.time())
    return max(1, math.ceil((tomorrow.replace(tzinfo=UTC) - now).total_seconds()))


def readings_from_env(
    routes_busy: Callable[[], bool], environ: Mapping[str, str] = os.environ
) -> FoodPhotoReadings | None:
    """The readings of the model MODEL_VARIABLE names, in the Ollama at
    URL_VARIABLE (this PC's without it); None, off, without a model."""
    model = environ.get(MODEL_VARIABLE, "").strip()
    if not model:
        return None
    url = environ.get(URL_VARIABLE, "").strip() or DEFAULT_URL
    reader = FoodPhotoModel(model, READING_TIMEOUT_S, MODEL_THREADS, url)
    log.info("Food photos read by %s in Ollama, %s", model, url)
    return FoodPhotoReadings(reader.read, routes_busy, available_bytes)


def readings_of(request: Request) -> FoodPhotoReadings:
    readings: FoodPhotoReadings | None = request.app.state.food_photos
    if readings is None:
        raise AccountError(503, "ai_unavailable", OFF)
    return readings


def food_photo_routes() -> APIRouter:
    router = APIRouter(tags=["nutrition"], responses=ACCOUNT_ERRORS)

    # A plain def: both wait a moment for the readings' lock, in a thread.
    @router.post("/me/food-photo-readings", status_code=202)
    def create_food_photo_reading(
        readings: Annotated[FoodPhotoReadings, Depends(readings_of)],
        user: Annotated[UserBody, Depends(current_user)],
        body: FoodPhotoRequestBody,
    ) -> FoodPhotoReadingBody:
        return readings.submit(user.id, photo_of(body.image))

    @router.get(
        "/me/food-photo-readings/{reading_id}",
        responses={404: {"model": ErrorBody}},
    )
    def get_food_photo_reading(
        reading_id: str,
        readings: Annotated[FoodPhotoReadings, Depends(readings_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> FoodPhotoReadingBody:
        reading = readings.get(user.id, reading_id)
        if reading is None:
            raise HTTPException(404, UNKNOWN_READING)
        return reading

    return router


def list_ready_push(app: FastAPI) -> Ready:
    """Tells an account its list is ready, as a push to its own phones
    (push.py's food_list_ready). The reading's id tells one photo's event
    from the next: each list is told once. Without install_push, nothing."""

    def tell(user_id: int, reading_id: str) -> None:
        pusher: Pusher | None = getattr(app.state, "pusher", None)
        if pusher is not None:
            pusher.notify(
                PushEvent("food_list_ready", user_id, user_id, key=reading_id)
            )

    return tell


def install_food_photos(
    app: FastAPI,
    routes_busy: Callable[[], bool] = lambda: False,
    readings: FoodPhotoReadings | None = None,
    environ: Mapping[str, str] = os.environ,
) -> None:
    """The readings of the food photos; after install_accounts, which sets
    the accounts and the errors, and after install_push, whose pusher tells
    a list is ready. From the environment unless given; without a model
    both addresses answer 503."""
    found = readings or readings_from_env(routes_busy, environ)
    app.state.food_photos = found
    if found is not None and found.ready is None:
        found.ready = list_ready_push(app)
    if app.state.food_photos is None:
        log.info("Food photos off (%s not set)", MODEL_VARIABLE)
    app.include_router(food_photo_routes())
