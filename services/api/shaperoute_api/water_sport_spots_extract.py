"""The spots of the four sports on the water from OpenStreetMap extracts
(TASK-533 part E, ADR-0428 clarification E).

The map of spots reads them from the database (water_sport_spots.py). They
come from Geofabrik's extracts, as the takeoffs do
(flying_sites_extract.py), because Overpass refuses the server (ADR-0154):
osmium keeps the objects with a tag of these sports, and this command writes
the spots, each replacing the row of its OSM object.

    osmium tags-filter italy-latest.osm.pbf nwr/leisure=marina \
        nwr/sport=*sailing nwr/sport=*surfing nwr/club=sailing \
        -o italy-water-sports.osm.pbf
    osmium cat italy-water-sports.osm.pbf -o italy-water-sports.osm.xml
    python -m shaperoute_api.water_sport_spots_extract \
        --osm italy-water-sports.osm.xml france-water-sports.osm.xml --clean

On the server osmium runs in its own container and the API's container has
none, so the files come as XML (`--osm`); `--extract` runs `osmium cat`
itself, where osmium is on the same machine. A leading `*` in osmium's
filter matches a part of the value: `sport=*surfing` keeps windsurfing,
kitesurfing and surfing, and the values with «;» (`sailing;windsurfing`),
which exact values would leave out; `sports_of` keeps only the four.

Read (taginfo, 2026-12-05): `sport=sailing`, `windsurfing`, `kitesurfing`,
`surfing` (some several with «;»), `club=sailing`, `leisure=marina`,
`name`, `addr:city` and `is_in` for the place. The user chose on 2026-12-05
the spots of `sport=*` plus the sailing clubs and the marinas, these as
sailing's (with any of the four their `sport` names too). Nodes are points,
ways the middle of their nodes; relations are left out. `--clean` removes
the spots no extract of this run had: give it every extract at once.
Nothing here needs the network; the writing is one transaction.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tempfile
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path

from shaperoute_api.db import DATABASE_VARIABLE, Database
from shaperoute_api.water_extract import OsmData, read_osm_xml
from shaperoute_api.water_sport_spots import (
    MAX_NAME,
    WATER_SPORTS,
    Spot,
    SpotKind,
    WaterSport,
    delete_older,
    save_spots,
)

_SEPARATORS = re.compile(r"\s*[;,]\s*")


def sports_of(tags: Mapping[str, str]) -> tuple[WaterSport, ...]:
    """The four sports `sport=*` names, in WATER_SPORTS' order, each once."""
    found = {v.lower() for v in _SEPARATORS.split(tags.get("sport", "").strip())}
    return tuple(s for s in WATER_SPORTS if s in found)


def kind_of(tags: Mapping[str, str]) -> SpotKind | None:
    """club (a sailing club), marina, spot (one of the four in `sport`), or
    None: not a spot of these sports."""
    if tags.get("club", "").strip().lower() == "sailing":
        return "club"
    if tags.get("leisure", "").strip().lower() == "marina":
        return "marina"
    return "spot" if sports_of(tags) else None


def spot_sports(tags: Mapping[str, str], kind: SpotKind) -> tuple[WaterSport, ...]:
    """A spot's own sports; a club and a marina are sailing's, with the
    others their `sport` names."""
    named = set(sports_of(tags))
    if kind != "spot":
        named.add("sailing")
    return tuple(s for s in WATER_SPORTS if s in named)


def _clean(value: str | None) -> str | None:
    text = " ".join((value or "").split())
    return text[:MAX_NAME].rstrip() or None


def name_of(tags: Mapping[str, str]) -> str | None:
    return _clean(tags.get("name"))


def place_of(tags: Mapping[str, str]) -> str | None:
    """`addr:city`, else the first part of `is_in` («Torbole, Trentino,
    Italy» is Torbole); None when OSM gives neither."""
    city = _clean(tags.get("addr:city"))
    if city is not None:
        return city
    first = _SEPARATORS.split((tags.get("is_in") or "").strip())[0]
    return _clean(first)


