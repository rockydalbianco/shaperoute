"""An activity whose sport changes after it was saved (TASK-707): what its first
sport made of it is made again, as if it had been saved with the one it has now.

- «Play» judges it again (docs/GIOCO.md, 3): its metres and its best times count,
  or no longer do. What it gave stays, as when an activity is deleted: a shape
  unlocked, a step of a challenge, the metres given to a team. The other
  activities stay as they were judged.
- Its personal bests, when it has none: a sport recorded without a shape keeps
  none (a run saved as a day of mountaineering), and the sport it has now may.

In the background of the drawing that says the sport, once its answer has gone.
A restart of the API in between leaves it as its first sport was judged.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from psycopg.rows import DictRow
from route_engine.track_score import TrackPoint, clean_track

from shaperoute_api.activities import RECORD_ACTIVITIES
from shaperoute_api.db import Database
from shaperoute_api.game import after_sport_changed
from shaperoute_api.game_rules import Fix, RunPause, evaluate
from shaperoute_api.personal_bests import keep_run_bests, run_bests
from shaperoute_api.personal_bests_backfill import KeptPause, kept_track
from shaperoute_api.run_recount import GIVE_WAY, tried
from shaperoute_api.track_speeds import max_speed_mps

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


def _track(run: DictRow) -> tuple[list[TrackPoint], list[KeptPause]]:
    """The track kept, cleaned up to the most the sport it has now goes: the
    first one may have been faster. The rules of the game count on a runner's
    limit (game_rules.py)."""
    track, pauses = kept_track(run)
    return clean_track(track, max_speed_mps(run["activity"])), pauses


def _bests(database: Database, user_id: int, key: str) -> None:
    with database.connect() as conn:
        run = conn.execute(f"{RUN} FOR NO KEY UPDATE", (user_id, key)).fetchone()
        if run is None or run["activity"] in RECORD_ACTIVITIES:
            return
        there = conn.execute(
            "SELECT 1 FROM run_bests WHERE run_id = %s LIMIT 1", (run["id"],)
        ).fetchone()
        if there is None:
            keep_run_bests(conn, run["id"], run_bests(*_track(run)))


def _play(
    database: Database, now: Callable[[], datetime], user_id: int, key: str
) -> None:
    with database.connect() as conn:
        run = conn.execute(RUN, (user_id, key)).fetchone()
    if run is None:
        return
    track, pauses = _track(run)
    game = evaluate(
        [Fix(p.lat, p.lon, p.time_s or 0.0) for p in track],
        [RunPause(p.from_s, p.to_s, p.auto) for p in pauses],
        run["activity"],
    )
    with database.connect() as conn:
        # The run first, however long it takes: Strava holds it while it uploads,
        # and the account must not wait for that. Then the account, as a save
        # holds it, giving way to its deletion.
        same = conn.execute(
            "SELECT 1 FROM runs WHERE id = %s AND activity = %s FOR KEY SHARE",
            (run["id"], run["activity"]),
        ).fetchone()
        if same is None:  # gone, or of another sport again: judged by that one
            return
        conn.execute(GIVE_WAY)
        conn.execute("SELECT 1 FROM users WHERE id = %s FOR NO KEY UPDATE", (user_id,))
        after_sport_changed(conn, user_id, run["id"], game, now())
