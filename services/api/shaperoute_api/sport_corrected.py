"""An activity whose sport changes after it was saved (TASK-707): what its first
sport made of it is made again, as if it had been saved with the one it has now.

- «Play» judges it again (docs/GIOCO.md, 3): its metres and its best times count,
  or no longer do. What it gave stays, as when an activity is deleted: a shape
  unlocked, a step of a challenge, the metres given to a team.
- Its personal bests, when it has none: a sport recorded without a shape keeps
  none (a run saved as a day of mountaineering), and the sport it has now may.

In the background of the drawing that says the sport, once its answer has gone.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from route_engine.track_score import clean_track

from shaperoute_api.activities import RECORD_ACTIVITIES
from shaperoute_api.db import Database
from shaperoute_api.game import after_sport_changed
from shaperoute_api.game_rules import Fix, RunPause, evaluate
from shaperoute_api.personal_bests import keep_run_bests, run_bests
from shaperoute_api.personal_bests_backfill import kept_track
from shaperoute_api.run_recount import tried

RUN = (
    "SELECT r.id, r.activity, r.pauses, ST_AsText(r.track) AS track"
    " FROM runs r WHERE r.user_id = %s AND r.key = %s AND r.track IS NOT NULL"
)


def sport_changed(
    database: Database, now: Callable[[], datetime], user_id: int, key: str
) -> None:
    """Each part on its own: one that fails leaves the other."""
    tried(
        "a run of another sport now is without its bests",
        lambda: _bests(database, user_id, key),
    )
    tried(
        "a run of another sport now was not judged again by Play",
        lambda: _play(database, now, user_id, key),
    )


def _bests(database: Database, user_id: int, key: str) -> None:
    with database.connect() as conn:
        run = conn.execute(f"{RUN} FOR NO KEY UPDATE", (user_id, key)).fetchone()
        if run is None or run["activity"] in RECORD_ACTIVITIES:
            return
        there = conn.execute(
            "SELECT 1 FROM run_bests WHERE run_id = %s LIMIT 1", (run["id"],)
        ).fetchone()
        if there is None:
            keep_run_bests(conn, run["id"], run_bests(*kept_track(run)))


def _play(
    database: Database, now: Callable[[], datetime], user_id: int, key: str
) -> None:
    with database.connect() as conn:
        run = conn.execute(RUN, (user_id, key)).fetchone()
    if run is None:
        return
    track, pauses = kept_track(run)
    # The rules count on a runner's limit (game_rules.py), and a faster sport
    # was cleaned up to its own.
    game = evaluate(
        [Fix(p.lat, p.lon, p.time_s or 0.0) for p in clean_track(track)],
        [RunPause(p.from_s, p.to_s, p.auto) for p in pauses],
        run["activity"],
    )
    with database.connect() as conn:
        after_sport_changed(conn, user_id, run["id"], run["activity"], game, now())
