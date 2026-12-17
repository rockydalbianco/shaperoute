"""The pages of the public gallery of GPS art (TASK-596 part B, ADR-0462,
docs/API.md, «Gallery»): pure functions, no database and no files.

A drawing becomes a card with only what the user chose on 2026-12-08: the
line, without a map, without its first and last TRIM_M metres and without a
single coordinate; what it draws (the shape, the word, or «Drawing» for a
photo or a hand drawing); the sport; the distance; «by {username}». Never
the title, the town, the day, the times, the photos, nor the drawing's id:
a card is told by a reference (ref_of) that does not lead back to it.

The line is cut along its own length, turned upright as the app shows it
(the engine turned the shape `rotation_deg` counterclockwise), thinned and
put in a 100 × 100 square: the page keeps the shape and nothing of where it
is. Under MIN_DRAWINGS drawings there is no page at all.
"""

from __future__ import annotations

import hashlib
import math
import re
from collections.abc import Sequence
from dataclasses import dataclass
from html import escape
from urllib.parse import quote
from uuid import UUID

from route_engine.shapes import SUPPORTED_SHAPES

LatLon = tuple[float, float]
Point = tuple[float, float]

# What is cut at each end of the line, along it, in metres.
TRIM_M = 300.0
# A line shorter than this once cut is left out.
MIN_LENGTH_M = 1000.0
# At most this many points in a card's line.
MAX_POINTS = 300
# A line is sampled down to this many points before it is thinned, so a
# track made on purpose cannot keep the build busy (thinning is quadratic
# at worst).
MAX_INPUT_POINTS = 2000
# The longest word a card shows.
MAX_WORD = 40
# The square of a card, and the room left around the line.
BOX = 100.0
PAD = 6.0
# Cards on a page, pages of a section.
PER_PAGE = 60
MAX_PAGES = 10
# Under this many drawings the gallery has no page.
MIN_DRAWINGS = 12

SITE = "https://getmuw.app"
ROOT = "gallery"
# The App Store page of MuW: the site's own downloadUrl (site/config.js,
# a test keeps them equal).
APP_STORE_URL = "https://apps.apple.com/app/id6820961883"
# Where «Report» writes to: the address of the privacy page and of support.
REPORT_TO = "muw2610@gmail.com"
# The card of a link in a chat: the same for every page (site/p/).
LINK_CARD = f"{SITE}/p/link-card.png"

WORDS = "words"
DRAWINGS = "drawings"

# The texts approved by the user on 2026-12-08 (TASK-596, «Testi visibili»).
TITLE = "GPS art drawn with MuW"
INTRO = "Real runs, rides and paddles that draw a shape on the map."
BY = "by {username}"
REPORT = "Report"
GET_APP = "Get MuW"
PICTURE = "Drawing"
# Headings and the links between pages: new texts, for the user's look with
# part D, before anything is public.
SECTION_WORDS = "Words"
SECTION_DRAWINGS = "Drawings"
ALL = "All drawings"
NEWER = "Newer"
OLDER = "Older"
# Part F (the code scan of 2026-12-10): what a screen reader says of each
# «Report» link, so that sixty of them are not all the same, and the link
# back to the site's home, with the site's own name.
REPORT_LABEL = "Report the drawing by {username}"
HOME = "MuW"

# The sports as the site's pages say them (site/p/texts.js, «en»).
SPORTS: dict[str, str] = {
    "running": "Run",
    "cycling": "Bike",
    "paddling": "Paddle",
    "swimming": "Swim",
    "hiking": "Hike",
    "mountain_biking": "MTB",
    "inline_skating": "Roller",
    "snowshoeing": "Snowshoes",
    "wheelchair": "Wheelchair & stroller",
    "walking": "Walk",
    "gravel_biking": "Gravel",
    "e_biking": "E-bike",
    "skiing": "Ski",
    "xc_skiing": "Cross-country ski",
    "ski_touring": "Ski touring",
    "paragliding": "Paragliding",
    "alpinism": "Mountaineering",
    "sailing": "Sailing",
    "windsurfing": "Windsurf",
    "kitesurfing": "Kitesurf",
    "surfing": "Surf",
}

EARTH_M = 6_371_008.8
_SLUG = re.compile(r"[^a-z0-9]+")

