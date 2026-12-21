"""The ski tiles read once, and only the parts of a day's stats (TASK-555
part B).

A tile read again while its file is the same comes from memory; a tile
written again, or changed under it, is read again; at most MAX_TILES are
kept. The ski queries read `PARTS_COLUMN` instead of the whole run_stats,
and stored_parts finds in it the parts it found in the whole.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import pytest
from psycopg.types.json import Jsonb
from test_personal_bests import database  # noqa: F401  (the bests' fixture)
from test_ski_extract import AREA_BOX, lines_of_area

import shaperoute_api.ski_extract as ski_extract
from shaperoute_api.db import Database
from shaperoute_api.ski_day_parts import stored_parts
from shaperoute_api.ski_extract import (
    MAX_TILES,
    SkiLine,
    read_lines,
    read_tile,
    tile_path,
    tiles_of_box,
    write_tiles,
)
from shaperoute_api.ski_season import PARTS_COLUMN


@pytest.fixture
def parsed(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """How many times a tile file was parsed."""
    count = [0]
    loads = json.loads

    def counted(text: str) -> Any:
        count[0] += 1
        return loads(text)

    monkeypatch.setattr(ski_extract.json, "loads", counted)
    return count


def _first_tile(cache_dir: Path) -> Path:
    return tile_path(cache_dir, next(iter(tiles_of_box(AREA_BOX))))


def test_a_tile_read_again_comes_from_memory(tmp_path: Path, parsed: list[int]) -> None:
    write_tiles(lines_of_area(), tmp_path)
    first = read_lines(tmp_path, AREA_BOX)
    after_first = parsed[0]
    assert read_lines(tmp_path, AREA_BOX) == first
    assert parsed[0] == after_first


def test_each_caller_gets_its_own_list(tmp_path: Path) -> None:
    write_tiles(lines_of_area(), tmp_path)
    mine = read_tile(_first_tile(tmp_path))
    assert mine
    mine.clear()
    assert read_tile(_first_tile(tmp_path)) != []


def test_a_tile_written_again_is_read_again(tmp_path: Path) -> None:
    write_tiles(lines_of_area(), tmp_path)
    assert all(line.name != "Renamed" for line in read_lines(tmp_path, AREA_BOX))
    first = lines_of_area()[0]
    renamed = SkiLine(first.id, first.kind, first.type, "Renamed", first.points)
    write_tiles([renamed], tmp_path)
    names = {line.id: line.name for line in read_lines(tmp_path, AREA_BOX)}
    assert names[first.id] == "Renamed"


def test_a_tile_changed_by_another_process_is_read_again(tmp_path: Path) -> None:
    write_tiles(lines_of_area(), tmp_path)
    path = _first_tile(tmp_path)
    assert read_tile(path)
    body = json.loads(path.read_text(encoding="utf-8"))
    body["lines"] = []
    seen = path.stat()
    path.write_text(json.dumps(body), encoding="utf-8")
    # The mtime moves on, as another process writing it moves it.
    os.utime(path, ns=(seen.st_atime_ns, seen.st_mtime_ns + 1_000_000_000))
    assert read_tile(path) == []


def test_a_tile_gone_is_no_lines(tmp_path: Path) -> None:
    write_tiles(lines_of_area(), tmp_path)
    path = _first_tile(tmp_path)
    assert read_tile(path)
    path.unlink()
    assert read_tile(path) == []


def test_at_most_max_tiles_are_kept(tmp_path: Path) -> None:
    for n in range(MAX_TILES + 3):
        path = tile_path(tmp_path, (n, n))
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"version": 1, "lines": []}), encoding="utf-8")
        assert read_tile(path) == []
    assert len(ski_extract._tiles) <= MAX_TILES
    assert tile_path(tmp_path, (0, 0)) not in ski_extract._tiles


PART = {
    "kind": "descent",
    "n": 1,
    "moving_s": 280.0,
    "metres": 1200.0,
    "height_m": 310.0,
    "top_mps": 17.0,
    "start_s": 0,
    "end_s": 300,
}


@pytest.mark.parametrize(
    "stats",
    [
        None,
        {},
        {"splits": [{"km": 1}]},
        {"ski_parts": None, "ski_descents": None},
        {"ski_parts": [PART, PART], "splits": [{"km": 1}], "profile": [1, 2, 3]},
        {"ski_parts": "not a list"},
    ],
)
def test_the_parts_column_gives_the_parts_the_whole_gave(
    database: Database, stats: dict[str, Any] | None  # noqa: F811
) -> None:
    with database.connect() as conn:
        row = conn.execute(
            f"SELECT {PARTS_COLUMN} FROM (SELECT %s::jsonb AS stats) rs",
            (None if stats is None else Jsonb(stats),),
        ).fetchone()
    assert row is not None
    assert stored_parts(row["stats"]) == stored_parts(stats)
    if stats is not None and isinstance(stats.get("ski_parts"), list):
        assert len(stored_parts(row["stats"])) == 2
