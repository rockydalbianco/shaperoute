"""Measure how good the roads of a route are, beside its shape (TASK-601 A0).

Not a test: it draws a fixed bench of routes from the zone graphs in
data/cache/, offline, and says for each one how much of its length runs on
busy roads without a sidewalk, on ways free of cars or with a sidewalk, and
on lit ways, next to the shape numbers that must not get worse
(docs/tasks/TASK-601.md, «Piano di misura»). It changes nothing in the
engine: what it measures is the engine of now, the baseline W0.

Three steps, each its own process (the Mac freezes under load):

    python tests/measure_quality.py draw --group trento --rows out/W0.jsonl
    python tests/measure_quality.py tags --rows out/W0.jsonl --index out/way_tags.json
    python tests/measure_quality.py report --rows out/W0.jsonl --index out/way_tags.json

`draw` appends one JSON line per case: the shape numbers and the route's
edges as (OSM way ids, metres). `tags` reads the raw Overpass answers OSMnx
kept in data/cache/http/ and writes the tags of the ways the rows use;
`report` adds up the shares. No network anywhere.

Part A2 weighs the candidates against W0: `draw --prefer quiet --weights
0.15,0.05,0.05,0.9,1.25` draws with route_engine.quality's weights and
bounds (W_BUSY, W_FOOT, W_LIT, Q_MIN, Q_MAX) set for that process only, on
graphs that carry the quality tags. The zones cached on the Mac were made
before the engine kept them, and many from answers no longer in http/; so
`zone-tags` reads every raw answer once and keeps the quality tags of every
way, and `draw --zone-tags` adds them to each graph as it is read, as the
engine does when it builds one (the cache files are only read). The ways
no answer holds stay without tags; `draw` says how much of each route that
is. `compare --rows W1.jsonl --base W0t.jsonl` says whether the candidate
passes the plan's thresholds.
"""

from __future__ import annotations

import argparse
import json
import re
import statistics
import subprocess
import sys
import time
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from route_engine import network, quality
from route_engine.geo import LatLon
from route_engine.models import RouteRequest
from route_engine.network import Graph, OsmnxSource
from route_engine.optimizer import (
    DISTANCE_TOLERANCE,
    SIMILARITY_THRESHOLD,
    ShapeNotDrawableError,
    plan_route,
)
from route_engine.route_nodes import RouteNotOnGraphError, nodes_along
from route_engine.whiskers import whisker_share
from route_engine.words import LETTER_DISTANCE_M

# The bench (TASK-601 «Il banco fisso»): name, start, activity, what is
# drawn, distances in metres.
TRENTINO = {
    "trento": (46.0671, 11.1214),
    "levico": (46.0122, 11.2986),
    "caldonazzo": (45.9978, 11.2626),
}
CITIES = {
    "milano": (45.4642, 9.1900),
    "barcellona": (41.3874, 2.1686),
    "parigi": (48.8566, 2.3522),
    "newyork": (40.7411, -73.9897),
}
RUN_SHAPES = ("heart", "circle", "star", "cat", "word:muw")
BIKE_SHAPES = ("heart", "circle", "star")
CITY_SHAPES = ("heart", "circle", "star")


@dataclass(frozen=True)
class Case:
    name: str
    group: str
    start: LatLon
    activity: str
    drawn: str
    distance_m: int


def bench() -> list[Case]:
    """The cases of the plan, 78: a word too long for its distance is left
    out (LETTER_DISTANCE_M a letter), so the word at 5 km in three towns."""
    cases = []

    def add(group: str, place: str, activity: str, drawn: str, d: int) -> None:
        start = TRENTINO.get(place) or CITIES[place]
        word = drawn.removeprefix("word:")
        if drawn.startswith("word:") and d < LETTER_DISTANCE_M * len(word):
            return
        label = drawn.replace("word:", "")
        name = f"{activity}_{label}_{d // 1000}km_{place}"
        cases.append(Case(name, group, start, activity, drawn, d))

    for place in TRENTINO:
        for drawn in RUN_SHAPES:
            for d in (5000, 10000, 15000):
                add(place, place, "running", drawn, d)
    for place in ("trento", "levico"):
        for drawn in BIKE_SHAPES:
            for d in (15000, 25000):
                add("bike", place, "cycling", drawn, d)
    for place in CITIES:
        for drawn in CITY_SHAPES:
            for d in (5000, 10000):
                add("cities", place, "running", drawn, d)
    return cases


GROUPS = ("trento", "levico", "caldonazzo", "bike", "cities")

