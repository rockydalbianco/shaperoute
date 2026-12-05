"""How large a picture the API opens, and how many it reduces at once
(TASK-565 part C, ADR-0443).

A JPEG is decoded near the size wanted (`Image.draft`), so a photo of 48
megapixels costs little. A PNG has no such shortcut: Pillow unfolds it
whole, four bytes a pixel, and each step of the reduction (turning it,
flattening its transparency, cropping) makes another copy. A PNG of 50
megapixels held about 600 MB, on a server with less than that free. So a PNG
is refused past MAX_PNG_PIXELS, and at most REDUCING_AT_ONCE pictures are
reduced together: the API runs in one process, so the limit holds for the
whole server.
"""

from __future__ import annotations

import math
import threading
from collections.abc import Iterator
from contextlib import contextmanager

from PIL import Image
from route_engine.models import InvalidRequestError

from shaperoute_api.accounts import AccountError

# Decided by the agent (ADR-0443): 48 MB unfolded, four times the largest
# screenshot of a phone; the picker sends photos as JPEG.
MAX_PNG_PIXELS = 12_000_000
# Two pictures reduced together peak at about 200 MB, a PNG at its limit.
REDUCING_AT_ONCE = 2
# A picture waits this long for its turn, then is refused with 429.
WAIT_S = 15.0

BUSY = "Too many pictures at once: wait a moment and try again."

_reducing = threading.BoundedSemaphore(REDUCING_AT_ONCE)


def check_pixels(picture: Image.Image, max_pixels: int) -> None:
    """InvalidRequestError when `picture`, read only up to its header, has
    more pixels than `max_pixels`, or than MAX_PNG_PIXELS for a PNG."""
    most = min(max_pixels, MAX_PNG_PIXELS) if picture.format == "PNG" else max_pixels
    pixels = picture.width * picture.height
    if pixels > most:
        raise InvalidRequestError(
            f"image: at most {most // 1_000_000} megapixels, got "
            f"{pixels / 1_000_000:.0f}"
        )


@contextmanager
def reducing(
    wait_s: float | None = None, gate: threading.Semaphore | None = None
) -> Iterator[None]:
    """One of the REDUCING_AT_ONCE turns, for as long as the block runs;
    AccountError 429 too_many_requests when none is free within `wait_s`
    (WAIT_S when None)."""
    wait = WAIT_S if wait_s is None else wait_s
    turn = _reducing if gate is None else gate
    if not turn.acquire(timeout=wait):
        raise AccountError(429, "too_many_requests", BUSY, max(1, math.ceil(wait)))
    try:
        yield
    finally:
        turn.release()
