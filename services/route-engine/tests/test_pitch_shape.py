"""A drawing run on a pitch (TASK-552 part I): placed in the pitch's
rectangle, turned with it, closed, and refused where it cannot be read."""

from __future__ import annotations

import json
import math

import pytest

from route_engine.errors import ShapeNotDrawableError
from route_engine.geo import latlon_to_local, local_to_latlon
from route_engine.numbers import InvalidNumberError
from route_engine.pitch_shape import (
    BIG_WORD_LETTERS,
    MARGIN_M,
    MIN_GLYPH_M,
    PITCH_SHAPES,
    Pitch,
    PitchShapeError,
    PitchTooSmallError,
    main,
    pitch_of,
    plan_on_pitch,
)
from route_engine.words import InvalidWordError

LatLon = tuple[float, float]
CENTRE = (46.01, 11.30)  # Levico Terme


def rectangle(long_m: float, short_m: float, angle_deg: float) -> list[LatLon]:
    a = math.radians(angle_deg)
    u = (math.cos(a), math.sin(a))
    v = (-math.sin(a), math.cos(a))
    return [
        local_to_latlon(
            CENTRE,
            sx * long_m / 2 * u[0] + sy * short_m / 2 * v[0],
            sx * long_m / 2 * u[1] + sy * short_m / 2 * v[1],
        )
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    ]


def in_pitch(points: list[LatLon], pitch: Pitch) -> list[tuple[float, float]]:
    """The points as (along the long side, across it), from the centre."""
    a = math.radians(pitch.angle_deg)
    out = []
    for point in points:
        x, y = latlon_to_local(pitch.centre, point)
        out.append(
            (x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a))
        )
    return out


BIG = rectangle(100, 60, 30)
SMALL = rectangle(40, 20, 120)


def test_the_pitch_of_its_corners() -> None:
    pitch = pitch_of(BIG)
    assert pitch.long_m == pytest.approx(100, abs=0.01)
    assert pitch.short_m == pytest.approx(60, abs=0.01)
    assert pitch.angle_deg == pytest.approx(30, abs=0.01)
    assert pitch.big
    # The same pitch from another corner: the long side is found either way.
    turned = pitch_of(BIG[1:] + BIG[:1])
    assert turned.long_m == pytest.approx(100, abs=0.01)
    assert turned.angle_deg == pytest.approx(30, abs=0.01)
    assert not pitch_of(SMALL).big


@pytest.mark.parametrize(
    "ask",
    [
        {"shape": "heart"},
        {"shape": "star"},
        {"number": 23},
        {"number": 7},
        {"word": "CAMPIONI"},
    ],
)
def test_the_drawing_is_inside_the_lines_and_as_large_as_fits(
    ask: dict[str, object],
) -> None:
    pitch = pitch_of(BIG)
    result = plan_on_pitch(BIG, **ask)  # type: ignore[arg-type]
    assert result.points[0] == result.points[-1]
    assert result.similarity == 1.0
    uv = in_pitch(result.points, pitch)
    half_long, half_short = 50 - MARGIN_M, 30 - MARGIN_M
    assert all(
        abs(u) <= half_long + 0.01 and abs(v) <= half_short + 0.01 for u, v in uv
    )
    # As large as fits: it touches the margin on one side or the other.
    reach_long = max(abs(u) for u, _ in uv)
    reach_short = max(abs(v) for _, v in uv)
    assert reach_long == pytest.approx(
        half_long, abs=0.05
    ) or reach_short == pytest.approx(half_short, abs=0.05)


def test_the_metres_are_the_route_s_length() -> None:
    # The bench (out/TASK-552-I/RISULTATI.md): 198 m for a heart, 1294 for
    # «23» on a 100×60 pitch.
    assert plan_on_pitch(BIG, shape="heart").distance_m == pytest.approx(198, abs=2)
    assert plan_on_pitch(BIG, number=23).distance_m == pytest.approx(1294, abs=5)


def test_what_is_drawn_is_named() -> None:
    heart = plan_on_pitch(BIG, shape="heart")
    assert (heart.shape, heart.word) == ("heart", None)
    number = plan_on_pitch(BIG, number=23)
    assert (number.shape, number.word) == (None, "23")
    word = plan_on_pitch(SMALL, word="goal")
    assert (word.shape, word.word) == (None, "GOAL")
    assert word.centre == pytest.approx(pitch_of(SMALL).centre)


