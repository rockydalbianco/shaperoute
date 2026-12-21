"""A small drawing run on the grass of a pitch (TASK-552 part I, ADR-0436).

No network: as on the snow (snowshoeing.py), the shape placed is the route,
so its similarity is 1. The pitch is the rectangle of its four corners (the
API's pitches.rectangle_of, or the two taps of the app); the drawing is
placed as large as fits, MARGIN_M inside the lines, turned with the pitch.

What may be drawn follows the user's choices (TASK-552, I-1 to I-3):

- a number from 1 to 99 (numbers.py), on any pitch;
- a word in block letters (words.py), up to SMALL_WORD_LETTERS letters on a
  small pitch and BIG_WORD_LETTERS on a big one;
- a shape of PITCH_SHAPES, only on a big pitch (short side from
  BIG_SHORT_SIDE_M).

A letter or a digit less than MIN_GLYPH_M high cannot be read from a GPS
track (the bench in out/TASK-552-I): PitchTooSmallError then, never a
drawing that cannot be read. Numbers and words are upright for whoever
stands at the long side nearest `near` (by default the southern one);
a shape may also lie along the long side when it fits larger so.

`python -m route_engine.pitch_shape --corners LAT,LON ×4 --number 23`
prints the route. Only this module and numbers.py draw on a pitch
(route_store.PITCH_ONLY): no route kept changes with them.
"""

from __future__ import annotations

import argparse
import json
import math
from collections.abc import Sequence
from dataclasses import dataclass

from route_engine.errors import ShapeNotDrawableError
from route_engine.geo import latlon_to_local, local_to_latlon, path_length_m
from route_engine.models import RouteResult
from route_engine.numbers import check_number, number_line
from route_engine.shapes import get_shape
from route_engine.words import compose

LatLon = tuple[float, float]
Point = tuple[float, float]

PITCH_SHAPES: tuple[str, ...] = ("heart", "star", "ball", "trophy", "medal")
MARGIN_M = 2.0
BIG_SHORT_SIDE_M = 40.0
MIN_GLYPH_M = 8.0
SMALL_WORD_LETTERS = 4
BIG_WORD_LETTERS = 8
SHAPE_POINTS = 200


class PitchShapeError(ValueError):
    """A request that asks for nothing, for more than one thing, or for a
    shape not drawn on a pitch."""


class PitchTooSmallError(ShapeNotDrawableError):
    """The pitch is too small for what was asked: a shape on a small pitch,
    a word too long for it, letters or digits under MIN_GLYPH_M."""


@dataclass(frozen=True)
class Pitch:
    """The rectangle of a pitch: its centre, its sides in metres (`long_m`
    from `short_m`), and the direction of its long side in degrees
    counterclockwise from east, from 0 to 180."""

    centre: LatLon
    long_m: float
    short_m: float
    angle_deg: float

    @property
    def big(self) -> bool:
        return self.short_m >= BIG_SHORT_SIDE_M


def pitch_of(corners: Sequence[LatLon]) -> Pitch:
    """The pitch whose four corners, in order around it, are `corners`:
    each side the mean of it and the side opposite. ValueError unless four
    corners with no side of zero length."""
    if len(corners) != 4:
        raise PitchShapeError(f"a pitch has four corners, not {len(corners)}")
    centre = (
        sum(lat for lat, _ in corners) / 4,
        sum(lon for _, lon in corners) / 4,
    )
    xy = [latlon_to_local(centre, corner) for corner in corners]
    sides = [math.dist(xy[k], xy[(k + 1) % 4]) for k in range(4)]
    if min(sides) <= 0.0:
        raise PitchShapeError("two corners of the pitch are the same point")
    first = (sides[0] + sides[2]) / 2
    second = (sides[1] + sides[3]) / 2
    if first >= second:
        long_m, short_m, a, b = first, second, xy[0], xy[1]
    else:
        long_m, short_m, a, b = second, first, xy[1], xy[2]
    angle = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 180.0
    return Pitch(centre, long_m, short_m, angle)


def _turn(points: Sequence[Point], quarter: bool) -> list[Point]:
    return [(-y, x) for x, y in points] if quarter else list(points)


def _bounds(points: Sequence[Point]) -> tuple[float, float, float, float]:
    xs = [x for x, _ in points]
    ys = [y for _, y in points]
    return min(xs), min(ys), max(xs), max(ys)


def _fit(points: Sequence[Point], pitch: Pitch) -> tuple[list[Point], float]:
    """`points` centred and scaled as large as fits in the pitch less
    MARGIN_M, x along its long side: the points and the scale."""
    x0, y0, x1, y1 = _bounds(points)
    room_long = pitch.long_m - 2 * MARGIN_M
    room_short = pitch.short_m - 2 * MARGIN_M
    if room_long <= 0 or room_short <= 0:
        raise PitchTooSmallError("the pitch is smaller than its margins")
    width, height = x1 - x0, y1 - y0
    scale = min(
        room_long / width if width > 0 else math.inf,
        room_short / height if height > 0 else math.inf,
    )
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return [((x - cx) * scale, (y - cy) * scale) for x, y in points], scale


