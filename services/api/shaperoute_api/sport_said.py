"""Whether somebody has said the sport of an activity yet (TASK-707).

In the database an activity is `running` when its phone said so, and also when
it said nothing yet: an app older than TASK-707 saves everything as a run and
says the sport later, with the drawing. Who must not mistake one for the other
asks `SportSaid`: run_weather.py, since for a day on the snow MET Norway never
gets the user's position. Any other sport in the database was said by somebody.
What cannot be told yet is looked at once more, later (`LookAgain`).

Both live in the memory of the API, which is one process (docs/DEPLOY.md). After
a restart a run saved before is one whose sport is not known, and nothing is
asked for it.
"""

from __future__ import annotations

import threading
import time
from collections import OrderedDict
from collections.abc import Callable

from fastapi import FastAPI, Request

Activity = tuple[int, str]
"""Whose it is, and its key."""

# The figures of an activity come right after it.
KEPT_S = 3600.0
MAX_KEPT = 10_000
# The drawing leaves the phone right after the figures, or after the photos of
# the ones before it when many waited for a network.
DRAWING_WITHIN_S = 300.0


class SportSaid:
    """The activities whose phone said, as it saved them, the sport they have in
    the database; for KEPT_S."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._said: OrderedDict[Activity, float] = OrderedDict()
        self._lock = threading.Lock()

    def say(self, activity: Activity) -> None:
        with self._lock:
            self._said.pop(activity, None)
            self._said[activity] = self._clock()
            while self._said:
                oldest, at = next(iter(self._said.items()))
                if self._clock() - at < KEPT_S and len(self._said) <= MAX_KEPT:
                    break
                del self._said[oldest]

    def said(self, activity: Activity) -> bool:
        with self._lock:
            at = self._said.get(activity)
        return at is not None and self._clock() - at < KEPT_S

    def forget(self, activity: Activity) -> None:
        with self._lock:
            self._said.pop(activity, None)


class LookAgain:
    """Each activity looked at once more, DRAWING_WITHIN_S after it is added: one
    thread for all of them, one look for each."""

    def __init__(self, wait_s: float = DRAWING_WITHIN_S) -> None:
        self._wait_s = wait_s
        self._looks: OrderedDict[Activity, tuple[float, Callable[[], None]]]
        self._looks = OrderedDict()
        self._lock = threading.Lock()
        self._timer: threading.Timer | None = None

    def add(self, activity: Activity, look: Callable[[], None]) -> None:
        with self._lock:
            if activity not in self._looks:
                self._looks[activity] = (time.monotonic() + self._wait_s, look)
                self._wait()

    def _wait(self) -> None:
        """A timer for the first of them, unless there is one."""
        if self._timer is not None or not self._looks:
            return
        due, _ = next(iter(self._looks.values()))
        timer = threading.Timer(max(0.0, due - time.monotonic()), self._look)
        timer.daemon = True
        try:
            timer.start()
        except RuntimeError:  # no thread to be had: nobody will look
            self._looks.clear()
        else:
            self._timer = timer

    def _look(self) -> None:
        with self._lock:
            self._timer = None
            now = time.monotonic()
            late = [one for one, (due, _) in self._looks.items() if due <= now]
            looks = [self._looks.pop(one)[1] for one in late]
            self._wait()
        for look in looks:
            look()


def install_sport_said(app: FastAPI) -> None:
    app.state.sport_said = SportSaid()
    app.state.look_again = LookAgain()


def sport_said_of(request: Request) -> SportSaid:
    kept: SportSaid = request.app.state.sport_said
    return kept


def look_again_of(request: Request) -> LookAgain:
    looks: LookAgain = request.app.state.look_again
    return looks
