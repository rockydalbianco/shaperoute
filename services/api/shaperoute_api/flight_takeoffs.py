"""The takeoff point of each saved flight (TASK-544 part A, ADR-0430), kept
in `runs.takeoff_point` (migration 0097) so that the history of a takeoff
(flying_history.py) finds its flights on an index.

- **The point**: where a paragliding run leaves the ground, the first
  point of its first part in the air (flight_legs.air_legs, as the app
  cuts them), else the first point of its track. NULL for every other run
  and for a flight without a track.
- **When**: refresh_takeoff runs in the transaction that changes what the
  point depends on: a run saved (activities.py), its flight parts saved
  (run_stats.py), its sport changed from its post (drawings.py).
- **The runs saved before**: `python -m shaperoute_api.flight_takeoffs`
  fills every flight with a track and no point, one at a time in its own
  short transaction. Run twice, the second time fills nothing.

Apart from run_stats.py, which imports activities.py: the name of the
sport is its own here, so that activities.py can import this module.
"""

from __future__ import annotations

import sys
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from psycopg import Connection

from shaperoute_api.db import Database
from shaperoute_api.flight_legs import KeptFlightPart, air_legs

FLIGHT = "paragliding"
BATCH = 200

# The seconds of each point of the track, in its order, and what the
# figures of the run keep of the flight's parts.
TAKEOFF_OF_RUN = (
    "SELECT r.activity, r.track IS NOT NULL AS has_track,"
    " (SELECT array_agg(ST_M(p.geom) ORDER BY p.path[1])"
    "   FROM ST_DumpPoints(r.track) AS p) AS times,"
    " s.stats -> 'flight_parts' AS parts"
    " FROM runs r LEFT JOIN run_stats s ON s.run_id = r.id WHERE r.id = %s"
)


def takeoff_index(times: Sequence[float], parts: Sequence[KeptFlightPart]) -> int:
    """The point of the track where the flight leaves the ground: the first
    of its first part in the air, else the first."""
    legs = air_legs(times, parts)
    return legs[0][0] if legs else 0


def refresh_takeoff(conn: Connection[Any], run_id: int) -> bool:
    """Write the takeoff point of run `run_id` from the run as it is kept
    now; whether it has one."""
    row = conn.execute(TAKEOFF_OF_RUN, (run_id,)).fetchone()
    if row is None:
        return False
    times = row["times"]
    if row["activity"] != FLIGHT or not row["has_track"] or not times:
        conn.execute(
            "UPDATE runs SET takeoff_point = NULL"
            " WHERE id = %s AND takeoff_point IS NOT NULL",
            (run_id,),
        )
        return False
    parts = [KeptFlightPart.model_validate(p) for p in (row["parts"] or [])]
    # PostGIS counts the points of a line from 1.
    n = takeoff_index(times, parts) + 1
    conn.execute(
        "UPDATE runs SET takeoff_point"
        " = ST_Force2D(ST_PointN(track, %s))::geography WHERE id = %s",
        (n, run_id),
    )
    return True


@dataclass(frozen=True)
class Backfilled:
    runs: int
    """The flights given a takeoff point."""
    without: int
    """The flights looked at that still have none (a track with no point)."""


def backfill(database: Database) -> Backfilled:
    """The takeoff point of every flight with a track and none yet, one run
    at a time in its own short transaction."""
    runs, without, after = 0, 0, 0
    while True:
        with database.connect() as conn:
            rows = conn.execute(
                "SELECT id FROM runs WHERE id > %s AND activity = %s"
                " AND track IS NOT NULL AND takeoff_point IS NULL"
                " ORDER BY id LIMIT %s",
                (after, FLIGHT, BATCH),
            ).fetchall()
        if not rows:
            return Backfilled(runs, without)
        for row in rows:
            with database.connect() as conn:
                # Locked, so that a save of the same run waits for it.
                locked = conn.execute(
                    "SELECT 1 FROM runs WHERE id = %s AND takeoff_point IS NULL"
                    " FOR UPDATE",
                    (row["id"],),
                ).fetchone()
                if locked is None:
                    continue
                if refresh_takeoff(conn, int(row["id"])):
                    runs += 1
                else:
                    without += 1
        after = int(rows[-1]["id"])


def main(argv: Sequence[str] | None = None) -> int:
    del argv  # no options
    database = Database.from_env()
    if database is None:
        print("flight_takeoffs: SHAPEROUTE_DATABASE_URL is not set", file=sys.stderr)
        return 2
    done = backfill(database)
    print(
        f"flight_takeoffs: the takeoff of {done.runs} flight(s);"
        f" {done.without} without a point"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