# The shapes that have a section of their own: only the catalogue's
# (gallery.CATALOG_SQL). A run's `shape` is free text: anything else is shown
# as a word or a picture, and only once looked at.
CATALOG: frozenset[str] = frozenset(SUPPORTED_SHAPES)
if {WORDS, DRAWINGS} & {_SLUG.sub("-", n).strip("-") for n in CATALOG}:
    raise ValueError("a shape of the catalogue is named like a section")


@dataclass(frozen=True)
class Drawing:
    """A drawing as the gallery reads it (gallery_build.BUILD_SQL)."""

    drawing_id: UUID
    username: str
    shape: str | None
    word: str | None
    activity: str | None
    distance_m: float
    rotation_deg: float | None
    track: Sequence[LatLon]


@dataclass(frozen=True)
class Card:
    """What a page shows of a drawing, and nothing else."""

    ref: str
    section: str
    label: str
    username: str
    sport: str | None
    distance_m: float
    path: str


# --- The line ---


def ref_of(drawing_id: UUID) -> str:
    """The reference «Report» names: whoever runs MuW finds the drawing with
    `gallery_build --find`; a reader of the page cannot go back to the id."""
    return hashlib.sha256(b"muw-gallery:" + drawing_id.bytes).hexdigest()[:12]


def in_metres(points: Sequence[LatLon]) -> list[Point]:
    """East and north of the first point, in metres: a few kilometres of a
    line need no better projection."""
    lat0, lon0 = points[0]
    across = math.cos(math.radians(lat0))
    return [
        (
            math.radians(lon - lon0) * EARTH_M * across,
            math.radians(lat - lat0) * EARTH_M,
        )
        for lat, lon in points
    ]


def _length(points: Sequence[Point]) -> list[float]:
    along = [0.0]
    for (x0, y0), (x1, y1) in zip(points, points[1:], strict=False):
        along.append(along[-1] + math.hypot(x1 - x0, y1 - y0))
    return along