# --- What a way is (TASK-601 «I numeri della qualità») ---------------------

BUSY = frozenset(
    {
        "trunk",
        "trunk_link",
        "primary",
        "primary_link",
        "secondary",
        "secondary_link",
        "tertiary",
        "tertiary_link",
    }
)
CAR_FREE = frozenset(
    {
        "footway",
        "pedestrian",
        "path",
        "cycleway",
        "living_street",
        "track",
        "steps",
        "bridleway",
        "corridor",
    }
)
SIDEWALK_KEYS = ("sidewalk", "sidewalk:both", "sidewalk:left", "sidewalk:right")
SIDEWALK_YES = frozenset({"yes", "both", "left", "right", "separate"})
LIT_YES = frozenset({"yes", "24/7", "automatic", "interval", "limited"})
LIT_NO = frozenset({"no", "disused"})
URBAN_SPEED = 50.0
_SPEED = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*(mph)?")
_ZONE_SPEED = {"urban": 50.0, "rural": 90.0, "zone30": 30.0, "living_street": 10.0}


def max_speed(tags: Mapping[str, str]) -> float | None:
    """`maxspeed` in km/h: a number, mph turned to km/h, or a zone such as
    IT:urban; None when absent or not understood."""
    raw = tags.get("maxspeed")
    if raw is None:
        return None
    match = _SPEED.match(raw)
    if match:
        speed = float(match.group(1))
        return speed * 1.609344 if match.group(2) else speed
    zone = raw.split(":")[-1].lower()
    return _ZONE_SPEED.get(zone)


def has_sidewalk(tags: Mapping[str, str]) -> bool:
    return any(tags.get(key) in SIDEWALK_YES for key in SIDEWALK_KEYS)


@dataclass(frozen=True)
class Kind:
    """What a way is, for the shares."""

    car: bool  # busy road without a sidewalk
    foot: bool  # free of cars, or with a sidewalk
    lit: bool | None  # None when OSM does not say


def classify(tags: Mapping[str, str]) -> Kind:
    highway = tags.get("highway", "")
    speed = max_speed(tags)
    busy = highway in BUSY or (speed is not None and speed > URBAN_SPEED)
    sidewalk = has_sidewalk(tags)
    lit_tag = tags.get("lit")
    lit = True if lit_tag in LIT_YES else False if lit_tag in LIT_NO else None
    return Kind(
        car=busy and not sidewalk and highway not in CAR_FREE,
        foot=highway in CAR_FREE or sidewalk,
        lit=lit,
    )


def edge_kind(kinds: Sequence[Kind | None]) -> Kind | None:
    """An edge OSMnx joined from several ways: busy if any is, free of cars
    or lit only if all are; None if a way's tags are unknown."""
    if not kinds or any(k is None for k in kinds):
        return None
    known = [k for k in kinds if k is not None]
    lits = {k.lit for k in known}
    return Kind(
        car=any(k.car for k in known),
        foot=all(k.foot for k in known),
        lit=lits.pop() if len(lits) == 1 else None,
    )


def shares(
    edges: Iterable[tuple[Sequence[int], float]], tags: Mapping[int, Mapping[str, str]]
) -> dict[str, float]:
    """Shares of the length of `edges` (way ids, metres): `car`, `foot`,
    `lit`, `lit_unknown` (lit not tagged) and `unknown` (no tags at all)."""
    total = 0.0
    sums = dict.fromkeys(("car", "foot", "lit", "lit_unknown", "unknown"), 0.0)
    for ways, length in edges:
        total += length
        kind = edge_kind([classify(tags[w]) if w in tags else None for w in ways])
        if kind is None:
            sums["unknown"] += length
            sums["lit_unknown"] += length
            continue
        sums["car"] += length * kind.car
        sums["foot"] += length * kind.foot
        sums["lit"] += length * (kind.lit is True)
        sums["lit_unknown"] += length * (kind.lit is None)
    if total <= 0:
        return dict.fromkeys(sums, 0.0)
    return {key: value / total for key, value in sums.items()}


# --- draw ------------------------------------------------------------------


class Recording:
    """A graph loader that keeps every graph it hands out, newest last."""

    def __init__(self, source: OsmnxSource) -> None:
        self.source = source
        self.graphs: list[Graph] = []

    def load(self, bbox: Any) -> Graph:
        graph = self.source.load(bbox)
        self.graphs.append(graph)
        return graph

    def __getattr__(self, name: str) -> Any:
        return getattr(self.source, name)


