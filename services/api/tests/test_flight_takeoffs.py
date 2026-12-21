"""The takeoff point of each saved flight (TASK-544 part A, ADR-0430): kept
in runs.takeoff_point when a run is saved, its flight parts are saved or
its sport changes; filled for the runs before by the backfill; found on
an index, as the sites of a box of the map."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_activity_flight import RACE, _stats
from test_drawings import (
    KEY,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    saved,
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.db import Database
from shaperoute_api.flight_legs import KeptFlightPart
from shaperoute_api.flight_takeoffs import FLIGHT, backfill, takeoff_index

# The example run starts here and goes 1 km east to its second point.
START = (46.0671, 11.1214)
SECOND = (46.0671, 11.1344)
OTHER_KEY = "f0e1d2c3b4a59687"
FOOT_KEY = "abcdefabcdef0123"


def _point(db: Database, key: str = KEY) -> tuple[float, float] | None:
    with db.connect() as conn:
        row = conn.execute(
            "SELECT ST_Y(takeoff_point::geometry) AS lat,"
            " ST_X(takeoff_point::geometry) AS lon FROM runs WHERE key = %s",
            (key,),
        ).fetchone()
    assert row is not None
    if row["lat"] is None:
        return None
    return (row["lat"], row["lon"])


def _near(found: tuple[float, float] | None, want: tuple[float, float]) -> bool:
    return found is not None and found == pytest.approx(want, abs=1e-6)


def _plan(db: Database, sql: str, params: dict[str, Any]) -> str:
    with db.connect() as conn:
        conn.execute("SET LOCAL enable_seqscan = off")
        rows = conn.execute(f"EXPLAIN {sql}", params).fetchall()
    return "\n".join(str(next(iter(row.values()))) for row in rows)


def test_the_takeoff_is_where_the_first_part_in_the_air_starts() -> None:
    times = [0.0, 300.0, 600.0, 900.0, 1200.0]
    parts = [
        KeptFlightPart(kind="foot", start_s=0, end_s=300),
        KeptFlightPart(kind="air", start_s=300, end_s=900),
    ]
    assert takeoff_index(times, parts) == 1
    assert takeoff_index(times, []) == 0
    # A part in the air with a single point is no part.
    short = [KeptFlightPart(kind="air", start_s=1100, end_s=1150)]
    assert takeoff_index(times, short) == 0


# --- With the database ---


def test_a_flight_saved_leaves_from_its_first_point(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me, activity=FLIGHT)
    assert _near(_point(database), START)


def test_its_parts_move_the_takeoff(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me, activity=FLIGHT)
    # Up on foot from START, off the ground at SECOND.
    _stats(client, me, RACE)
    assert _near(_point(database), SECOND)


def test_another_sport_has_none_until_it_becomes_a_flight(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me)
    assert _point(database) is None
    drawn(client, me, activity=FLIGHT)
    assert _near(_point(database), START)
    drawn(client, me, activity="running")
    assert _point(database) is None


def test_the_backfill_fills_the_flights_before_once(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me, activity=FLIGHT)
    _stats(client, me, RACE)
    saved(client, me, key=OTHER_KEY, activity=FLIGHT)
    # A run on foot: no takeoff to fill.
    b = signed_up(client, email="b@example.com", username="b_runner")
    saved(client, b, key=FOOT_KEY)
    with database.connect() as conn:
        conn.execute("UPDATE runs SET takeoff_point = NULL")
    assert backfill(database).runs == 2
    assert _near(_point(database), SECOND)
    assert _near(_point(database, OTHER_KEY), START)
    again = backfill(database)
    assert (again.runs, again.without) == (0, 0)


def test_the_takeoffs_and_the_box_are_found_on_an_index(
    database: Database,  # noqa: F811
) -> None:
    near = _plan(
        database,
        "SELECT id FROM runs WHERE activity = 'paragliding'"
        " AND takeoff_point IS NOT NULL AND ST_DWithin(takeoff_point,"
        " ST_SetSRID(ST_MakePoint(%(lon)s, %(lat)s), 4326)::geography, 300)",
        {"lat": START[0], "lon": START[1]},
    )
    assert "runs_takeoff_point" in near
    box = _plan(
        database,
        "SELECT id FROM flying_sites WHERE point::geometry"
        " && ST_MakeEnvelope(%(west)s, %(south)s, %(east)s, %(north)s, 4326)",
        {"south": 46.0, "west": 11.0, "north": 46.2, "east": 11.2},
    )
    assert "flying_sites_point_geom" in box
