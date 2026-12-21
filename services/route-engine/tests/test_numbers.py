"""The digits drawn on a pitch (TASK-552 part I): numbers.json as the user
approved it, and a number as one closed line."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from route_engine.numbers import (
    DIGITS,
    InvalidNumberError,
    check_number,
    number_line,
    read_digits,
)


def test_the_ten_digits_are_read() -> None:
    digits = read_digits()
    assert sorted(digits.strokes) == [str(d) for d in range(10)]
    assert digits.width == 0.6
    assert digits.gap == 0.35


def test_the_digits_are_those_approved() -> None:
    # The sheet the user approved on 2026-12-17 (out/TASK-552-I): a change
    # to a digit asks for the user's eye again.
    digits = read_digits()
    assert digits.strokes["7"] == (
        (0.6, 0.0),
        (0.6, 1.0),
        (0.0, 1.0),
        (0.6, 1.0),
        (0.6, 0.0),
    )
    assert digits.strokes["1"] == (
        (0.6, 0.0),
        (0.6, 1.0),
        (0.38, 0.8),
        (0.6, 1.0),
        (0.6, 0.0),
    )
    assert len(digits.strokes["8"]) == 8


@pytest.mark.parametrize("number", [1, 7, 10, 23, 88, 99])
def test_a_number_is_closed_and_retraced(number: int) -> None:
    line = number_line(number)
    assert line[0] == line[-1]
    half = len(line) // 2
    assert line[: half + 1] == line[half:][::-1]


def test_the_digits_are_side_by_side() -> None:
    line = number_line(23)
    xs = [x for x, _ in line]
    assert min(xs) == 0.0
    assert max(xs) == pytest.approx(0.6 + 0.35 + 0.6)
    assert {y for _, y in line} <= {0.0, 0.5, 1.0}


@pytest.mark.parametrize("bad", [0, 100, -3, 7.5, True, "7"])
def test_only_whole_numbers_from_1_to_99(bad: object) -> None:
    with pytest.raises(InvalidNumberError):
        check_number(bad)  # type: ignore[arg-type]


def test_a_digit_off_the_base_is_refused(tmp_path: Path) -> None:
    data = json.loads(DIGITS.read_text("utf-8"))
    data["digits"]["7"] = [[0.6, 0.5], [0.6, 1], [0, 1]]
    path = tmp_path / "numbers.json"
    path.write_text(json.dumps(data), "utf-8")
    with pytest.raises(ValueError, match="base"):
        read_digits(path)


def test_a_missing_digit_is_refused(tmp_path: Path) -> None:
    data = json.loads(DIGITS.read_text("utf-8"))
    del data["digits"]["4"]
    path = tmp_path / "numbers.json"
    path.write_text(json.dumps(data), "utf-8")
    with pytest.raises(ValueError, match="0 to 9"):
        read_digits(path)
