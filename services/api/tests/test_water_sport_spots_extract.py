"""The spots of the sports on the water of an OpenStreetMap extract (TASK-533
part E, ADR-0428 clarification E): what is kept of made-up spots, and the
command that writes them.

No network, no osmium: the extract is the hand-written OSM XML of
fixtures/water_sport_spots.osm.xml (not `.osm`, which git leaves out).
"""

from __future__ import annotations

import shutil
import subprocess
from datetime import UTC, datetime
from pathlib import Path

import pytest
from test_personal_bests import database  # noqa: F401  (the bests' fixture)

from shaperoute_api.db import DATABASE_VARIABLE, Database
from shaperoute_api.water_extract import read_osm_xml
from shaperoute_api.water_sport_spots import Spot
from shaperoute_api.water_sport_spots_extract import (
    kind_of,
    main,
    osmium_cat_args,
    place_of,
    sports_of,
    spot_sports,
    water_sport_spots,
)

SPOTS = Path(__file__).parent / "fixtures/water_sport_spots.osm.xml"
FIRST = datetime(2026, 12, 5, 8, 0, tzinfo=UTC)
LATER = datetime(2026, 12, 12, 8, 0, tzinfo=UTC)


def _by_key() -> dict[tuple[str, int], Spot]:
    return {(s.osm_type, s.osm_id): s for s in water_sport_spots(read_osm_xml(SPOTS))}


def test_the_sports_of_the_sport_tag() -> None:
    assert sports_of({"sport": "surfing"}) == ("surfing",)
    # In WATER_SPORTS' order, each once, any case, «;» or «,» between.
    assert sports_of({"sport": "Surfing;sailing, windsurfing;sailing"}) == (
        "sailing",
        "windsurfing",
        "surfing",
    )
    assert sports_of({"sport": "kitesurfing ; tennis"}) == ("kitesurfing",)
    assert sports_of({"sport": "swimming"}) == ()
    assert sports_of({}) == ()


def test_clubs_and_marinas_are_sailing_s() -> None:
    assert kind_of({"club": "sailing"}) == "club"
    assert kind_of({"leisure": "marina", "sport": "surfing"}) == "marina"
    assert kind_of({"sport": "windsurfing"}) == "spot"
    assert kind_of({"sport": "tennis"}) is None
    assert kind_of({"club": "sport", "leisure": "park"}) is None
    assert spot_sports({"leisure": "marina"}, "marina") == ("sailing",)
    assert spot_sports({"club": "sailing", "sport": "windsurfing"}, "club") == (
        "sailing",
        "windsurfing",
    )
    assert spot_sports({"sport": "surfing"}, "spot") == ("surfing",)


def test_the_place_from_addr_city_else_is_in() -> None:
    assert place_of({"addr:city": " Torbole ", "is_in": "Riva"}) == "Torbole"
    assert place_of({"is_in": "Torbole, Trentino, Italy"}) == "Torbole"
    assert place_of({"is_in": "Tarifa;Cádiz"}) == "Tarifa"
    assert place_of({"is_in": " , Italy"}) is None
    assert place_of({}) is None
    assert place_of({"addr:city": "x" * 200}) == "x" * 120


def test_what_is_kept_of_the_extract() -> None:
    spots = _by_key()
    assert sorted(spots) == [
        ("node", 1),
        ("node", 2),
        ("node", 3),
        ("node", 4),
        ("way", 100),
    ]
    assert spots["node", 1] == Spot(
        "node",
        1,
        "spot",
        ("sailing", "windsurfing"),
        (46.0671, 11.1214),
        name="Spiaggia Prova",
        place="Lago Prova",
    )
    assert spots["node", 2].place == "Borgo Prova"
    assert (spots["node", 3].name, spots["node", 3].place) == (None, None)
    assert spots["node", 4].kind == "club"
    assert spots["node", 4].sports == ("sailing", "windsurfing")
    marina = spots["way", 100]
    assert (marina.kind, marina.sports, marina.name) == (
        "marina",
        ("sailing",),
        "Porto Prova",
    )
    # The middle of its four corners, the closing node counted once.
    assert marina.point == pytest.approx((46.51, 11.51))


