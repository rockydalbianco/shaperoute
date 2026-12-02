"""The routes of the whisker bench (TASK-447, ADR-0368), as the app gets
them: plan_nearby in one process, on the zones of a cache directory, never
downloading. One JSON line a request: the first route and its alternatives,
their length, similarity and whiskers (whiskers.py), and the seconds.

    cd services/route-engine
    python tests/measure_whiskers.py --cache ../../data/cache > after.jsonl

Run it on the checkout before a change and on the one after, one at a
time and with the machine quiet, and compare the lines; an engine without
whiskers.py (before TASK-447) gives no whiskers (null).
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from route_engine.models import RouteRequest  # noqa: E402
from route_engine.nearby_starts import ShapeJob, plan_nearby  # noqa: E402
from route_engine.network import BBox, Graph, OsmnxSource  # noqa: E402
from route_engine.optimizer import Plan  # noqa: E402

try:
    from route_engine.whiskers import whisker_share
except ImportError:  # an engine of before TASK-447
    whisker_share = None  # type: ignore[assignment]

TRENTO_DUOMO = (46.0679, 11.1211)  # the try-out of 2026-11-11
TRENTO = (46.0671, 11.1214)
LEVICO = (46.0122, 11.2986)
CALDONAZZO = (45.9934, 11.2580)
# (shape, metres, start): the heart of the try-out, then the seven shapes
# that weigh their whiskers in town and in the country, and a cat, which
# does not.
REQUESTS = [
    ("heart", 5000, TRENTO_DUOMO),
    ("heart", 10000, TRENTO),
    ("star", 5000, TRENTO),
    ("circle", 5000, TRENTO),
    ("heart", 8000, LEVICO),
    ("star", 5000, LEVICO),
    ("heart", 10000, CALDONAZZO),
    ("moon", 8000, LEVICO),
    ("butterfly", 8000, TRENTO),
    ("horse", 10000, LEVICO),
    ("snail", 8000, TRENTO),
    ("cat", 5000, TRENTO),
]


class CachedOnly:
    """The zones of the cache; a zone not there stops the bench."""

    def __init__(self, cache: Path) -> None:
        self.source = OsmnxSource(cache)

    def load(self, bbox: BBox) -> Graph:
        if not self.source.is_cached(bbox):
            raise SystemExit(f"not in the cache: {bbox}")
        return self.source.load(bbox)


def _row(plan: Plan) -> dict[str, float | None]:
    result = plan.result
    shape = None if plan.search is None else list(plan.search.best.shape)
    whiskers = None
    if whisker_share is not None:
        whiskers = round(whisker_share(result.points, shape), 3)
    return {
        "km": round(result.distance_m / 1000, 2),
        "similarity": round(result.similarity, 3),
        "whiskers": whiskers,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--cache", type=Path, default=Path("data/cache"))
    args = parser.parse_args()
    source = CachedOnly(args.cache)
    for shape, metres, start in REQUESTS:
        request = RouteRequest(start=start, distance_m=metres, shape=shape)
        began = time.perf_counter()
        job = ShapeJob.of_request(request)
        found = plan_nearby(job, start, source, processes=False)
        seconds = time.perf_counter() - began
        line = {
            "request": f"{shape} {metres} {start[0]},{start[1]}",
            "seconds": round(seconds, 1),
            "first": _row(found.plan),
            "others": [_row(p) for p in found.plan.alternatives],
        }
        print(json.dumps(line), flush=True)


if __name__ == "__main__":
    main()