def _flipped(pitch: Pitch, near: LatLon | None) -> bool:
    """Whether the drawing's up must point the other way from the pitch's
    own (the long side's direction turned a quarter counterclockwise), so
    that it is upright for whoever stands at the long side nearest `near`,
    or, without it, at the southern one."""
    a = math.radians(pitch.angle_deg)
    up = (-math.sin(a), math.cos(a))
    if near is None:
        return up[1] < 0
    x, y = latlon_to_local(pitch.centre, near)
    # Standing on the side `up` points to, one reads it upside down.
    return x * up[0] + y * up[1] > 0


def _ask(shape: str | None, number: int | None, word: str | None) -> str:
    asked = [
        what
        for what, value in (("shape", shape), ("number", number), ("word", word))
        if value is not None
    ]
    if len(asked) != 1:
        raise PitchShapeError("ask for one of a shape, a number or a word")
    return asked[0]


def plan_on_pitch(
    corners: Sequence[LatLon],
    *,
    shape: str | None = None,
    number: int | None = None,
    word: str | None = None,
    near: LatLon | None = None,
) -> RouteResult:
    """The closed route that draws `shape`, `number` or `word` (exactly one)
    on the pitch of `corners`, placed as large as fits MARGIN_M inside the
    lines and turned with the pitch. PitchShapeError for a request that
    cannot be drawn on any pitch, PitchTooSmallError for one this pitch is
    too small for, InvalidNumberError and InvalidWordError for a number or
    a word that does not exist."""
    what = _ask(shape, number, word)
    pitch = pitch_of(corners)
    text: str | None = None
    if what == "shape":
        assert shape is not None
        if shape not in PITCH_SHAPES:
            raise PitchShapeError(f"no {shape!r} on a pitch: {', '.join(PITCH_SHAPES)}")
        if not pitch.big:
            raise PitchTooSmallError(
                f"a {shape} needs a pitch at least {BIG_SHORT_SIDE_M:.0f} m wide"
            )
        unit = list(get_shape(shape)(SHAPE_POINTS))
        choices = [
            _fit(_turn(unit, quarter), pitch) + (quarter,) for quarter in (False, True)
        ]
        placed, _, quarter = max(choices, key=lambda choice: choice[1])
    else:
        if what == "number":
            assert number is not None
            unit = number_line(check_number(number))
            text = str(number)
        else:
            assert word is not None
            text = word.strip().upper()
            most = BIG_WORD_LETTERS if pitch.big else SMALL_WORD_LETTERS
            if len(text) > most:
                raise PitchTooSmallError(
                    f"{len(text)} letters do not fit on this pitch: {most} at most"
                )
            unit = list(compose(text, style="block").units)
        placed, scale = _fit(unit, pitch)
        quarter = False
        if scale < MIN_GLYPH_M:
            raise PitchTooSmallError(
                f"on this pitch the {what} would be {scale:.1f} m high, "
                f"{MIN_GLYPH_M:.0f} m at least to be read"
            )
    flip = _flipped(pitch, near)
    turn = pitch.angle_deg + (90.0 if quarter else 0.0) + (180.0 if flip else 0.0)
    a = math.radians(pitch.angle_deg + (180.0 if flip else 0.0))
    cos_a, sin_a = math.cos(a), math.sin(a)
    points = [
        local_to_latlon(pitch.centre, u * cos_a - v * sin_a, u * sin_a + v * cos_a)
        for u, v in placed
    ]
    points[-1] = points[0]
    return RouteResult(
        points=points,
        distance_m=path_length_m(points),
        similarity=1.0,
        shape=shape,
        word=text,
        centre=pitch.centre,
        rotation_deg=_half_turn(turn),
    )


def _half_turn(degrees: float) -> float:
    """`degrees` counterclockwise, as an angle in (-180, 180]."""
    turn = round(degrees, 6) % 360.0
    return turn - 360.0 if turn > 180.0 else turn


def _latlon(text: str) -> LatLon:
    lat, lon = (float(part) for part in text.split(","))
    return lat, lon


def main(argv: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Draw on a pitch (TASK-552 part I)")
    parser.add_argument(
        "--corners", nargs=4, type=_latlon, required=True, metavar="LAT,LON"
    )
    parser.add_argument("--shape", choices=PITCH_SHAPES)
    parser.add_argument("--number", type=int)
    parser.add_argument("--word")
    parser.add_argument("--near", type=_latlon, metavar="LAT,LON")
    args = parser.parse_args(argv)
    result = plan_on_pitch(
        args.corners,
        shape=args.shape,
        number=args.number,
        word=args.word,
        near=args.near,
    )
    print(
        json.dumps(
            {
                "distance_m": round(result.distance_m, 1),
                "rotation_deg": round(result.rotation_deg or 0.0, 1),
                "points": [
                    [round(lat, 7), round(lon, 7)] for lat, lon in result.points
                ],
            }
        )
    )


if __name__ == "__main__":
    main()
