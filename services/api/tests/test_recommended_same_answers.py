"""The catalogue answers the same bytes however it keeps its points (TASK-554).

A catalogue made here from a fixed seed (long lines with every decimal, words
in pieces, rides, a shape no longer proposed) is asked what the app asks:
GET /recommended-routes, GET /recommended-routes/{id} and GET /catalog, and
the cards of the «Recommended» row (best_routes.listed). The hashes below
were written with the code of main before the points moved to numpy
(32e44779): a change in a single decimal of any answer changes them."""

from __future__ import annotations

import hashlib
import json
import random
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient
from route_engine.network import FileSource

from shaperoute_api.app import create_app
from shaperoute_api.best_routes import near
from shaperoute_api.recommended import RecommendedCatalog, listed, parse_city

HERE = Path(__file__).parent
SEED = 554
CITIES = {"trento": (46.067, 11.1215), "bolzano": (46.4983, 11.3548)}
ASKED_FROM = [(46.07, 11.12), (46.5, 11.35), (45.0, 9.0)]


def _line(rng: random.Random, start: tuple[float, float], n: int) -> list[Any]:
    lat, lon = start
    line = []
    for _ in range(n):
        lat += (rng.random() - 0.5) * 3e-4
        lon += (rng.random() - 0.5) * 3e-4
        line.append([lat, lon])
    return line


def _city(rng: random.Random, city: str, centre: tuple[float, float]) -> Any:
    routes: list[dict[str, Any]] = []
    shapes = ["heart", "star", "circle", "medal"]
    for i in range(14):
        start = (
            centre[0] + (rng.random() - 0.5) * 0.08,
            centre[1] + (rng.random() - 0.5) * 0.08,
        )
        n = rng.choice([2, 40, 64, 65, 300, 1000])
        route: dict[str, Any] = {
            "distance_m": rng.choice([3000, 5000, 10000]),
            "route_m": rng.randint(2900, 10500),
            "similarity": round(rng.random(), 4),
            "points": _line(rng, start, n),
        }
        if i % 5 == 4 and n >= 40:
            route["word"] = "ciao"
            route["style"] = "block"
            third = n // 3
            route["walks"] = [[third, third + 3], [2 * third, 2 * third + 2]]
        else:
            route["shape"] = shapes[i % len(shapes)]
        if i % 3 == 2:
            route["rotation_deg"] = round((rng.random() - 0.5) * 300, 1)
        if i % 4 == 3:
            route["activity"] = "cycling"
        routes.append(route)
    return {"city": city, "license": "ODbL", "routes": routes}


def _catalog() -> RecommendedCatalog:
    rng = random.Random(SEED)
    routes = []
    for city, centre in CITIES.items():
        routes += parse_city(_city(rng, city, centre))
    return RecommendedCatalog(routes)


def _sha(parts: list[str]) -> str:
    return hashlib.sha256("\n".join(parts).encode()).hexdigest()


def _answers() -> dict[str, str]:
    catalog = _catalog()
    api = TestClient(create_app(FileSource(HERE), recommended=catalog))
    lists, pages, wholes, cards = [], [], [], []
    for lat, lon in ASKED_FROM:
        for activity in (None, "cycling"):
            query: dict[str, Any] = {"lat": lat, "lon": lon, "radius_m": 50_000}
            if activity:
                query["activity"] = activity
            answer = api.get("/recommended-routes", params=query)
            assert answer.status_code == 200, answer.text
            lists.append(answer.text)
            for offset, limit in ((0, 7), (7, 7), (14, 200)):
                paged = {"lat": lat, "lon": lon, "offset": offset, "limit": limit}
                if activity:
                    paged["activity"] = activity
                answer = api.get("/catalog", params=paged)
                assert answer.status_code == 200, answer.text
                pages.append(answer.text)
        for route, away in near(catalog, (lat, lon), 50_000):
            cards.append(listed(route, away).model_dump_json())
    every = [*catalog.routes, *catalog.others, *catalog.hidden]
    for route_id in sorted(every):
        answer = api.get(f"/recommended-routes/{route_id}")
        assert answer.status_code == 200, answer.text
        wholes.append(answer.text)
    return {
        "lists": _sha(lists),
        "pages": _sha(pages),
        "wholes": _sha(wholes),
        "cards": _sha(cards),
        "counts": json.dumps([len(lists), len(pages), len(wholes), len(cards)]),
    }


WRITTEN_ON_MAIN = {
    "lists": "574ace2a0c1a2ad20fe918486465f6eaecdc50824c7fd2f6f17b402a17d09f5b",
    "pages": "fdfb4dde8de9cf3ea64b8260fcbf376d407a5d8ab9dfe64245d87adc0239a9f6",
    "wholes": "8f1501dc165982c90933f86934b32a05096b6aa5cdca474fd5966da53e4a20f1",
    "cards": "d3ac3583dad6ca0aa08edd820e1d528ea91fd71cbd191217c72f8137fbba5554",
    "counts": "[6, 18, 28, 27]",
}


def test_every_answer_is_the_one_of_before() -> None:
    assert _answers() == WRITTEN_ON_MAIN