def way_ids(osmid: Any) -> list[int]:
    """The way ids of an edge: an int, a list, or their text from GraphML."""
    if isinstance(osmid, int):
        return [osmid]
    if isinstance(osmid, (list, tuple)):
        return [int(x) for x in osmid]
    return [int(x) for x in re.findall(r"\d+", str(osmid))]


def route_edges(graphs: Sequence[Graph], points: Sequence[LatLon]) -> list[Any]:
    """[[way ids], metres] of each step of the route, on the first graph,
    newest first, the route follows."""
    for graph in reversed(graphs):
        try:
            nodes = nodes_along(graph, points)
        except RouteNotOnGraphError:
            continue
        out = []
        for u, v in zip(nodes, nodes[1:], strict=False):
            data = graph.get_edge_data(u, v) or graph.get_edge_data(v, u)
            if not data:
                continue
            best = min(data.values(), key=lambda d: float(d["length"]))
            out.append([way_ids(best.get("osmid")), round(float(best["length"]), 1)])
        return out
    return []


def draw_case(
    case: Case, cache_dir: Path, prefer: Sequence[str] = ()
) -> dict[str, Any]:
    loader = Recording(OsmnxSource.for_activity(cache_dir, case.activity))
    if case.drawn.startswith("word:"):
        asked = {"word": case.drawn.removeprefix("word:")}
    else:
        asked = {"shape": case.drawn}
    request = RouteRequest(
        start=case.start,
        distance_m=case.distance_m,
        activity=case.activity,
        **asked,
    )
    row: dict[str, Any] = {"case": case.name, "group": case.group}
    t0 = time.perf_counter()
    try:
        plan = plan_route(request, loader, prefer=prefer)
    except ShapeNotDrawableError as exc:
        return row | {"skipped": f"not drawable: {exc}"}
    except Exception as exc:  # a zone not in the cache, above all
        return row | {"skipped": f"{type(exc).__name__}: {exc}"[:200]}
    seconds = time.perf_counter() - t0
    result = plan.result
    best = plan.search.best if plan.search else None
    return row | {
        "similarity": round(result.similarity, 4),
        "ratio": round(result.distance_m / case.distance_m, 4),
        "good": bool(plan.search.converged) if plan.search else None,
        "whiskers": round(
            whisker_share(result.points, best.shape if best else None), 4
        ),
        "cost": None if best is None else round(float(best.cost), 4),
        "seconds": round(seconds, 1),
        "edges": route_edges(loader.graphs, result.points),
    }


WEIGHTS = ("W_BUSY", "W_FOOT", "W_LIT", "Q_MIN", "Q_MAX")


def set_weights(text: str | None) -> dict[str, float]:
    """quality's weights and bounds from "busy,foot,lit,min,max", for this
    process only; what they are now when `text` is None."""
    if text is not None:
        values = [float(v) for v in text.split(",")]
        if len(values) != len(WEIGHTS):
            raise ValueError(f"--weights wants {len(WEIGHTS)} numbers: {WEIGHTS}")
        for name, value in zip(WEIGHTS, values, strict=True):
            setattr(quality, name, value)
    return {name: getattr(quality, name) for name in WEIGHTS}


def draw(
    group: str,
    rows: Path,
    cache_dir: Path,
    prefer: Sequence[str] = (),
    zone: ZoneTags | None = None,
) -> int:
    done = set()
    if rows.exists():
        done = {json.loads(line)["case"] for line in rows.read_text().splitlines()}
    rows.parent.mkdir(parents=True, exist_ok=True)
    for case in bench():
        if case.group != group or case.name in done:
            continue
        row = draw_case(case, cache_dir, prefer)
        if zone is not None and "edges" in row:
            row["unseen"] = round(zone.unseen_share(row["edges"]), 4)
        with rows.open("a", encoding="utf-8") as out:
            out.write(json.dumps(row) + "\n")
        state = row.get("skipped") or (
            f"{row['similarity']:.2f} {row['ratio']:.2f}x {row['seconds']}s"
        )
        print(f"{case.name:<34} {state}", flush=True)
    return 0


# --- tags ------------------------------------------------------------------

KEPT_TAGS = ("highway", "maxspeed", "lit", *SIDEWALK_KEYS)


def read_rows(rows: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in rows.read_text().splitlines() if line]


