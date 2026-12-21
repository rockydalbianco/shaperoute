"""The pistes and lifts of a resort for its map (TASK-549 part B, ADR-0433):
GET /ski-resorts/{id}/lines gives the lines of the ski tiles inside the
resort's box, `done` when one of the asker's days there used that name.
The resort and the lines are those of test_ski_resort_mine.py.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from test_personal_bests import (
    FIXTURES,
    KEYS,
    database,  # noqa: F401  (the fixture of the bests' tests)
    five_k,
    saved,
    signed_up,
)
from test_ski_resort_mine import LINES, NAMES, at_resort, resort_client

from shaperoute_api.db import Database
from shaperoute_api.ski_extract import write_tiles
from shaperoute_api.ski_resort_lines import (
    DECIMALS,
    MAX_POINTS,
    SkiResortLinesBody,
    lines_body,
    thinned,
)


def test_a_long_line_is_thinned_its_ends_kept() -> None:
    points = [(46.5 + n * 1e-5, 11.7) for n in range(1000)]
    thin = thinned(points)
    assert len(thin) == MAX_POINTS
    assert thin[0] == (46.5, 11.7)
    assert thin[-1] == (round(points[-1][0], DECIMALS), 11.7)
    assert thinned(points[:3]) == [(46.5, 11.7), (46.50001, 11.7), (46.50002, 11.7)]


def test_done_by_name_and_kind() -> None:
    body = lines_body("aaa1", LINES[:6], {"lift": {"Rossa"}, "piste": {"Rossa"}})
    done = {line.id: line.done for line in body.lines}
    # «Rossa» is a piste: a lift of that name would not be it.
    assert done == {1: False, 2: False, 3: True, 4: True, 5: False, 6: False}
    assert body.covered
    assert not lines_body("aaa1", [], {"lift": set(), "piste": set()}).covered


@pytest.fixture
def client(database: Database, tmp_path: Path) -> TestClient:  # noqa: F811
    write_tiles(LINES, tmp_path)
    return resort_client(database, tmp_path)


def test_the_lines_of_the_resort_with_what_one_skied(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="skiing"))
    at_resort(database, KEYS[0], "aaa1", names=NAMES)
    answer = client.get("/ski-resorts/aaa1/lines", headers=me)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert body["covered"] is True
    lines = {line["id"]: line for line in body["lines"]}
    assert sorted(lines) == [1, 2, 3, 4, 5, 6]
    assert [i for i, line in lines.items() if line["done"]] == [1, 3, 4]
    assert lines[1]["kind"] == "lift"
    assert lines[1]["type"] == "chair_lift"
    assert lines[1]["points"][0] == [46.52, 11.72]
    # Another resort, without tiles there: nothing, and not covered.
    far = client.get("/ski-resorts/ccc3/lines", headers=me).json()
    assert (far["covered"], far["lines"]) == (False, [])
    assert client.get("/ski-resorts/aaa1/lines").status_code == 401
    assert client.get("/ski-resorts/nope/lines", headers=me).status_code == 404


def test_without_tiles_no_lines(
    database: Database, tmp_path: Path  # noqa: F811
) -> None:
    client = resort_client(database, tmp_path / "none")
    me = signed_up(client, 1)
    body = client.get("/ski-resorts/aaa1/lines", headers=me).json()
    assert (body["covered"], body["lines"]) == (False, [])


def test_the_example_is_the_body() -> None:
    example = json.loads((FIXTURES / "ski-resort-lines.json").read_text("utf-8"))
    body = SkiResortLinesBody.model_validate(example)
    assert body.model_dump(mode="json") == example
    assert any(line.done for line in body.lines)
