"""A run counted again, whole, when its fast sport comes after it (TASK-707,
ADR-0511): from the request recent_runs.py holds, as if it had said the sport.

An app older than TASK-707 says it with the drawing, and there its owner can
correct it. The drawing is answered first, as fast as ever; then the run is
written again, with what was made from it, in two steps:

1. its track, metres and time, with the line of its drawing and a flight's
   takeoff. The run is locked meanwhile: Strava, asked right after the drawing,
   waits and sends it whole. Measured on a Mac, from 30 to 60 ms for fifty
   minutes, up to 0.4 s for the longest request there is;
2. what is slow to count, without the lock: its score along a route (a second
   for two hours), the splits of its post (seconds, with many pauses), its
   personal bests, the lifts and pistes of a day of skiing, and the line in the
   bell of the gear its new metres take past a limit.

The rest stays as it was. The shape game judged the run when it was saved, and
a shape unlocked stays (docs/GIOCO.md, 3). The calories are the phone's own,
from the metres it was answered. The weather is that of the end it had. What
Strava has already is not sent again. Nor is a run cut that goes back from a
fast sport to one on foot: it keeps what the fast one kept.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import TypeVar

import psycopg
from fastapi import Request
from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from route_engine.track_score import MAX_SPEED_MPS

from shaperoute_api.activities import (
    ActivityRequestBody,
    RecordedRun,
    RunActivity,
    _pause,
    _track_wkt,
    bests_of,
    recorded,
    ski_names_of,
)
from shaperoute_api.db import Database
from shaperoute_api.flight_takeoffs import FLIGHT, refresh_takeoff
from shaperoute_api.personal_bests import keep_run_bests
from shaperoute_api.push import PushEvent, notify
from shaperoute_api.recent_runs import Held, RecentRuns
from shaperoute_api.run_stats import counted
from shaperoute_api.track_speeds import max_speed_mps

log = logging.getLogger(__name__)

# An account being deleted may lock the drawing before the run. The recount asks
# for both before it counts, and gives way: PostgreSQL, which looks for two that
# wait for each other after a second, never has to stop the deletion.
GIVE_WAY = "SET LOCAL lock_timeout = '500ms'"
# How long after a step the database did not take it is tried again.
AGAIN_S = 2.0

T = TypeVar("T")


@dataclass(frozen=True)
class _Counted:
    """The run as the first step wrote it, for the second."""

    run_id: int
    body: ActivityRequestBody
    run: RecordedRun
    more_m: int
    """The metres it did not have before."""


def count_again(
    request: Request,
    database: Database,
    now: Callable[[], datetime],
    user_id: int,
    key: str,
    activity: RunActivity,
) -> None:
    """In the background of the drawing that says the run was `activity`. A
    fast sport uses what is held, once; one on foot leaves it, for who corrects
    it within the hour."""
    if max_speed_mps(activity) <= MAX_SPEED_MPS:
        return
    runs: RecentRuns = request.app.state.recent_runs
    held = runs.take(user_id, key)
    if held is None:
        return
    counted_run = tried(
        "a run was not counted again",
        lambda: _count(database, now, user_id, held),
    )
    if counted_run is None:
        return
    ski_dir = getattr(request.app.state, "ski_dir", None)
    past = tried(
        "a run counted again keeps the splits, bests and score it had",
        lambda: _count_the_rest(database, now, user_id, counted_run, ski_dir),
    )
    for event in past or []:
        notify(request, event)


def tried(undone: str, step: Callable[[], T]) -> T | None:
    """What `step` gives, tried once more when the database did not take it (no
    connection free, a lock not had). A failure goes in the log as what it
    leaves `undone` and its kind: its message could quote positions."""
    try:
        try:
            return step()
        except psycopg.OperationalError:
            time.sleep(AGAIN_S)
            return step()
    except Exception as exc:  # noqa: BLE001 - the drawing is answered already
        log.warning("%s: %s", undone, type(exc).__name__)
        return None


def _count(
    database: Database, now: Callable[[], datetime], user_id: int, held: Held
) -> _Counted | None:
    """The first step; None when there is nothing to count again."""
    with database.connect() as conn:
        row = conn.execute(
            "SELECT activity, distance_m FROM runs WHERE id = %s AND user_id = %s"
            " FOR NO KEY UPDATE",
            (held.run_id, user_id),
        ).fetchone()
        # Gone, or on foot by now.
        if row is None or max_speed_mps(row["activity"]) <= MAX_SPEED_MPS:
            return None
        conn.execute(GIVE_WAY)
        conn.execute(
            "SELECT 1 FROM drawings WHERE run_id = %s FOR NO KEY UPDATE",
            (held.run_id,),
        )
        activity: RunActivity = row["activity"]
        body = ActivityRequestBody.model_validate_json(held.body_json)
        body = body.model_copy(update={"activity": activity})
        no_route = {"points": None, "similarity": None, "walks": []}
        run = recorded(body.model_copy(update=no_route), now())
        _write(conn, held.run_id, activity, run, now())
    return _Counted(held.run_id, body, run, run.distance_m - int(row["distance_m"]))


def _count_the_rest(
    database: Database,
    now: Callable[[], datetime],
    user_id: int,
    counted_run: _Counted,
    ski_dir: Path | None,
) -> list[PushEvent]:
    """The second step, and what there is to tell of it."""
    run_id, body, run = counted_run.run_id, counted_run.body, counted_run.run
    if body.points is not None:
        run = recorded(body, now())
    splits = Jsonb(counted(run.track, run.pauses))
    bests = bests_of(run, body.activity)
    ski_names = ski_names_of(run, body.activity, ski_dir)
    with database.connect() as conn:
        here = conn.execute(
            "SELECT 1 FROM runs WHERE id = %s FOR NO KEY UPDATE", (run_id,)
        ).fetchone()
        if here is None:  # deleted meanwhile
            return []
        conn.execute(GIVE_WAY)
        conn.execute(
            "UPDATE runs SET score = %s, fidelity = %s,"
            " ski_names = coalesce(%s, ski_names) WHERE id = %s",
            (run.score, run.fidelity, ski_names, run_id),
        )
        keep_run_bests(conn, run_id, bests)
        # Not there yet when the phone sends them after the drawing (TASK-665):
        # they are then counted on the new track as they come.
        conn.execute(
            "UPDATE run_stats SET stats = stats || %s WHERE run_id = %s",
            (splits, run_id),
        )
        return _past_a_limit(conn, database, now, user_id, run_id, counted_run.more_m)


def _write(
    conn: Connection[DictRow],
    run_id: int,
    activity: RunActivity,
    run: RecordedRun,
    at: datetime,
) -> None:
    """`run` over the row it was saved as, and over the line of its drawing."""
    conn.execute(
        "UPDATE runs SET track = ST_GeomFromText(%s, 4326), pauses = %s,"
        " distance_m = %s, duration_s = %s, climb_m = %s WHERE id = %s",
        (
            _track_wkt(run.track),
            Jsonb([_pause(pause) for pause in run.pauses]),
            run.distance_m,
            run.duration_s,
            run.climb_m,
            run_id,
        ),
    )
    # The others see the whole track (drawings.shown_track, ADR-0330).
    conn.execute(
        "UPDATE drawings d SET track = ST_Force2D(r.track) FROM runs r"
        " WHERE r.id = d.run_id AND r.id = %s AND d.track IS NOT NULL",
        (run_id,),
    )
    # The parts of a day of skiing are read on the track, and kept a while by
    # this time (ski_day_parts.NamesCache).
    conn.execute("UPDATE run_stats SET updated_at = %s WHERE run_id = %s", (at, run_id))
    if activity == FLIGHT:
        refresh_takeoff(conn, run_id)


def _past_a_limit(
    conn: Connection[DictRow],
    database: Database,
    now: Callable[[], datetime],
    user_id: int,
    run_id: int,
    more_m: int,
) -> list[PushEvent]:
    """The gear of the run that its `more_m` take past a limit: told as when
    the run's own metres do (gear.put_on_activity)."""
    # gear.py imports drawings.py, which imports this module.
    from shaperoute_api.gear import Gear, _crossed, limit_event

    items = Gear(database, now)._of_run(conn, user_id, run_id)
    return [
        limit_event(user_id, item)
        for item in items
        if _crossed(item, item.totals.distance_m - more_m)
    ]
