"""How often the API itself asks the public Overpass server for the map
around a match (TASK-552 part J1, ADR-0436; the review of #2319, S3).

The courts (courts.py) ask Overpass for a cell the first time someone plays
there, never once a person. Each account is held to a few looks a minute,
but many accounts on new cells could ask far more than the public server's
fair use; and once it answers 429 (too many) or 504 (busy), asking again
only makes it worse. So, for the whole process (one budget, shared by
every module of the API that adopts it):

- at most CALLS_PER_MINUTE new cells asked a minute;
- after a 429 or a 504, nothing asked for BACK_OFF_S.

For now only GET /courts (courts.py) uses it; the golf courses
(golf_courses.py) and the football pitches (pitches.py) adopt it before
golf is switched on (GOLF_ON, TASK-552 part J1, the Coordinatore's
condition).

A request that finds no budget is answered as when Overpass is down (503,
`map_data_unavailable`); its cell is not left alone for it, as no answer
was asked. The app asks for two taps on the corners instead. Nothing here
knows a point or a person: one counter, one time.
"""

from __future__ import annotations

import threading
import time
from collections.abc import Callable

from shaperoute_api.access import RateLimiter

CALLS_PER_MINUTE = 20
BACK_OFF_S = 300.0
# The HTTP answers of Overpass that mean «stop for a while».
BACK_OFF_STATUSES = frozenset({429, 504})
_KEY = "overpass"


class OverpassBudget:
    """The process's budget of requests to Overpass."""

    def __init__(
        self,
        calls_per_minute: int = CALLS_PER_MINUTE,
        back_off_s: float = BACK_OFF_S,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._calls = RateLimiter(calls_per_minute, clock=clock)
        self._back_off_s = back_off_s
        self._clock = clock
        self._until = 0.0
        self._lock = threading.Lock()

    def take(self) -> bool:
        """True, and one call is counted, when a request may go to
        Overpass now."""
        with self._lock:
            if self._clock() < self._until:
                return False
        return self._calls.wait_s(_KEY) == 0

    def answered(self, status: int) -> None:
        """Overpass answered with this HTTP status: after 429 or 504 no
        request goes for BACK_OFF_S."""
        if status in BACK_OFF_STATUSES:
            with self._lock:
                self._until = self._clock() + self._back_off_s


BUDGET = OverpassBudget()