def tags(rows: Path, index: Path, http_dir: Path, max_mb: int) -> int:
    """The tags of every way the rows use, from the raw Overpass answers,
    one file at a time; files over `max_mb` are passed over."""
    wanted: set[int] = set()
    for row in read_rows(rows):
        for ways, _ in row.get("edges", []):
            wanted.update(ways)
    found: dict[int, dict[str, str]] = {}
    if index.exists():
        found = {int(k): v for k, v in json.loads(index.read_text()).items()}
    for path in sorted(http_dir.glob("*.json")):
        if not wanted - found.keys():
            break
        if path.stat().st_size > max_mb * 1_000_000:
            continue
        try:
            elements = json.loads(path.read_text()).get("elements", [])
        except (ValueError, AttributeError):
            continue
        for e in elements:
            if e.get("type") == "way" and e.get("id") in wanted:
                t = e.get("tags", {})
                found[e["id"]] = {k: t[k] for k in KEPT_TAGS if k in t}
        del elements
    index.write_text(json.dumps({str(k): v for k, v in sorted(found.items())}))
    print(f"ways wanted {len(wanted)}, found {len(wanted & found.keys())}")
    return 0


def zone_tags(http_dir: Path, out: Path, max_mb: int) -> int:
    """The quality tags (route_engine.quality.QUALITY_TAGS) of every way in
    the raw answers of `http_dir`, and the ids of every way seen, so a way
    without tags can be told from a way not found: one JSON file."""
    found: dict[int, dict[str, str]] = {}
    seen: set[int] = set()
    for path in sorted(http_dir.glob("*.json")):
        if path.stat().st_size > max_mb * 1_000_000:
            continue
        try:
            elements = json.loads(path.read_text()).get("elements", [])
        except (ValueError, AttributeError):
            continue
        for e in elements:
            if e.get("type") != "way" or "id" not in e:
                continue
            seen.add(e["id"])
            t = e.get("tags", {})
            kept = {k: t[k] for k in quality.QUALITY_TAGS if k in t}
            if kept:
                found[e["id"]] = kept
        del elements
    out.write_text(
        json.dumps(
            {
                "tags": {str(k): v for k, v in sorted(found.items())},
                "seen": sorted(seen),
            }
        )
    )
    print(f"ways seen {len(seen)}, with quality tags {len(found)}")
    return 0


class ZoneTags:
    """The tags of `zone_tags`, put on a graph's edges as the engine puts
    them when it builds one: one value, or the list of the different values
    of the ways an edge joins."""

    def __init__(self, path: Path) -> None:
        data = json.loads(path.read_text())
        self.tags = {int(k): v for k, v in data["tags"].items()}
        self.seen = frozenset(data["seen"])

    def put(self, graph: Graph) -> Graph:
        for _, _, data in graph.edges(data=True):
            ways = way_ids(data.get("osmid"))
            for key in quality.QUALITY_TAGS:
                values = sorted(
                    {self.tags[w][key] for w in ways if key in self.tags.get(w, {})}
                )
                if values:
                    data[key] = values[0] if len(values) == 1 else values
        graph.graph[quality.TAGGED] = True
        return graph

    def unseen_share(self, edges: Sequence[Sequence[Any]]) -> float:
        """The share of a route's length on ways no raw answer held."""
        total = sum(length for _, length in edges)
        if total <= 0:
            return 0.0
        unseen = sum(
            length for ways, length in edges if any(w not in self.seen for w in ways)
        )
        return unseen / total


def read_with_tags(zone: ZoneTags) -> None:
    """Every graph the engine reads from the cache, from now on in this
    process, with `zone`'s tags."""
    plain = network.read_graph

    def read(path: Path) -> Graph:
        return zone.put(plain(path))

    network.read_graph = read  # type: ignore[assignment]


# --- report ----------------------------------------------------------------


def quantile(values: Sequence[float], q: float) -> float:
    """The value at `q` of `values`, the nearest rank: no interpolation."""
    ordered = sorted(values)
    if not ordered:
        return float("nan")
    return ordered[min(len(ordered) - 1, max(0, round(q * (len(ordered) - 1))))]


def fits_target(row: Mapping[str, Any]) -> bool:
    """Similarity at least SIMILARITY_THRESHOLD and the distance within
    DISTANCE_TOLERANCE of the target: the plan's «good», whiskers aside."""
    return (
        row["similarity"] >= SIMILARITY_THRESHOLD
        and abs(row["ratio"] - 1) <= DISTANCE_TOLERANCE
    )


