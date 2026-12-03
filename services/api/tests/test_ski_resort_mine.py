"""A resort as the asker skied it (TASK-549 part B, ADR-0433): GET
/ski-resorts/{id}/mine gives the asker's own days there and how many of the
resort's named pistes and lifts they used, from the ski tiles.

The resort is «Test Valley» of the sample (aaa1, box 46.5–46.6 N,
11.7–11.8 E); its lines are written as tiles in a temporary folder. The
days are the 5.1 km of the bests' tests (test_personal_bests.py).
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_personal_bests import (
    FAST_HASHER,
    FIXTURES,
    KEYS,
    WallClock,
    database,  # noqa: F401  (the fixture of the bests' tests)
    five_k,
    saved,
    signed_up,
)
from test_resort_weather import Clock, FakeMet
from test_ski_day_parts import DESCENT, LIFT
from test_ski_resorts_api import NOW, _resorts
from test_ski_season import FASTER

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.resort_weather import ResortWeather
from shaperoute_api.ski_extract import SkiLine, write_tiles
from shaperoute_api.ski_resort_mine import (
    MAX_MISSING,
    SkiResortMineBody,
    grown,
    mine_of,
    names_body,
    resort_lines,
    used_names,
)
from shaperoute_api.ski_resorts import save_resorts
from shaperoute_api.ski_resorts_api import install_ski_resorts

SEASON = {"from": "2026-11-01", "to": "2027-04-30"}


def _line(
    ident: int, kind: str, name: str | None, lat: float, lon: float, kind_type: str = ""
) -> SkiLine:
    """A line of three points going north from (lat, lon)."""
    points = ((lat, lon), (lat + 0.002, lon), (lat + 0.004, lon))
    return SkiLine(ident, kind, kind_type, name, points)  # type: ignore[arg-type]


# Inside Test Valley: two named lifts, «Rossa» in two ways, «Nera», and a
# piste without a name. Outside its box, in the same tile: «Fuori».
LINES = [
    _line(1, "lift", "Seggiovia Uno", 46.52, 11.72, "chair_lift"),
    _line(2, "lift", "Skilift Due", 46.55, 11.78, "t-bar"),
    _line(3, "piste", "Rossa", 46.53, 11.73, "intermediate"),
    _line(4, "piste", "Rossa", 46.536, 11.73, "intermediate"),
    _line(5, "piste", "Nera", 46.57, 11.75, "advanced"),
    _line(6, "piste", None, 46.58, 11.76, "easy"),
    _line(7, "piste", "Fuori", 46.70, 11.75, "easy"),
]
NAMES = {
    "lifts": [{"name": "Seggiovia Uno", "type": "chair_lift", "times": 3}],
    "pistes": [
        {"name": "Rossa", "type": "intermediate", "times": 2},
        {"name": "Altrove", "type": "easy", "times": 1},
    ],
}


def test_the_resorts_lines_are_those_inside_its_box(tmp_path: Path) -> None:
    write_tiles(LINES, tmp_path)
    resort = next(r for r in _resorts() if r.id == "aaa1")
    found = resort_lines(tmp_path, resort)
    assert sorted(line.id for line in found) == [1, 2, 3, 4, 5, 6]
    assert resort_lines(None, resort) == []
    assert grown((1.0, 2.0, 3.0, 4.0)) == (0.998, 1.998, 3.002, 4.002)


def test_the_names_used_and_those_left() -> None:
    used = used_names([{"ski_names": NAMES}, {"ski_names": None}, {}])
    assert used == {"lift": {"Seggiovia Uno"}, "piste": {"Rossa", "Altrove"}}
    body = names_body({"Rossa", "Nera", "bianca"}, used["piste"])
    # A name used elsewhere does not count here; the left by name.
    assert (body.done, body.total, body.missing) == (1, 3, ["bianca", "Nera"])
    many = names_body({f"Pista {n:03}" for n in range(80)}, set())
    assert len(many.missing) == MAX_MISSING


def test_the_sums_of_the_days_there() -> None:
    resort = next(r for r in _resorts() if r.id == "aaa1")
    rows: list[dict[str, Any]] = [
        {"stats": {"ski_parts": [LIFT, DESCENT]}, "ski_names": NAMES},
        {"stats": {"ski_parts": [LIFT, FASTER]}, "ski_names": None},
        {"stats": None, "ski_names": None},
    ]
    body = mine_of(resort, None, None, rows, LINES[:6])
    assert (body.days, body.days_with_parts) == (3, 2)
    assert body.vertical_m == 698.5
    assert (body.descents, body.lifts) == (2, 2)
    assert body.covered
    assert (body.pistes.done, body.pistes.total) == (1, 2)
    assert body.pistes.missing == ["Nera"]
    assert (body.lift_names.done, body.lift_names.total) == (1, 2)
    assert body.lift_names.missing == ["Skilift Due"]
    bare = mine_of(resort, None, None, rows, [])
    assert not bare.covered
    assert (bare.pistes.total, bare.lift_names.total) == (0, 0)


def resort_client(database: Database, cache_dir: Path) -> TestClient:  # noqa: F811
    """The resorts of the sample, with the ski tiles in `cache_dir`."""
    with database.connect() as conn:
        save_resorts(conn, _resorts(), NOW)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=WallClock(), hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    install_ski_resorts(app, ResortWeather(FakeMet(), now=Clock()), cache_dir)
    return TestClient(app)


def at_resort(
    database: Database,  # noqa: F811
    key: str,
    resort_id: str,
    parts: list[dict[str, Any]] | None = None,
    names: dict[str, Any] | None = None,
) -> None:
    """The day `key` at the resort, with its parts and names."""
    with database.connect() as conn:
        conn.execute(
            "UPDATE runs SET ski_resort_id = %s, ski_names = %s::jsonb WHERE key = %s",
            (resort_id, None if names is None else json.dumps(names), key),
        )
        if parts is not None:
            conn.execute(
                "INSERT INTO run_stats (run_id, stats, updated_at)"
                " SELECT id, %s::jsonb, %s FROM runs WHERE key = %s",
                (json.dumps({"ski_parts": parts}), datetime.now(UTC), key),
            )


@pytest.fixture
def client(database: Database, tmp_path: Path) -> TestClient:  # noqa: F811
    write_tiles(LINES, tmp_path)
    return resort_client(database, tmp_path)


def test_ones_own_days_at_the_resort_in_the_days_asked_or_all(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="skiing"))
    at_resort(database, KEYS[0], "aaa1", [LIFT, DESCENT], NAMES)
    saved(client, me, KEYS[1], five_k(30, day=2, activity="skiing"))
    at_resort(database, KEYS[1], "bbb2")
    saved(client, other, "d4e5f60718293a4b", five_k(30, day=1, activity="skiing"))
    at_resort(database, "d4e5f60718293a4b", "aaa1", [LIFT, FASTER])
    answer = client.get("/ski-resorts/aaa1/mine", params=SEASON, headers=me)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert (body["from"], body["to"]) == ("2026-11-01", "2027-04-30")
    assert (body["days"], body["vertical_m"], body["descents"]) == (1, 398.5, 1)
    assert body["covered"] is True
    assert body["pistes"] == {"done": 1, "total": 2, "missing": ["Nera"]}
    assert body["lift_names"]["missing"] == ["Skilift Due"]
    every = client.get("/ski-resorts/aaa1/mine", headers=me).json()
    assert (every["from"], every["days"]) == (None, 1)
    before = {"from": "2026-10-01", "to": "2026-10-31"}
    empty = client.get("/ski-resorts/aaa1/mine", params=before, headers=me).json()
    assert (empty["days"], empty["pistes"]["done"]) == (0, 0)


def test_mine_needs_an_account_a_resort_and_both_days(
    client: TestClient,
) -> None:
    me = signed_up(client, 1)
    assert client.get("/ski-resorts/aaa1/mine").status_code == 401
    assert client.get("/ski-resorts/nope/mine", headers=me).status_code == 404
    half = client.get(
        "/ski-resorts/aaa1/mine", params={"from": "2026-11-01"}, headers=me
    )
    assert half.status_code == 422


def test_the_example_is_the_body() -> None:
    example = json.loads((FIXTURES / "ski-resort-mine.json").read_text("utf-8"))
    body = SkiResortMineBody.model_validate(
        {**example, "from_day": example["from"], "to_day": example["to"]}
    )
    assert body.model_dump(mode="json", by_alias=True) == example
