"""The pages of the public gallery (TASK-596 part B, ADR-0462), without a
database: the line cut along itself, turned upright, thinned, put in its
square with no coordinate; a card with only what the user chose; the pages,
none under twelve drawings; the sitemap; nothing of where a drawing is or of
its id in any file."""

from __future__ import annotations

import math
import re
from pathlib import Path
from uuid import UUID, uuid4

import pytest

from shaperoute_api.gallery_page import (
    APP_STORE_URL,
    DRAWINGS,
    MAX_INPUT_POINTS,
    MAX_PAGES,
    MAX_POINTS,
    MAX_WORD,
    MIN_DRAWINGS,
    MIN_LENGTH_M,
    PER_PAGE,
    PICTURE,
    ROOT,
    TRIM_M,
    WORDS,
    Card,
    Drawing,
    card_of,
    clean_word,
    in_metres,
    pages,
    ref_of,
    sampled,
    svg_path,
    thinned,
    trimmed,
    upright,
)

REPO = Path(__file__).resolve().parents[3]
# Levico Terme: a place a test may well name, so a page must not.
LAT, LON = 46.0109, 11.3007
METRE_LAT = 1 / 111_195


def square(
    side_m: float = 1000.0, lat: float = LAT, lon: float = LON
) -> list[tuple[float, float]]:
    """A closed square, a point every 10 m, from its south-west corner."""
    across = METRE_LAT / math.cos(math.radians(lat))
    corners = [(0.0, 0.0), (side_m, 0.0), (side_m, side_m), (0.0, side_m), (0.0, 0.0)]
    points = []
    for (x0, y0), (x1, y1) in zip(corners, corners[1:], strict=False):
        steps = int(max(abs(x1 - x0), abs(y1 - y0)) // 10)
        for i in range(steps):
            t = i / steps
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            points.append((lat + y * METRE_LAT, lon + x * across))
    points.append((lat, lon))
    return points


def drawing(**changes: object) -> Drawing:
    base: dict[str, object] = {
        "drawing_id": uuid4(),
        "username": "anna_runs",
        "shape": "star",
        "word": None,
        "activity": "running",
        "distance_m": 4012.0,
        "rotation_deg": None,
        "track": square(),
    }
    return Drawing(**{**base, **changes})  # type: ignore[arg-type]


def length(points: list[tuple[float, float]]) -> float:
    return sum(
        math.hypot(x1 - x0, y1 - y0)
        for (x0, y0), (x1, y1) in zip(points, points[1:], strict=False)
    )


def numbers(text: str) -> list[float]:
    return [float(n) for n in re.findall(r"-?\d+\.\d+", text)]


# --- The line ---


def test_the_ends_are_cut_along_the_line() -> None:
    line = in_metres(square())
    cut = trimmed(line)
    assert cut is not None
    assert length(cut) == pytest.approx(length(line) - 2 * TRIM_M, abs=0.5)
    # It starts 300 m along the first side, and ends 300 m before the end.
    assert cut[0] == pytest.approx((TRIM_M, 0.0), abs=0.5)
    assert cut[-1] == pytest.approx((0.0, TRIM_M), abs=0.5)


def test_a_line_too_short_once_cut_has_no_card() -> None:
    short = 2 * TRIM_M + MIN_LENGTH_M - 50
    line = [(0.0, 0.0), (short, 0.0)]
    assert trimmed(line) is None
    assert trimmed([(0.0, 0.0), (short + 100, 0.0)]) is not None
    assert trimmed([(0.0, 0.0)]) is None
    assert card_of(drawing(track=square(side_m=200))) is None
    assert card_of(drawing(track=[(LAT, LON)])) is None


def test_upright_turns_back_the_engine_turn() -> None:
    # The engine turned the shape 90° counterclockwise: east became north.
    turned = upright([(0.0, 10.0)], 90.0)
    assert turned[0] == pytest.approx((10.0, 0.0))
    assert upright([(1.0, 2.0)], None) == [(1.0, 2.0)]
    assert upright([(1.0, 2.0)], 0.0) == [(1.0, 2.0)]


def test_thinned_keeps_the_ends_and_at_most_the_limit() -> None:
    wiggle = [(float(i), (i % 2) * 5.0) for i in range(2000)]
    kept = thinned(wiggle)
    assert len(kept) <= MAX_POINTS
    assert kept[0] == wiggle[0] and kept[-1] == wiggle[-1]
    # A straight line needs only its ends.
    assert thinned([(float(i), 0.0) for i in range(100)]) == [(0.0, 0.0), (99.0, 0.0)]
    assert thinned(wiggle) == kept


def test_the_path_stays_in_its_square_whatever_the_place() -> None:
    here = card_of(drawing())
    far = card_of(drawing(track=square(lat=-33.86, lon=151.21)))
    assert here is not None and far is not None
    for value in numbers(here.path):
        assert 0.0 <= value <= 100.0
    # Where the drawing is changes nothing of its card's line (a little of
    # the projection apart).
    for a, b in zip(numbers(here.path), numbers(far.path), strict=True):
        assert a == pytest.approx(b, abs=0.3)
    assert svg_path([(0.0, 0.0), (10.0, 10.0)]).startswith("M")


# --- The card ---


def test_a_card_says_only_what_the_user_chose() -> None:
    star = card_of(drawing())
    assert star is not None
    assert (star.section, star.label, star.username) == ("star", "Star", "anna_runs")
    assert (star.sport, star.distance_m) == ("Run", 4012.0)
    assert set(Card.__dataclass_fields__) == {
        "ref",
        "section",
        "label",
        "username",
        "sport",
        "distance_m",
        "path",
    }
    word = card_of(drawing(shape=None, word="ciao", activity="cycling"))
    assert word is not None
    assert (word.section, word.label, word.sport) == (WORDS, "CIAO", "Bike")
    photo = card_of(drawing(shape=None, activity="kayak_unknown"))
    assert photo is not None
    assert (photo.section, photo.label, photo.sport) == (DRAWINGS, PICTURE, None)
    tree = card_of(drawing(shape="christmas_tree"))
    assert tree is not None
    assert (tree.section, tree.label) == ("christmas-tree", "Christmas tree")


def test_a_shape_outside_the_catalogue_never_names_a_card() -> None:
    # A run's `shape` is free text: let in after a look, it is a word or a
    # picture, never a section or a label of its own.
    sent = card_of(drawing(shape="Call 0461 123456 Mario", word=None))
    assert sent is not None
    assert (sent.section, sent.label) == (DRAWINGS, PICTURE)
    for shape in ("", "words", "drawings", "cœur"):
        card = card_of(drawing(shape=shape, word="hi"))
        assert card is not None
        assert (card.section, card.label) == (WORDS, "HI")
    files = pages(cards(MIN_DRAWINGS, shape="Call 0461 123456 Mario"))
    everything = "".join(files) + "".join(files.values())
    assert "0461" not in everything and "Mario" not in everything
    assert "call" not in "".join(files)


def test_a_word_is_letters_and_digits_only() -> None:
    assert clean_word("ciao") == "CIAO"
    assert (
        clean_word("Ciao\nClick https://x.example/y") == "CIAO CLICK HTTPS X EXAMPLE Y"
    )
    assert clean_word("  a\r\n\tb  ") == "A B"
    assert clean_word("çà ñ 2026") == "ÇÀ Ñ 2026"
    assert clean_word("\n\n") == "" and clean_word(None) == ""
    assert len(clean_word("x" * 500)) == MAX_WORD
    card = card_of(drawing(shape=None, word="\n<>"))
    assert card is not None and (card.section, card.label) == (DRAWINGS, PICTURE)


def test_a_long_line_is_sampled_before_it_is_thinned() -> None:
    line = [(float(i), (i % 2) * 5.0) for i in range(50_000)]
    kept = sampled(line)
    assert len(kept) == MAX_INPUT_POINTS
    assert kept[0] == line[0] and kept[-1] == line[-1]
    assert sampled(line[:10]) == line[:10]


def test_the_reference_does_not_show_the_id() -> None:
    drawing_id = UUID("12345678-1234-5678-1234-567812345678")
    ref = ref_of(drawing_id)
    assert re.fullmatch(r"[0-9a-f]{12}", ref)
    assert ref == ref_of(drawing_id)
    assert ref not in drawing_id.hex
    assert ref != ref_of(uuid4())


# --- The pages ---


def cards(n: int, **changes: object) -> list[Card]:
    made = [card_of(drawing(**changes)) for _ in range(n)]
    return [c for c in made if c is not None]


def test_under_twelve_drawings_there_is_no_page() -> None:
    assert pages(cards(MIN_DRAWINGS - 1)) == {}
    assert pages([]) == {}
    assert f"{ROOT}/index.html" in pages(cards(MIN_DRAWINGS))


def test_a_page_for_all_one_per_shape_words_and_drawings() -> None:
    made = (
        cards(6)
        + cards(3, shape="heart")
        + cards(2, shape=None, word="ciao")
        + cards(1, shape=None)
    )
    files = pages(made)
    assert sorted(files) == [
        f"{ROOT}/drawings/index.html",
        f"{ROOT}/heart/index.html",
        f"{ROOT}/index.html",
        f"{ROOT}/sitemap.xml",
        f"{ROOT}/star/index.html",
        f"{ROOT}/words/index.html",
    ]
    home = files[f"{ROOT}/index.html"]
    assert home.count('class="card"') == 12
    assert '<meta name="robots" content="index, follow, noarchive">' in home
    assert '<meta name="referrer" content="no-referrer">' in home
    assert f'href="{APP_STORE_URL}"' in home
    assert files[f"{ROOT}/heart/index.html"].count('class="card"') == 3
    assert "<h1>Heart</h1>" in files[f"{ROOT}/heart/index.html"]
    assert "<h1>Words</h1>" in files[f"{ROOT}/words/index.html"]
    assert "CIAO" in files[f"{ROOT}/words/index.html"]


def test_a_long_section_has_numbered_pages_up_to_the_limit() -> None:
    one = cards(1)[0]
    many = [one] * (PER_PAGE * MAX_PAGES + 5)
    files = pages(many)
    assert f"{ROOT}/star/{MAX_PAGES}/index.html" in files
    assert f"{ROOT}/star/{MAX_PAGES + 1}/index.html" not in files
    assert files[f"{ROOT}/index.html"].count('class="card"') == PER_PAGE
    second = files[f"{ROOT}/star/2/index.html"]
    assert 'href="/gallery/star/">Newer' in second
    assert 'href="/gallery/star/3/">Older' in second


def test_the_sitemap_lists_every_page() -> None:
    files = pages(cards(12) + cards(1, shape="heart"))
    sitemap = files[f"{ROOT}/sitemap.xml"]
    assert sitemap.startswith('<?xml version="1.0" encoding="UTF-8"?>')
    locations = re.findall(r"<loc>([^<]+)</loc>", sitemap)
    assert locations == [
        "https://getmuw.app/gallery/",
        "https://getmuw.app/gallery/star/",
        "https://getmuw.app/gallery/heart/",
    ]


def test_what_people_wrote_is_escaped() -> None:
    bad = cards(MIN_DRAWINGS, shape=None, word="<b>&", username='x"<script>')
    files = pages(bad)
    page = files[f"{ROOT}/words/index.html"]
    assert "<script>" not in page and "<B>" not in page
    # A word keeps only its letters; a username is escaped.
    assert '<p class="what">B</p>' in page
    assert "x&quot;&lt;script&gt;" in page


def test_no_coordinate_town_or_id_reaches_any_file() -> None:
    made = [
        drawing(),
        drawing(shape=None, word="ciao"),
        drawing(shape=None),
        drawing(rotation_deg=30.0),
    ] * 3
    files = pages([c for c in (card_of(d) for d in made) if c is not None])
    assert len(files) > 1
    everything = "".join(files.values())
    for d in made:
        assert str(d.drawing_id) not in everything
        assert d.drawing_id.hex not in everything
    # No number with the precision of a place: the line is in a square of
    # 100 with one decimal, a distance has one too.
    assert re.findall(r"\d+\.\d{2,}", everything) == []
    assert "46.01" not in everything and "11.30" not in everything
    assert "/p/" not in everything.replace("/p/link-card.png", "")


def test_the_app_store_link_is_the_sites() -> None:
    config = (REPO / "site" / "config.js").read_text()
    assert APP_STORE_URL in config


def test_a_screen_reader_hears_each_card_once_and_can_go_home() -> None:
    index = pages(cards(MIN_DRAWINGS, username="ada_runs"))[f"{ROOT}/index.html"]
    # The line says what the text under it says: not read twice.
    assert 'aria-hidden="true"' in index and 'role="img"' not in index
    # Each «Report» says whose drawing it is.
    assert index.count('aria-label="Report the drawing by ada_runs"') == MIN_DRAWINGS
    # Back to the site's home.
    assert '<a class="home" href="/">MuW</a>' in index