def report(rows: Path, index: Path) -> int:
    known = {int(k): v for k, v in json.loads(index.read_text()).items()}
    drawn = [r for r in read_rows(rows) if "skipped" not in r]
    skipped = [r for r in read_rows(rows) if "skipped" in r]
    header = (
        f"{'case':<34} {'sim':>5} {'ratio':>5} {'good':>4} {'wh':>4}"
        f" {'car':>5} {'foot':>5} {'lit':>5} {'lit?':>5} {'unk':>4} {'s':>5}"
    )
    print(header)
    columns: dict[str, list[float]] = {}
    for row in drawn:
        s = shares(row["edges"], known)
        row["shares"] = s
        print(
            f"{row['case']:<34} {row['similarity']:5.2f} {row['ratio']:5.2f}"
            f" {'ok' if row['good'] else 'no':>4} {row['whiskers']:4.0%}"
            f" {s['car']:5.0%} {s['foot']:5.0%} {s['lit']:5.0%}"
            f" {s['lit_unknown']:5.0%} {s['unknown']:4.0%} {row['seconds']:5.1f}"
        )
        for key in ("similarity", "ratio", "whiskers", "seconds", *s):
            columns.setdefault(key, []).append(row[key] if key in row else s[key])
    for row in skipped:
        print(f"{row['case']:<34} skipped: {row['skipped']}")
    fits = [r for r in drawn if fits_target(r)]
    print(
        f"\ncases {len(drawn)} drawn, {len(skipped)} skipped;"
        f" good for the engine {sum(bool(r['good']) for r in drawn)}"
        f" (its search's own test, whiskers included for some shapes);"
        f" similarity ≥ {SIMILARITY_THRESHOLD} and distance within"
        f" {DISTANCE_TOLERANCE:.0%}: {len(fits)}"
    )
    print(f"\n{'all':<12} {'p5':>7} {'median':>7} {'p95':>7}")
    for key, values in columns.items():
        print(
            f"{key:<12} {quantile(values, 0.05):7.3f}"
            f" {statistics.median(values):7.3f} {quantile(values, 0.95):7.3f}"
        )
    print(f"\n{'group':<12} {'n':>3} {'sim':>6} {'car':>6} {'foot':>6} {'lit':>6}")
    for group in GROUPS:
        mine = [r for r in drawn if r["group"] == group]
        if not mine:
            continue
        med = {
            k: statistics.median(
                r["similarity"] if k == "similarity" else r["shares"][k] for r in mine
            )
            for k in ("similarity", "car", "foot", "lit")
        }
        print(
            f"{group:<12} {len(mine):>3} {med['similarity']:6.2f}"
            f" {med['car']:6.0%} {med['foot']:6.0%} {med['lit']:6.0%}"
        )
    return 0


# --- compare ---------------------------------------------------------------

# The plan's thresholds (TASK-601 «I numeri della forma», «Il costo in tempo»).
MAX_MEDIAN_SIMILARITY_DROP = 0.01
MAX_ROUTE_SIMILARITY_DROP = 0.03
MAX_MEDIAN_SECONDS = 1.05
MAX_P95_SECONDS = 1.10


