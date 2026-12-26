"""The requests of the runs just saved without a sport, held until it comes
(TASK-707, ADR-0511).

The track of a run is cleaned up to the most its sport goes (track_speeds.py),
and only the cleaned one is written. But an app older than TASK-707 says the
sport after the run, with its drawing, and sends no drawing at all for a run
with nothing chosen (ADR-0159): without a sport it is a run on foot until
told. When that left fast stretches out, the request waits here for the
drawing, a few seconds later, and run_recount.py counts it again.

They are positions, so they are held as little as possible: in the memory of
the API, never on disk nor in a log; taken out by the first drawing that says a
sport, whatever it is, and with the run or its account; none for longer than
MAX_AGE_S, nor more than MAX_BYTES in all, the oldest out first. The API is one
process (docs/DEPLOY.md): with more, or after a restart, a request is not
found, and the run stays as it was saved.
"""

from __future__ import annotations

import threading
import time
import zlib
from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass

# The drawing leaves the phone right after the run: an hour is for a network
# that goes away in between.
MAX_AGE_S = 3600.0
# Fifty minutes on skis are 52 KB packed, the longest request (20,000
# positions) 490.
MAX_BYTES = 16 * 1024 * 1024


@dataclass(frozen=True)
class Held:
    run_id: int
    """The row the request became: the same key saved anew is another."""
    packed: bytes
    since: float

    @property
    def body_json(self) -> str:
        return zlib.decompress(self.packed).decode()


class RecentRuns:
    def __init__(
        self,
        clock: Callable[[], float] = time.monotonic,
        max_bytes: int = MAX_BYTES,
        max_age_s: float = MAX_AGE_S,
    ) -> None:
        self._clock = clock
        self._max_bytes = max_bytes
        self._max_age_s = max_age_s
        self._held: OrderedDict[tuple[int, str], Held] = OrderedDict()
        self._bytes = 0
        self._gone: set[int] = set()
        self._lock = threading.Lock()
        self._sweeper: threading.Timer | None = None

    def __len__(self) -> int:
        with self._lock:
            return len(self._held)

    def hold(self, user_id: int, key: str, run_id: int, body_json: str) -> None:
        """Called while the run is being written: never raises."""
        packed = zlib.compress(body_json.encode(), 1)
        with self._lock:
            self._out((user_id, key))
            if user_id in self._gone:
                return
            self._held[user_id, key] = Held(run_id, packed, self._clock())
            self._bytes += len(packed)
            self._tidy()

    def take(self, user_id: int, key: str) -> Held | None:
        """What is held of the run, once: it is not here any more."""
        with self._lock:
            self._tidy()
            return self._out((user_id, key))

    def forget_account(self, user_id: int) -> None:
        """Called before the account is deleted: a run of its own being saved
        meanwhile is not held either."""
        with self._lock:
            self._gone.add(user_id)
            for run in [run for run in self._held if run[0] == user_id]:
                self._out(run)

    def sweep(self) -> None:
        """The old ones out, with nobody asking for them."""
        with self._lock:
            self._sweeper = None
            self._tidy()

    def _out(self, run: tuple[int, str]) -> Held | None:
        held = self._held.pop(run, None)
        if held is not None:
            self._bytes -= len(held.packed)
        return held

    def _tidy(self) -> None:
        """The oldest out while they are too many or too old, and a sweep for
        when the oldest left is too old."""
        while self._held:
            oldest, held = next(iter(self._held.items()))
            left_s = held.since + self._max_age_s - self._clock()
            if left_s > 0 and self._bytes <= self._max_bytes:
                break
            self._out(oldest)
        if self._held and self._sweeper is None:
            sweeper = threading.Timer(left_s, self.sweep)
            sweeper.daemon = True
            try:
                sweeper.start()
            except RuntimeError:
                # No thread to be had: nothing would put them out in time.
                self._held.clear()
                self._bytes = 0
            else:
                self._sweeper = sweeper