def _at(points: Sequence[Point], along: Sequence[float], at: float) -> Point:
    for i in range(1, len(points)):
        if along[i] >= at:
            span = along[i] - along[i - 1]
            t = 0.0 if span == 0 else (at - along[i - 1]) / span
            (x0, y0), (x1, y1) = points[i - 1], points[i]
            return (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
    return points[-1]


def sampled(points: Sequence[Point], most: int = MAX_INPUT_POINTS) -> list[Point]:
    """At most `most` points, evenly spaced along the list, both ends kept."""
    if len(points) <= most:
        return list(points)
    step = (len(points) - 1) / (most - 1)
    return [points[round(i * step)] for i in range(most)]


def clean_word(word: str | None) -> str:
    """A word as a page or an email shows it: letters and digits of any
    alphabet, single spaces, upper case, at most MAX_WORD characters. No
    line break, no punctuation: nothing that reads as a link or a line of
    its own."""
    kept = "".join(c if c.isalnum() else " " for c in (word or "").upper())
    return " ".join(kept.split())[:MAX_WORD].strip()


def trimmed(points: Sequence[Point], trim_m: float = TRIM_M) -> list[Point] | None:
    """The line without its first and last `trim_m` metres, measured along
    it; None when what is left is shorter than MIN_LENGTH_M."""
    if len(points) < 2:
        return None
    along = _length(points)
    start, end = trim_m, along[-1] - trim_m
    if end - start < MIN_LENGTH_M:
        return None
    kept = [_at(points, along, start)]
    kept += [p for p, a in zip(points, along, strict=True) if start < a < end]
    kept.append(_at(points, along, end))
    return kept


def upright(points: Sequence[Point], rotation_deg: float | None) -> list[Point]:
    """Turned back clockwise by the engine's counterclockwise turn, as the
    app's map shows the shape (turnedMap.ts)."""
    if not rotation_deg:
        return list(points)
    turn = math.radians(-rotation_deg)
    c, s = math.cos(turn), math.sin(turn)
    return [(x * c - y * s, x * s + y * c) for x, y in points]


def _off_line(p: Point, a: Point, b: Point) -> float:
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    return abs(dy * px - dx * py + bx * ay - by * ax) / math.hypot(dx, dy)


def _thin(points: Sequence[Point], tolerance: float) -> list[Point]:
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        far, index = 0.0, -1
        for i in range(first + 1, last):
            off = _off_line(points[i], points[first], points[last])
            if off > far:
                far, index = off, i
        if index >= 0 and far > tolerance:
            keep[index] = True
            stack += [(first, index), (index, last)]
    return [p for p, k in zip(points, keep, strict=True) if k]


def thinned(points: Sequence[Point], most: int = MAX_POINTS) -> list[Point]:
    """At most `most` points, the tolerance doubled from a metre until they
    fit: the same line always gives the same points."""
    tolerance = 1.0
    kept = _thin(points, tolerance)
    while len(kept) > most:
        tolerance *= 2
        kept = _thin(points, tolerance)
    return kept


def svg_path(points: Sequence[Point]) -> str:
    """The line in the BOX square, north up, centred; one decimal."""
    xs = [x for x, _ in points]
    ys = [y for _, y in points]
    width = max(max(xs) - min(xs), 1e-9)
    height = max(max(ys) - min(ys), 1e-9)
    scale = (BOX - 2 * PAD) / max(width, height)
    left = (BOX - width * scale) / 2
    top = (BOX - height * scale) / 2
    steps = [
        f"{left + (x - min(xs)) * scale:.1f} {top + (max(ys) - y) * scale:.1f}"
        for x, y in points
    ]
    return "M" + " L".join(steps)


def card_of(drawing: Drawing) -> Card | None:
    """The card of a drawing; None when its line is too short once cut."""
    if len(drawing.track) < 2:
        return None
    cut = trimmed(in_metres(drawing.track))
    if cut is None:
        return None
    line = thinned(upright(sampled(cut), drawing.rotation_deg))
    word = clean_word(drawing.word)
    if drawing.shape in CATALOG:
        section, label = slug(drawing.shape), shape_label(drawing.shape)
    elif word:
        section, label = WORDS, word
    else:
        section, label = DRAWINGS, PICTURE
    return Card(
        ref=ref_of(drawing.drawing_id),
        section=section,
        label=label,
        username=drawing.username,
        sport=SPORTS.get(drawing.activity or ""),
        distance_m=drawing.distance_m,
        path=svg_path(line),
    )


def slug(shape: str) -> str:
    return _SLUG.sub("-", shape.lower()).strip("-") or DRAWINGS


def shape_label(shape: str) -> str:
    words = shape.replace("_", " ").replace("-", " ").split()
    return " ".join(words).capitalize() if words else PICTURE


# --- The pages ---


def _section_title(section: str, cards: Sequence[Card]) -> str:
    if section == WORDS:
        return SECTION_WORDS
    if section == DRAWINGS:
        return SECTION_DRAWINGS
    return cards[0].label


def _distance(distance_m: float) -> str:
    return f"{distance_m / 1000:.1f} km"


def card_html(card: Card) -> str:
    meta = _distance(card.distance_m)
    if card.sport:
        meta = f"{card.sport} · {meta}"
    subject = quote(f"Gallery report {card.ref}")
    return (
        '<li class="card">'
        # The line says what the text under it says: read once, as text.
        f'<svg viewBox="0 0 {BOX:.0f} {BOX:.0f}" aria-hidden="true">'
        f'<path d="{card.path}"/></svg>'
        f'<p class="what">{escape(card.label)}</p>'
        f'<p class="by">{escape(BY.format(username=card.username))}</p>'
        f'<p class="meta">{escape(meta)}</p>'
        f'<a class="report" href="mailto:{REPORT_TO}?subject={subject}"'
        f' aria-label="{escape(REPORT_LABEL.format(username=card.username))}">'
        f"{escape(REPORT)}</a></li>"
    )


STYLE = (
    "main{max-width:var(--page);margin:0 auto;padding:32px var(--gutter)}"
    ".cards{list-style:none;padding:0;display:grid;gap:16px;"
    "grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}"
    ".card{background:var(--surface);border:1px solid var(--border);"
    "border-radius:var(--radius-md);padding:12px}"
    ".card svg{width:100%;height:auto;display:block}"
    ".card path{fill:none;stroke:var(--accent);stroke-width:2.2;"
    "stroke-linejoin:round;stroke-linecap:round}"
    ".card p{margin:4px 0}.what{font-weight:600}"
    ".by,.meta,.report{color:var(--text-muted);font-size:.9em}"
    ".sections{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0}"
    ".sections a,.pages a,.get,.home{color:var(--text)}"
    ".home{font-weight:600;text-decoration:none}"
    ".get{display:inline-block;background:var(--accent);color:var(--on-accent);"
    "border-radius:var(--radius-md);padding:10px 16px;text-decoration:none}"
)


def page_html(path: str, heading: str, body: str) -> str:
    """One page of the gallery: listed by search engines, never kept in their
    cache, and sending no address on."""
    url = f"{SITE}/{path}"
    title = TITLE if heading == TITLE else f"{heading} · {TITLE}"
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<meta name="robots" content="index, follow, noarchive">'
        '<meta name="referrer" content="no-referrer">'
        f"<title>{escape(title)}</title>"
        f'<meta name="description" content="{escape(INTRO)}">'
        f'<link rel="canonical" href="{escape(url)}">'
        f'<meta property="og:title" content="{escape(title)}">'
        f'<meta property="og:description" content="{escape(INTRO)}">'
        f'<meta property="og:image" content="{LINK_CARD}">'
        '<link rel="stylesheet" href="/styles.css">'
        f"<style>{STYLE}</style></head>"
        f'<body><main><p><a class="home" href="/">{escape(HOME)}</a></p>'
        f"<h1>{escape(heading)}</h1><p>{escape(INTRO)}</p>"
        f"{body}"
        f'<p><a class="get" href="{APP_STORE_URL}">{escape(GET_APP)}</a></p>'
        "</main></body></html>"
    )


