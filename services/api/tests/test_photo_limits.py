"""How large a picture the API opens, and how many at once (TASK-565 part
C, ADR-0443): a PNG stops at 12 megapixels, a JPEG at 50, and at most two
pictures are reduced together: the profile and group pictures (C1), the
photos of posts, messages and gear (C2)."""

from __future__ import annotations

import io
import threading
from collections.abc import Callable

import pytest
from PIL import Image
from route_engine.models import InvalidRequestError

from shaperoute_api import photo_limits
from shaperoute_api.accounts import AccountError
from shaperoute_api.drawing_photos import fitted_jpeg
from shaperoute_api.gear import gear_jpeg
from shaperoute_api.photo_limits import (
    BUSY,
    MAX_PNG_PIXELS,
    REDUCING_AT_ONCE,
    check_pixels,
    reducing,
)
from shaperoute_api.profile_photos import MAX_PIXELS, PHOTO_SIDE, square_jpeg


def file_of(picture: Image.Image, kind: str) -> bytes:
    out = io.BytesIO()
    picture.save(out, kind)
    return out.getvalue()


def header_of(size: tuple[int, int], kind: str) -> Image.Image:
    """The picture as the API first sees it: opened, its pixels not read. A
    one-bit (or grey) picture keeps the test's own memory small."""
    mode = "1" if kind == "PNG" else "L"
    return Image.open(io.BytesIO(file_of(Image.new(mode, size), kind)))


def test_the_limits_are_those_decided() -> None:
    assert MAX_PNG_PIXELS == 12_000_000
    assert MAX_PIXELS == 50_000_000
    assert REDUCING_AT_ONCE == 2


def test_a_png_stops_at_twelve_megapixels() -> None:
    check_pixels(header_of((4000, 3000), "PNG"), MAX_PIXELS)
    with pytest.raises(InvalidRequestError, match="^image: at most 12 megapixels"):
        check_pixels(header_of((4000, 3001), "PNG"), MAX_PIXELS)


def test_a_jpeg_keeps_its_own_limit() -> None:
    # Larger than a PNG may be: a JPEG is decoded near the size wanted.
    check_pixels(header_of((4000, 3500), "JPEG"), MAX_PIXELS)
    with pytest.raises(InvalidRequestError, match="^image: at most 10 megapixels"):
        check_pixels(header_of((4000, 3500), "JPEG"), 10_000_000)


def test_the_lower_of_the_two_limits_holds_for_a_png() -> None:
    with pytest.raises(InvalidRequestError, match="^image: at most 1 megapixels"):
        check_pixels(header_of((2000, 1000), "PNG"), 1_000_000)


def test_a_profile_picture_too_large_as_png_is_refused_but_not_as_jpeg(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(photo_limits, "MAX_PNG_PIXELS", 1_000_000)
    picture = Image.new("RGB", (2000, 1000), (200, 30, 30))
    with pytest.raises(InvalidRequestError, match="^image: at most 1 megapixels"):
        square_jpeg(file_of(picture, "PNG"))
    reduced = Image.open(io.BytesIO(square_jpeg(file_of(picture, "JPEG"))))
    assert reduced.size == (PHOTO_SIDE, PHOTO_SIDE)


def test_a_picture_waits_for_a_turn_then_is_refused() -> None:
    gate = threading.BoundedSemaphore(1)
    with reducing(gate=gate):
        with pytest.raises(AccountError) as refused:
            with reducing(wait_s=0.01, gate=gate):
                pass
    assert (refused.value.status, refused.value.code) == (429, "too_many_requests")
    assert refused.value.message == BUSY
    assert refused.value.retry_after_s == 1
    # The turn is given back, also when the block fails.
    with pytest.raises(RuntimeError):
        with reducing(gate=gate):
            raise RuntimeError("the reduction failed")
    with reducing(wait_s=0.01, gate=gate):
        pass


def test_a_profile_picture_with_no_turn_free_is_refused_with_429(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(photo_limits, "_reducing", threading.BoundedSemaphore(1))
    monkeypatch.setattr(photo_limits, "WAIT_S", 0.01)
    small = file_of(Image.new("RGB", (8, 8), (30, 30, 200)), "PNG")
    photo_limits._reducing.acquire()
    try:
        with pytest.raises(AccountError) as refused:
            square_jpeg(small)
        assert refused.value.status == 429
    finally:
        photo_limits._reducing.release()
    assert len(square_jpeg(small)) > 0


def test_at_most_two_pictures_are_reduced_together() -> None:
    gate = threading.BoundedSemaphore(REDUCING_AT_ONCE)
    inside = 0
    most = 0
    lock = threading.Lock()
    release = threading.Event()

    def reduce() -> None:
        nonlocal inside, most
        try:
            with reducing(wait_s=5.0, gate=gate):
                with lock:
                    inside += 1
                    most = max(most, inside)
                release.wait(5.0)
                with lock:
                    inside -= 1
        except AccountError:
            pass

    threads = [threading.Thread(target=reduce) for _ in range(4)]
    for thread in threads:
        thread.start()
    # The first two are in; the others wait for them.
    for _ in range(500):
        with lock:
            if inside == REDUCING_AT_ONCE:
                break
        threading.Event().wait(0.01)
    with lock:
        assert inside == REDUCING_AT_ONCE
    release.set()
    for thread in threads:
        thread.join(10.0)
    assert most == REDUCING_AT_ONCE


# --- The photos of the posts, messages and gear (part C2) ---


@pytest.mark.parametrize("reduce", [fitted_jpeg, gear_jpeg])
def test_a_post_or_gear_photo_too_large_as_png_is_refused_but_not_as_jpeg(
    monkeypatch: pytest.MonkeyPatch, reduce: Callable[[bytes], object]
) -> None:
    monkeypatch.setattr(photo_limits, "MAX_PNG_PIXELS", 1_000_000)
    picture = Image.new("RGB", (2000, 1000), (200, 30, 30))
    with pytest.raises(InvalidRequestError, match="^image: at most 1 megapixels"):
        reduce(file_of(picture, "PNG"))
    assert reduce(file_of(picture, "JPEG"))


@pytest.mark.parametrize("reduce", [fitted_jpeg, gear_jpeg])
def test_a_post_or_gear_photo_with_no_turn_free_is_refused_with_429(
    monkeypatch: pytest.MonkeyPatch, reduce: Callable[[bytes], object]
) -> None:
    monkeypatch.setattr(photo_limits, "_reducing", threading.BoundedSemaphore(1))
    monkeypatch.setattr(photo_limits, "WAIT_S", 0.01)
    small = file_of(Image.new("RGB", (8, 8), (30, 30, 200)), "PNG")
    photo_limits._reducing.acquire()
    try:
        with pytest.raises(AccountError) as refused:
            reduce(small)
        assert (refused.value.status, refused.value.code) == (429, "too_many_requests")
    finally:
        photo_limits._reducing.release()
    assert reduce(small)