def test_numbers_and_words_read_along_the_long_side() -> None:
    result = plan_on_pitch(BIG, number=23)
    assert result.rotation_deg == pytest.approx(30)
    uv = in_pitch(result.points, pitch_of(BIG))
    # Wider than high: «23» runs along the long side.
    assert max(u for u, _ in uv) - min(u for u, _ in uv) > max(v for _, v in uv) - min(
        v for _, v in uv
    )


def test_they_are_upright_for_whoever_stands_nearest() -> None:
    pitch = pitch_of(BIG)
    a = math.radians(pitch.angle_deg)
    up = (-math.sin(a), math.cos(a))
    south_west = local_to_latlon(CENTRE, -80 * up[0], -80 * up[1])
    north_east = local_to_latlon(CENTRE, 80 * up[0], 80 * up[1])
    assert plan_on_pitch(BIG, number=7, near=south_west).rotation_deg == pytest.approx(
        30
    )
    assert plan_on_pitch(BIG, number=7, near=north_east).rotation_deg == pytest.approx(
        -150
    )
    # Without anyone, for whoever stands at the southern long side.
    assert plan_on_pitch(SMALL, number=7).rotation_deg == pytest.approx(-60)


def test_a_shape_may_lie_along_the_long_side() -> None:
    # A long narrow pitch: the medal (taller than wide) is larger lying on
    # its side, the heart (wider than tall) upright.
    long_pitch = rectangle(130, 45, 0)
    assert abs(plan_on_pitch(long_pitch, shape="medal").rotation_deg) == pytest.approx(
        90
    )
    assert plan_on_pitch(long_pitch, shape="heart").rotation_deg == pytest.approx(0)


@pytest.mark.parametrize("shape", PITCH_SHAPES)
def test_every_pitch_shape_is_drawn_on_a_big_pitch(shape: str) -> None:
    assert plan_on_pitch(BIG, shape=shape).distance_m > 100


def test_no_shape_on_a_small_pitch() -> None:
    with pytest.raises(PitchTooSmallError, match="40 m"):
        plan_on_pitch(SMALL, shape="heart")


def test_words_have_a_length_by_pitch() -> None:
    assert plan_on_pitch(SMALL, word="CIAO").word == "CIAO"
    with pytest.raises(PitchTooSmallError, match="4 at most"):
        plan_on_pitch(SMALL, word="FORZA")
    assert plan_on_pitch(BIG, word="CAMPIONI").word == "CAMPIONI"
    with pytest.raises(PitchTooSmallError, match=f"{BIG_WORD_LETTERS} at most"):
        plan_on_pitch(BIG, word="CAMPIONE" + "S")


def test_letters_and_digits_too_small_to_read_are_refused() -> None:
    tiny = rectangle(16, 15, 0)
    with pytest.raises(PitchTooSmallError, match=f"{MIN_GLYPH_M:.0f} m at least"):
        plan_on_pitch(tiny, number=88)
    # A small pitch still takes a number: the digits are MIN_GLYPH_M high.
    plan_on_pitch(SMALL, number=88)


def test_too_small_is_a_shape_not_drawable() -> None:
    # The API answers it as it does every drawing that does not fit.
    assert issubclass(PitchTooSmallError, ShapeNotDrawableError)


@pytest.mark.parametrize(
    "ask",
    [{}, {"shape": "heart", "number": 7}, {"shape": "circle"}, {"shape": "smiley"}],
)
def test_a_request_for_nothing_or_more_or_another_shape(ask: dict[str, object]) -> None:
    with pytest.raises(PitchShapeError):
        plan_on_pitch(BIG, **ask)  # type: ignore[arg-type]


def test_a_number_or_a_word_that_does_not_exist() -> None:
    with pytest.raises(InvalidNumberError):
        plan_on_pitch(BIG, number=100)
    with pytest.raises(InvalidWordError):
        plan_on_pitch(BIG, word="GO!")


def test_three_corners_are_not_a_pitch() -> None:
    with pytest.raises(PitchShapeError, match="four corners"):
        pitch_of(BIG[:3])
    with pytest.raises(PitchShapeError, match="same point"):
        pitch_of([BIG[0], BIG[0], BIG[2], BIG[3]])


def test_the_command_line(capsys: pytest.CaptureFixture[str]) -> None:
    corners = [f"{lat},{lon}" for lat, lon in BIG]
    main(["--corners", *corners, "--number", "23"])
    printed = json.loads(capsys.readouterr().out)
    assert printed["distance_m"] == pytest.approx(1294, abs=5)
    assert printed["points"][0] == printed["points"][-1]