def _cards(cards: Sequence[Card]) -> str:
    return '<ul class="cards">' + "".join(card_html(c) for c in cards) + "</ul>"


def _pages_links(base: str, number: int, total: int) -> str:
    links = []
    if number > 1:
        newer = base if number == 2 else f"{base}{number - 1}/"
        links.append(f'<a href="{newer}">{escape(NEWER)}</a>')
    if number < total:
        links.append(f'<a href="{base}{number + 1}/">{escape(OLDER)}</a>')
    return f'<p class="pages">{" · ".join(links)}</p>' if links else ""


def pages(cards: Sequence[Card]) -> dict[str, str]:
    """Every file of the gallery by its path under the site, newest card
    first as given; empty under MIN_DRAWINGS."""
    if len(cards) < MIN_DRAWINGS:
        return {}
    sections: dict[str, list[Card]] = {}
    for card in cards:
        sections.setdefault(card.section, []).append(card)
    ordered = sorted(sections, key=lambda s: (-len(sections[s]), s))
    menu = (
        '<ul class="sections">'
        + "".join(
            f'<li><a href="/{ROOT}/{s}/">'
            f"{escape(_section_title(s, sections[s]))}</a> {len(sections[s])}</li>"
            for s in ordered
        )
        + "</ul>"
    )
    files = {
        f"{ROOT}/index.html": page_html(
            f"{ROOT}/", TITLE, menu + _cards(cards[:PER_PAGE])
        )
    }
    urls = [f"{SITE}/{ROOT}/"]
    for section in ordered:
        listed = sections[section][: PER_PAGE * MAX_PAGES]
        total = math.ceil(len(listed) / PER_PAGE)
        base = f"/{ROOT}/{section}/"
        heading = _section_title(section, listed)
        for number in range(1, total + 1):
            folder = (
                f"{ROOT}/{section}/" if number == 1 else f"{ROOT}/{section}/{number}/"
            )
            chunk = listed[(number - 1) * PER_PAGE : number * PER_PAGE]
            body = (
                f'<p><a href="/{ROOT}/">{escape(ALL)}</a></p>'
                + _cards(chunk)
                + _pages_links(base, number, total)
            )
            files[f"{folder}index.html"] = page_html(folder, heading, body)
            urls.append(f"{SITE}/{folder}")
    files[f"{ROOT}/sitemap.xml"] = sitemap(urls)
    return files


def sitemap(urls: Sequence[str]) -> str:
    rows = "".join(f"  <url><loc>{escape(url)}</loc></url>\n" for url in urls)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{rows}</urlset>\n"
    )
