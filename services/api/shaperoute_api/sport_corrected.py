"""An activity whose sport changes after it was saved (TASK-707): what its first
sport made of it is made again, as if it had been saved with the one it has now.

- «Play» judges it again (docs/GIOCO.md, 3): its metres and its best times count,
  or no longer do. What it gave stays, as when an activity is deleted: a shape
  unlocked, a step of a challenge, the metres given to a team. The other
  activities stay as they were judged.
- Its personal bests, when it has none: a sport recorded without a shape keeps
  none (a run saved as a day of mountaineering), and the sport it has now may.
- On the snow after all, it has no weather: asked for a run, it is that of where
  its owner was, and the «Privacy» promises the resort's (run_weather.py). A day
  of skiing without the names of its lifts and pistes has them found.

In the background of the drawing that says the sport, once its answer has gone.
A restart of the API in between leaves it as its first sport was judged.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime
from pathlib import Path

from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from route_engine.track_score import TrackPoint, clean_track

from shaperoute_api.activities import RECORD_ACTIVITIES
from shaperoute_api.db import Database
from shaperoute_api.game import after_sport_changed
from shaperoute_api.game_rules import Fix, RunPause, evaluate
from shaperoute_api.personal_bests import keep_run_bests, run_bests
from shaperoute_api.personal_bests_backfill import KeptPause, kept_track
from shaperoute_api.run_recount import GIVE_WAY, tried
from shaperoute_api.run_weather import ON_SNOW
from shaperoute_api.ski_names import names_json, ski_names_or_none
from shaperoute_api.track_speeds import max_speed_mps

RUN = (
    "SELECT r.id, r.activity, r.pauses, ST_AsText(r.track) AS track,"
    " r.ski_names IS NOT NULL AS named"
    " FROM runs r WHERE r.user_id = %s AND r.key = %s AND r.track IS NOT NULL"
)


def sport_changed(
    database: Database,
    now: Callable[[], datetime],
    ski_dir: Path | None,
    user_id: int,
    key: str,
) -> None:
    """Each part on its own: one that fails leaves the others. `ski_dir`: the ski
    tiles (ski_names_api.install_ski_names)."""
    tried(
        "a day on the snow now keeps what it had as another sport",
        lambda: _snow(database, ski_dir, user_id, key),
    )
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


def _snow(database: Database, ski_dir: Path | None, user_id: int, key: str) -> None:
    with database.connect() as conn:
        run = conn.execute(RUN, (user_id, key)).fetchone()
    if run is None or run["activity"] not in ON_SNOW:
        return
    names = None
    if run["activity"] == "skiing" and not run["named"] and ski_dir is not None:
        names = ski_names_or_none([p.latlon for p in kept_track(run)[0]], ski_dir)
    with database.connect() as conn:
        same = conn.execute(
            "SELECT 1 FROM runs WHERE id = %s AND activity = %s FOR NO KEY UPDATE",
            (run["id"], run["activity"]),
        ).fetchone()
        if same is None:
            return
        # Null, and there: it is not asked again, nor is an answer still on its
        # way kept (run_weather.add_weather).
        conn.execute(
            "UPDATE run_stats SET stats = stats || %s WHERE run_id = %s",
            (Jsonb({"weather": None}), run["id"]),
        )
        if names is not None:
            conn.execute(
                "UPDATE runs SET ski_names = %s WHERE id = %s",
                (Jsonb(names_json(names)), run["id"]),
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