def test_osmium_only_turns_the_extract_into_xml(tmp_path: Path) -> None:
    pbf, out = tmp_path / "italy.osm.pbf", tmp_path / "italy.osm"
    assert osmium_cat_args(pbf, out) == [
        "osmium",
        "cat",
        "--overwrite",
        "--output",
        str(out),
        str(pbf),
    ]


def _rows(database: Database) -> list[tuple[str, int]]:  # noqa: F811
    with database.connect() as conn:
        rows = conn.execute("SELECT osm_type, osm_id FROM water_sport_spots").fetchall()
    return sorted((r["osm_type"], r["osm_id"]) for r in rows)


def _ids(database: Database) -> dict[tuple[str, int], int]:  # noqa: F811
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT id, osm_type, osm_id FROM water_sport_spots"
        ).fetchall()
    return {(r["osm_type"], r["osm_id"]): r["id"] for r in rows}


def test_the_command_writes_again_keeps_the_ids_and_a_clean_run_removes(
    database: Database,  # noqa: F811
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert main(["--osm", str(SPOTS)], database=database, now=FIRST) == 0
    out = capsys.readouterr().out
    assert "Saved 5 water sport spots: 3 spots, 1 clubs, 1 marinas; removed 0" in out
    first = _ids(database)
    assert sorted(first) == sorted(_by_key())

    # OSM drops the surf spot and renames the beach: the same id, the new name.
    smaller = tmp_path / "smaller.osm.xml"
    text = SPOTS.read_text(encoding="utf-8")
    start = text.index("  <!-- A surf spot, no name")
    end = text.index("  <!-- A sailing club")
    smaller.write_text(
        (text[:start] + text[end:]).replace("Spiaggia   Prova", "Spiaggia Nuova"),
        encoding="utf-8",
    )
    assert main(["--osm", str(smaller)], database=database, now=LATER) == 0
    assert "removed 0" in capsys.readouterr().out
    assert _ids(database) == first

    assert main(["--osm", str(smaller), "--clean"], database=database, now=LATER) == 0
    assert "Saved 4 water sport spots: 2 spots, 1 clubs, 1 marinas; removed 1" in (
        capsys.readouterr().out
    )
    assert _ids(database) == {k: v for k, v in first.items() if k != ("node", 3)}
    with database.connect() as conn:
        row = conn.execute(
            "SELECT name FROM water_sport_spots WHERE osm_type = 'node' AND osm_id = 1"
        ).fetchone()
    assert row is not None and row["name"] == "Spiaggia Nuova"


def test_a_failing_osmium_writes_nothing(
    database: Database,  # noqa: F811
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    def broken(args: list[str]) -> None:
        raise subprocess.CalledProcessError(1, args)

    pbf = tmp_path / "italy-water-sports.osm.pbf"
    pbf.write_bytes(b"")
    assert main(["--extract", str(pbf)], run=broken, database=database) == 1
    assert "nothing written" in capsys.readouterr().err
    assert _rows(database) == []


def test_the_extracts_go_through_osmium(
    database: Database,  # noqa: F811
    tmp_path: Path,
) -> None:
    def fake_osmium(args: list[str]) -> None:
        shutil.copy(SPOTS, args[4])

    one, two = tmp_path / "italy.osm.pbf", tmp_path / "france.osm.pbf"
    one.write_bytes(b"")
    two.write_bytes(b"")
    # The same spots in two extracts (a border) are written once.
    assert (
        main(["--extract", str(one), str(two)], run=fake_osmium, database=database) == 0
    )
    assert _rows(database) == sorted(_by_key())


def test_no_database_no_writing(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv(DATABASE_VARIABLE, raising=False)
    assert main(["--osm", str(SPOTS)]) == 1
    assert "is not set" in capsys.readouterr().err
