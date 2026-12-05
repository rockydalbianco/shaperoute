"""Shape generators on the normalized square [-1, 1]².

A shape maps `n_points` to `n_points` vertices equally spaced by arc length,
plus the first vertex repeated at the end to close the curve. Nothing here
knows about latitude, longitude or metres.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator, Mapping
from pathlib import Path

from route_engine.shapes.circle import circle
from route_engine.shapes.heart import heart
from route_engine.shapes.outline import Outline, read_outline
from route_engine.shapes.resample import Point

ShapeFn = Callable[[int], list[Point]]

# Outlines drawn in JSON (ADR-0035), shipped with the package: the catalogue
# shapes and the ones only tried from the CLI, like the house.
OUTLINES = Path(__file__).with_name("outlines")


class _OnFirstUse:
    """An outline file read and checked when its shape is first asked for,
    not when the engine is imported: reading all of them took 0.2 s of
    every process, each worker of the nearby starts too (TASK-553)."""

    def __init__(self, path: Path) -> None:
        self.path = path


class _Shapes(Mapping[str, ShapeFn]):
    """The shapes by name, in the order written; an outline read on first
    use, then kept."""

    def __init__(self, entries: dict[str, ShapeFn | _OnFirstUse]) -> None:
        self._entries = entries

    def __getitem__(self, name: str) -> ShapeFn:
        entry = self._entries[name]
        if isinstance(entry, _OnFirstUse):
            entry = self._entries[name] = read_outline(entry.path)
        return entry

    def __iter__(self) -> Iterator[str]:
        return iter(self._entries)

    def __len__(self) -> int:
        return len(self._entries)


# Adding a shape: write its module, or its outline in OUTLINES, and add one
# entry here. An outline enters only once the user has judged it by eye on
# real roads (ADR-0036).
_ENTRIES: dict[str, ShapeFn | _OnFirstUse] = {
    "circle": circle,
    "heart": heart,
    "star": _OnFirstUse(OUTLINES / "star.json"),
    "horse": _OnFirstUse(OUTLINES / "horse.json"),
    "moon": _OnFirstUse(OUTLINES / "moon.json"),
    "cat": _OnFirstUse(OUTLINES / "cat.json"),  # with strokes: its eyes
    "fish": _OnFirstUse(OUTLINES / "fish.json"),  # with a stroke: its eye
    # The animals the user approved (TASK-065), all with strokes.
    "butterfly": _OnFirstUse(OUTLINES / "butterfly.json"),  # its antennae
    "snail": _OnFirstUse(OUTLINES / "snail.json"),  # its spiral and horns
    "dog_head": _OnFirstUse(OUTLINES / "dog_head.json"),  # eyes, nose, mouth
    "rabbit_head": _OnFirstUse(OUTLINES / "rabbit_head.json"),  # eyes, nose, mouth
    # The seasonal shapes the user approved (TASK-088), with strokes too.
    "pumpkin": _OnFirstUse(OUTLINES / "pumpkin.json"),  # carved eyes and grin
    "christmas_tree": _OnFirstUse(OUTLINES / "christmas_tree.json"),  # its star
    # The simple shapes the user approved (TASK-223), with pieces apart: the
    # app draws the first three with the pen up, the sun with the pen down.
    "smiley": _OnFirstUse(OUTLINES / "smiley.json"),  # eyes and smile
    "ghost": _OnFirstUse(OUTLINES / "ghost.json"),  # its eyes
    "donut": _OnFirstUse(OUTLINES / "donut.json"),  # its hole
    "sun": _OnFirstUse(OUTLINES / "sun.json"),  # eight rays
    # The new shapes the user approved on real roads (TASK-418, TASK-419),
    # drawn by tools/draw_new_shapes.py (ADR-0346), with the pen down.
    "airplane": _OnFirstUse(OUTLINES / "airplane.json"),
    "anchor": _OnFirstUse(OUTLINES / "anchor.json"),  # its ring
    "bear_head": _OnFirstUse(OUTLINES / "bear_head.json"),  # eyes and snout
    "bicycle": _OnFirstUse(OUTLINES / "bicycle.json"),  # its wheels
    "cherries": _OnFirstUse(OUTLINES / "cherries.json"),
    "espresso_cup": _OnFirstUse(OUTLINES / "espresso_cup.json"),  # the steam
    "four_leaf_clover": _OnFirstUse(OUTLINES / "four_leaf_clover.json"),
    "leaning_tower": _OnFirstUse(OUTLINES / "leaning_tower.json"),
    "music_note": _OnFirstUse(OUTLINES / "music_note.json"),
    "pear": _OnFirstUse(OUTLINES / "pear.json"),
    "sailboat": _OnFirstUse(OUTLINES / "sailboat.json"),
    "swan": _OnFirstUse(OUTLINES / "swan.json"),
    "windmill": _OnFirstUse(OUTLINES / "windmill.json"),
    "wine_glass": _OnFirstUse(OUTLINES / "wine_glass.json"),
    # TASK-516 (ADR-0411): 25 more of TASK-418's outlines and ten shapes of
    # winter, the holidays and sport (tools/draw_theme_shapes.py), judged on
    # paper and on real roads; the app draws them with the pen down.
    "ball": _OnFirstUse(OUTLINES / "ball.json"),
    "bell": _OnFirstUse(OUTLINES / "bell.json"),
    "candy_cane": _OnFirstUse(OUTLINES / "candy_cane.json"),
    "colosseum": _OnFirstUse(OUTLINES / "colosseum.json"),
    "croissant": _OnFirstUse(OUTLINES / "croissant.json"),
    "dolphin": _OnFirstUse(OUTLINES / "dolphin.json"),
    "dome": _OnFirstUse(OUTLINES / "dome.json"),
    "easter_egg": _OnFirstUse(OUTLINES / "easter_egg.json"),
    "eiffel_tower": _OnFirstUse(OUTLINES / "eiffel_tower.json"),
    "flower": _OnFirstUse(OUTLINES / "flower.json"),
    "fox_head": _OnFirstUse(OUTLINES / "fox_head.json"),
    "gift": _OnFirstUse(OUTLINES / "gift.json"),
    "infinity": _OnFirstUse(OUTLINES / "infinity.json"),
    "leaf": _OnFirstUse(OUTLINES / "leaf.json"),
    "light_bulb": _OnFirstUse(OUTLINES / "light_bulb.json"),
    "medal": _OnFirstUse(OUTLINES / "medal.json"),
    "mountain": _OnFirstUse(OUTLINES / "mountain.json"),
    "owl": _OnFirstUse(OUTLINES / "owl.json"),
    "padlock": _OnFirstUse(OUTLINES / "padlock.json"),
    "peace": _OnFirstUse(OUTLINES / "peace.json"),
    "penguin": _OnFirstUse(OUTLINES / "penguin.json"),
    "pizza_slice": _OnFirstUse(OUTLINES / "pizza_slice.json"),
    "racket": _OnFirstUse(OUTLINES / "racket.json"),
    "reindeer": _OnFirstUse(OUTLINES / "reindeer.json"),
    "santa_hat": _OnFirstUse(OUTLINES / "santa_hat.json"),
    "scooter": _OnFirstUse(OUTLINES / "scooter.json"),
    "skis": _OnFirstUse(OUTLINES / "skis.json"),
    "snowflake": _OnFirstUse(OUTLINES / "snowflake.json"),
    "snowman": _OnFirstUse(OUTLINES / "snowman.json"),
    "stocking": _OnFirstUse(OUTLINES / "stocking.json"),
    "strawberry": _OnFirstUse(OUTLINES / "strawberry.json"),
    "triumphal_arch": _OnFirstUse(OUTLINES / "triumphal_arch.json"),
    "trophy": _OnFirstUse(OUTLINES / "trophy.json"),
    "turtle": _OnFirstUse(OUTLINES / "turtle.json"),
    "umbrella": _OnFirstUse(OUTLINES / "umbrella.json"),
}

SHAPES: Mapping[str, ShapeFn] = _Shapes(_ENTRIES)

SUPPORTED_SHAPES: tuple[str, ...] = tuple(SHAPES)

# Shapes that look the same at any angle: the search may turn them freely.
# Every other shape stays upright, give or take a few degrees (ADR-0038).
FREE_ROTATION: frozenset[str] = frozenset({"circle"})


def get_shape(name: str) -> ShapeFn:
    try:
        return SHAPES[name]
    except KeyError:
        raise ValueError(
            f"unknown shape {name!r}; choose one of: {', '.join(SHAPES)}"
        ) from None


def in_pieces(name: str) -> bool:
    """Whether the shape called `name` can be drawn with the pen up
    (TASK-223): an outline with pieces, or with strokes lifted off."""
    shape = get_shape(name)
    return isinstance(shape, Outline) and shape.in_pieces
