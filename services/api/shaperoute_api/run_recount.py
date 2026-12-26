"""A run counted again, whole, when its fast sport comes after it (TASK-707,
ADR-0511): from the request recent_runs.py holds, as if it had said the sport.

An app older than TASK-707 says it with the drawing. The drawing is answered
first, as fast as ever; then the run's track, pauses, metres, seconds, climb
and score are written again, with what was copied from them: the drawing's
line, its personal bests, the splits of its post, a flight's takeoff. Two things
stay as they were saved. The shape game judged the run then, and a shape
unlocked stays (docs/GIOCO.md, 3); the calories are the phone's own.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime

from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from route_engine.track_score import MAX_SPEED_MPS

from shaperoute_api.activities import (
    RECORD_ACTIVITIES,
    ActivityRequestBody,
    RecordedRun,
    RunActivity,
    _pause,
    _track_wkt,
    recorded,
)
from shaperoute_api.db import Database
from shaperoute_api.flight_takeoffs import FLIGHT, refresh_takeoff
from shaperoute_api.personal_bests import keep_run_bests, run_bests
from shaperoute_api.recent_runs import RecentRuns
from shaperoute_api.run_stats import counted
from shaperoute_api.track_speeds import max_speed_mps

log = logging.getLogger(__name__)


def count_again(
    held: RecentRuns,
    database: Database,
    now: Callable[[], datetime],
    user_id: int,
    key: str,
    activity: RunActivity,
) -> None:
    """In the background of the drawing that says the run was `activity`. Once:
    the request is taken, whatever the sport. A failure leaves the run as it was
    saved, and only its kind in the log: a message could quote positions."""
    request = held.take(user_id, key)
    if request is None or max_speed_mps(activity) <= MAX_SPEED_MPS:
        return
    try:
        with database.connect() as conn:
            # Locked before it is counted: Strava, asked right after the drawing,
            # locks the run too, and so waits for the whole of it. The photos and
            # the gear, which only point at it, do not wait.
            same = conn.execute(
                "SELECT 1 FROM runs WHERE id = %s AND user_id = %s AND activity = %s"
                " FOR NO KEY UPDATE",
                (request.run_id, user_id, activity),
            ).fetchone()
            if same is None:  # gone, or of another sport by now
                return
            body = ActivityRequestBody.model_validate_json(request.body_json)
            body = body.model_copy(update={"activity": activity})
            run = recorded(body, now())
            _write(conn, request.run_id, activity, run)
    except Exception as exc:  # noqa: BLE001 - the drawing is answered already
        log.warning("a run was not counted again: %s", type(exc).__name__)


def _write(
    conn: Connection[DictRow],
    run_id: int,
    activity: RunActivity,
    run: RecordedRun,
) -> None:
    """`run` over the row it was saved as, and over what was copied from it."""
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
    # As when it is saved: none for a sport recorded without a shape.
    bests = [] if activity in RECORD_ACTIVITIES else run_bests(run.track, run.pauses)
    keep_run_bests(conn, run_id, bests)
    # Sent by the phone right after the run, so there already as a rule.
    conn.execute(
        "UPDATE run_stats SET stats = stats || %s WHERE run_id = %s",
        (Jsonb(counted(run.track, run.pauses)), run_id),
    )
    if activity == FLIGHT:
        refresh_takeoff(conn, run_id)