def compare(rows: Path, base: Path, index: Path) -> int:
    """The candidate in `rows` against the baseline in `base`, case by case:
    the shape numbers that must not get worse, the quality shares that
    should get better, the time. Prints PASS or FAIL with the reasons."""
    known = {int(k): v for k, v in json.loads(index.read_text()).items()}
    before = {r["case"]: r for r in read_rows(base) if "skipped" not in r}
    after = {r["case"]: r for r in read_rows(rows) if "skipped" not in r}
    both = [c for c in before if c in after]
    faults: list[str] = []
    lost = [c for c in both if fits_target(before[c]) and not fits_target(after[c])]
    if lost:
        faults.append(f"good → not good: {', '.join(lost)}")
    drop = {c: before[c]["similarity"] - after[c]["similarity"] for c in both}
    median_drop = statistics.median(
        before[c]["similarity"] for c in both
    ) - statistics.median(after[c]["similarity"] for c in both)
    if median_drop > MAX_MEDIAN_SIMILARITY_DROP:
        faults.append(f"median similarity {-median_drop:+.3f}")
    worse = sorted(
        (c for c in both if drop[c] > MAX_ROUTE_SIMILARITY_DROP), key=drop.get
    )
    if worse:
        faults.append(
            "similarity down more than "
            f"{MAX_ROUTE_SIMILARITY_DROP}: "
            + ", ".join(f"{c} {-drop[c]:+.2f}" for c in worse)
        )
    ratio = [after[c]["seconds"] / max(before[c]["seconds"], 0.1) for c in both]
    if statistics.median(ratio) > MAX_MEDIAN_SECONDS:
        faults.append(f"time median ×{statistics.median(ratio):.2f}")
    if quantile(ratio, 0.95) > MAX_P95_SECONDS:
        faults.append(f"time p95 ×{quantile(ratio, 0.95):.2f}")
    print(f"{'case':<34} {'sim':>11} {'car':>11} {'foot':>11} {'lit':>11}")
    shares_of = {
        c: (shares(before[c]["edges"], known), shares(after[c]["edges"], known))
        for c in both
    }
    for c in both:
        (b, a), sb, sa = shares_of[c], before[c], after[c]
        print(
            f"{c:<34} {sb['similarity']:5.2f}→{sa['similarity']:4.2f}"
            f" {b['car']:5.0%}→{a['car']:4.0%} {b['foot']:5.0%}→{a['foot']:4.0%}"
            f" {b['lit']:5.0%}→{a['lit']:4.0%}"
        )
    print(f"\n{'group':<12} {'n':>3} {'sim':>11} {'car':>11} {'foot':>11} {'lit':>11}")
    for group in (*GROUPS, "all"):
        mine = [c for c in both if group == "all" or before[c]["group"] == group]
        if not mine:
            continue

        def med(key: str, side: int, cases: list[str] = mine) -> float:
            if key == "similarity":
                rows_of = before if side == 0 else after
                return statistics.median(rows_of[c]["similarity"] for c in cases)
            return statistics.median(shares_of[c][side][key] for c in cases)

        print(
            f"{group:<12} {len(mine):>3}"
            f" {med('similarity', 0):5.2f}→{med('similarity', 1):4.2f}"
            + "".join(
                f" {med(k, 0):5.0%}→{med(k, 1):4.0%}" for k in ("car", "foot", "lit")
            )
        )
    busy = [c for c in both if shares_of[c][0]["car"] > 0.05]
    if busy:
        cut = statistics.median(
            1 - shares_of[c][1]["car"] / shares_of[c][0]["car"] for c in busy
        )
        print(f"\ncar share cut where W0 > 5 % ({len(busy)} routes): median {cut:.0%}")
    print(
        f"time ×{statistics.median(ratio):.2f} median, ×{quantile(ratio, 0.95):.2f} p95"
    )
    print("\nFAIL\n- " + "\n- ".join(faults) if faults else "\nPASS")
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "step", choices=("draw", "tags", "zone-tags", "report", "compare", "list")
    )
    parser.add_argument("--group", choices=GROUPS)
    parser.add_argument("--rows", type=Path, default=Path("out/W0.jsonl"))
    parser.add_argument("--index", type=Path, default=Path("out/way_tags.json"))
    parser.add_argument("--cache-dir", type=Path, default=Path("../../data/cache"))
    parser.add_argument("--max-mb", type=int, default=100)
    parser.add_argument("--prefer", default="", help="quiet, lit or quiet,lit")
    parser.add_argument("--weights", help=",".join(WEIGHTS))
    parser.add_argument("--base", type=Path, help="the baseline rows, to compare")
    parser.add_argument(
        "--zone-tags", type=Path, help="the file of zone-tags: graphs with tags"
    )
    args = parser.parse_args(argv)
    if args.step == "list":
        for case in bench():
            print(case.group, case.name)
        return 0
    if args.step == "draw":
        if args.group is None:
            parser.error("draw needs --group")
        commit = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True
        ).stdout.strip()
        prefer = tuple(p for p in args.prefer.split(",") if p)
        weights = set_weights(args.weights)
        print(f"engine at {commit or '?'}; prefer {prefer}; {weights}", flush=True)
        zone = None if args.zone_tags is None else ZoneTags(args.zone_tags)
        if zone is not None:
            read_with_tags(zone)
        return draw(args.group, args.rows, args.cache_dir, prefer, zone)
    if args.step == "zone-tags":
        if args.zone_tags is None:
            parser.error("zone-tags needs --zone-tags, the file to write")
        return zone_tags(args.cache_dir / "http", args.zone_tags, args.max_mb)
    if args.step == "tags":
        return tags(args.rows, args.index, args.cache_dir / "http", args.max_mb)
    if args.step == "compare":
        if args.base is None:
            parser.error("compare needs --base")
        return compare(args.rows, args.base, args.index)
    return report(args.rows, args.index)


if __name__ == "__main__":
    sys.exit(main())
