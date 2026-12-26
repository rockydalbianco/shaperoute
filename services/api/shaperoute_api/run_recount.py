"""A run counted again, whole, when its fast sport comes after it (TASK-707,
ADR-0511): from the request recent_runs.py holds, as if it had said the sport.

An app older than TASK-707 says it with the drawing. The drawing is answered
first, as fast as ever; then the run is written again, with what was made from
it: the line of its drawing, a flight's takeoff, the splits of its post, its
personal bests, the lifts and pistes of a day of skiing, and the line in the
bell of the gear its new metres take past a limit.

The rest stays as it was. The shape game judged the run when it was saved, and
a shape unlocked stays (docs/GIOCO.md, 3). The calories are the phone's own,
from the metres it was answered. The weather is that of the end it had. What
Strava has already is not sent again.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime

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

# An account being deleted locks the same rows in another order. The recount
# gives way, before PostgreSQL stops one of the two (after a second).
GIVE_WAY = "SET LOCAL lock_timeout = '500ms'"


def count_again(
    request: Request,
    database: Database,
    now: Callable[[], datetime],
    user_id: int,
    key: str,
    activity: RunActivity,
) -> None:
    """In the background of the drawing that says the run was `activity`. Once:
    what is held is taken, whatever the sport. A failure leaves the run as it
    was, and only its kind in the log: a message could quote positions."""
    runs: RecentRuns = request.app.state.recent_runs
    held = runs.take(user_id, key)
    if held is None or max_speed_mps(activity) <= MAX_SPEED_MPS:
        return
    try:
        for event in _count(request, database, now, user_id, held):
            notify(request, event)
    except Exception as exc:  # noqa: BLE001 - the drawing is answered already
        log.warning("a run was not counted again: %s", type(exc).__name__)


def _count(
    request: Request,
    database: Database,
    now: Callable[[], datetime],
    user_id: int,
    held: Held,
) -> list[PushEvent]:
    """The run written again, in two steps, and what there is to tell."""
    with database.connect() as conn:
        # Locked before it is counted: Strava, asked right after the drawing,
        # locks the run too, and so sends it whole. A photo sent in these tens
        # of milliseconds waits as well (drawings.shared_drawing).
        row = conn.execute(
            "SELECT activity, distance_m FROM runs WHERE id = %s AND user_id = %s"
            " FOR NO KEY UPDATE",
            (held.run_id, user_id),
        ).fetchone()
        # Gone, or of a slow sport by now.
        if row is None or max_speed_mps(row["activity"]) <= MAX_SPEED_MPS:
            return []
        conn.execute(GIVE_WAY)
        activity: RunActivity = row["activity"]
        body = ActivityRequestBody.model_validate_json(held.body_json)
        run = recorded(body.model_copy(update={"activity": activity}), now())
        _write(conn, held.run_id, activity, run, now())
    # Without the lock: with many pauses the splits take seconds.
    splits = Jsonb(counted(run.track, run.pauses))
    bests = bests_of(run, activity)
    ski_dir = getattr(request.app.state, "ski_dir", None)
    ski_names = ski_names_of(run, activity, ski_dir)
    with database.connect() as conn:
        here = conn.execute(
            "SELECT 1 FROM runs WHERE id = %s FOR NO KEY UPDATE", (held.run_id,)
        ).fetchone()
        if here is None:  # deleted meanwhile
            return []
        conn.execute(GIVE_WAY)
        keep_run_bests(conn, held.run_id, bests)
        # Sent by the phone right after the run, so there already as a rule.
        conn.execute(
            "UPDATE run_stats SET stats = stats || %s WHERE run_id = %s",
            (splits, held.run_id),
        )
        if ski_names is not None:
            conn.execute(
                "UPDATE runs SET ski_names = %s WHERE id = %s",
                (ski_names, held.run_id),
            )
        more_m = run.distance_m - int(row["distance_m"])
        return _past_a_limit(conn, database, now, user_id, held.run_id, more_m)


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
        " distance_m = %s, duration_s = %s, climb_m = %s, score = %s,"
        " fidelity = %s WHERE id = %s",
        (
            _track_wkt(run.track),
            Jsonb([_pause(pause) for pause in run.pauses]),
            run.distance_m,
            run.duration_s,
            run.climb_m,
            run.score,
            run.fidelity,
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