def _spot(
    osm_type: str, ident: int, point: tuple[float, float], tags: Mapping[str, str]
) -> Spot | None:
    kind = kind_of(tags)
    if kind is None:
        return None
    return Spot(
        osm_type="node" if osm_type == "node" else "way",
        osm_id=ident,
        kind=kind,
        sports=spot_sports(tags, kind),
        point=point,
        name=name_of(tags),
        place=place_of(tags),
    )


def water_sport_spots(data: OsmData) -> list[Spot]:
    """The spots of `data`: nodes, then ways, by id. A way with none of its
    nodes in the extract is left out."""
    out: list[Spot] = []
    for ident in sorted(data.nodes):
        lat, lon, tags = data.nodes[ident]
        if tags:
            spot = _spot("node", ident, (lat, lon), tags)
            if spot is not None:
                out.append(spot)
    for ident in sorted(data.ways):
        refs, tags = data.ways[ident]
        if kind_of(tags) is None:
            continue
        # A closed way names its first node twice: count it once.
        unique = list(dict.fromkeys(refs))
        points = [data.nodes[r][:2] for r in unique if r in data.nodes]
        if not points:
            continue
        lat = sum(p[0] for p in points) / len(points)
        lon = sum(p[1] for p in points) / len(points)
        spot = _spot("way", ident, (lat, lon), tags)
        if spot is not None:
            out.append(spot)
    return out


def osmium_cat_args(pbf: Path, out: Path) -> list[str]:
    """An extract already filtered to the spots' objects, as OSM XML."""
    return ["osmium", "cat", "--overwrite", "--output", str(out), str(pbf)]


Run = Callable[[list[str]], None]


def _run(args: list[str]) -> None:
    subprocess.run(args, check=True, capture_output=True)


def main(
    argv: Sequence[str] | None = None,
    run: Run = _run,
    database: Database | None = None,
    now: datetime | None = None,
) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m shaperoute_api.water_sport_spots_extract",
        description="The spots of sailing, windsurfing, kitesurfing and surfing"
        " of OpenStreetMap extracts (TASK-533 part E).",
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--osm", type=Path, nargs="+", help="OSM XML files")
    source.add_argument(
        "--extract",
        type=Path,
        nargs="+",
        help="extracts filtered to the spots' objects",
    )
    parser.add_argument(
        "--clean",
        action="store_true",
        help="also remove the spots none of these extracts has",
    )
    args = parser.parse_args(argv)

    if database is None:
        database = Database.from_env()
    if database is None:
        print(f"{DATABASE_VARIABLE} is not set.", file=sys.stderr)
        return 1
    spots: list[Spot] = []
    try:
        if args.osm is not None:
            for path in args.osm:
                spots += water_sport_spots(read_osm_xml(path))
        else:
            with tempfile.TemporaryDirectory(prefix="water-sports-") as folder:
                for index, pbf in enumerate(args.extract):
                    cut = Path(folder) / f"water-sports-{index}.osm"
                    run(osmium_cat_args(pbf, cut))
                    spots += water_sport_spots(read_osm_xml(cut))
    except (OSError, subprocess.CalledProcessError) as exc:
        print(f"Could not read the extracts, nothing written: {exc}", file=sys.stderr)
        return 1
    # An object in two extracts (a spot on a border) once: the last wins.
    unique = {(s.osm_type, s.osm_id): s for s in spots}
    started = now or datetime.now(UTC)
    # One transaction (Database.connect): every spot or none.
    with database.connect() as conn:
        saved = save_spots(conn, unique.values(), started)
        removed = delete_older(conn, started) if args.clean else 0
    kinds = {
        k: sum(1 for s in unique.values() if s.kind == k)
        for k in ("spot", "club", "marina")
    }
    print(
        f"Saved {saved} water sport spots: {kinds['spot']} spots,"
        f" {kinds['club']} clubs, {kinds['marina']} marinas; removed {removed}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
