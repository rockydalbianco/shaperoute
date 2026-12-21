"""A shirt number, 1 to 99, as one closed line (TASK-552 part I, ADR-0436).

The digits are in numbers.json, as words.py reads its letters: seven
segments, each digit one stroke from its base, approved by the user by eye.
`number_line` writes the digits side by side, joined along the base, and
then walks the same line back to where it began: a run that draws a number
on a pitch starts and ends at the same spot. Only pitch_shape.py reads this
module (route_store.PITCH_ONLY).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

Point = tuple[float, float]

DIGITS = Path(__file__).with_name("numbers.json")
LOWEST = 1
HIGHEST = 99


class InvalidNumberError(ValueError):
    """A number that is not a whole number from LOWEST to HIGHEST."""


@dataclass(frozen=True)
class Digits:
    """The digits of numbers.json, in digit heights: `width` of a digit,
    `gap` between two, each digit's stroke from (x, 0) on its base."""

    width: float
    gap: float
    strokes: dict[str, tuple[Point, ...]]


def read_digits(path: Path = DIGITS) -> Digits:
    """The digits of `path`; ValueError unless all ten are there, each a
    stroke that starts and ends on the base within the digit's width."""
    data = json.loads(path.read_text("utf-8"))
    width = float(data["width"])
    gap = float(data["gap"])
    strokes: dict[str, tuple[Point, ...]] = {}
    for char, raw in data["digits"].items():
        stroke = tuple((float(x), float(y)) for x, y in raw)
        if len(stroke) < 2:
            raise ValueError(f"digit {char}: a stroke needs two points")
        for x, y in stroke:
            if not (0.0 <= x <= width and 0.0 <= y <= 1.0):
                raise ValueError(f"digit {char}: ({x}, {y}) is outside the digit")
        if stroke[0][1] != 0.0 or stroke[-1][1] != 0.0:
            raise ValueError(f"digit {char}: the stroke must start and end on the base")
        strokes[char] = stroke
    if sorted(strokes) != [str(d) for d in range(10)]:
        raise ValueError(f"the digits are {sorted(strokes)}, not 0 to 9")
    return Digits(width, gap, strokes)


def check_number(number: int) -> int:
    """`number` if it is a whole number from LOWEST to HIGHEST, else
    InvalidNumberError."""
    if isinstance(number, bool) or not isinstance(number, int):
        raise InvalidNumberError(f"{number!r} is not a whole number")
    if not LOWEST <= number <= HIGHEST:
        raise InvalidNumberError(f"a number from {LOWEST} to {HIGHEST}, not {number}")
    return number


def number_line(number: int, digits: Digits | None = None) -> list[Point]:
    """The closed line that writes `number` (LOWEST to HIGHEST), in digit
    heights from (0, 0): the digits joined along the base, then the whole
    line walked back to its first point."""
    check_number(number)
    digits = read_digits() if digits is None else digits
    line: list[Point] = []
    x0 = 0.0
    for char in str(number):
        line += [(x + x0, y) for x, y in digits.strokes[char]]
        x0 += digits.width + digits.gap
    return line + line[-2::-1]
