"""A sport corrected after «Save» (TASK-707), in a real PostgreSQL: «Play» judges
the activity again as the sport it has now, and its personal bests are there if
its first sport kept none. What it gave stays: the shapes, and once alone the
metres of its teams. On the snow after all it has no weather, and its lifts and
pistes have their names."""

from __future__ import annotations

import threading
import time
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from psycopg.types.json import Jsonb
from test_drawings import drawn
from test_game_api import (
    KEY,
    MORNING,
    OTHER_KEY,
    SIX_KM,
    SIX_KM_BEST,
    SIX_KM_UNLOCKS,
    game_of,
    run_body,
    save,
    shapes_of,
)
from test_game_challenges import (
    FAST_KM,
    NOW,
    Clock,
    challenge_of,
    client,  # noqa: F401  (the fixtures of the challenges' tests)
    clock,  # noqa: F401
    database,  # noqa: F401
    expo,  # noqa: F401
    gave,
    hold,
    pieces_of,
    read,
    two,
)
from test_game_teams import team_of
from test_push import FakeExpo, signed_up
from test_run_recount import request
from test_track_speeds import LIFT, ridden, wave

from shaperoute_api import drawings, sport_corrected
from shaperoute_api.db import Database
from shaperoute_api.run_weather import ON_SNOW
from shaperoute_api.ski_extract import SkiLine, write_tiles

# Twenty minutes in a car after the run, not stopped.
BY_CAR = [(24_000.0, 20.0)]


def play(client: TestClient, me: Any) -> dict[str, Any]:  # noqa: F811
    """All «Play» shows of the account."""
    answer = client.get("/game/me", headers=me)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def bests(database: Database, key: str) -> dict[str, int]:  # noqa: F811
    """Those a run shows (profile_bests.py): of its own sport."""
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT b.distance, b.seconds FROM run_bests b JOIN runs r"
            " ON r.id = b.run_id AND r.activity = b.sport WHERE r.key = %s",
            (key,),
        ).fetchall()
    return {row["distance"]: row["seconds"] for row in rows}


def given(database: Database, key: str) -> dict[str, Any]:  # noqa: F811
    """What «Play» keeps of the account that ran it, but whose it is."""
    with database.connect() as conn:
        run = conn.execute("SELECT id, user_id FROM runs WHERE key = %s", (key,))
        row = run.fetchone()
        assert row is not None
        tables = {
            table: conn.execute(
                f"SELECT * FROM {table} WHERE user_id = %s", (row["user_id"],)
            ).fetchall()
            for table in ("game_runs", "game_unlocks", "game_personal")
        }
    own = ("id", "user_id", "run_id")
    return {
        table: sorted(
            str({k: v for k, v in row.items() if k not in own}) for row in rows
        )
        for table, rows in tables.items()
    }


def stopped(body: dict[str, Any]) -> dict[str, Any]:
    """With a pause asked for, in its middle: what lies across is not run."""
    from_ms = body["track"][600]["time_ms"]
    return {**body, "pauses": [{"from_ms": from_ms + 1, "to_ms": from_ms + 90_000}]}


@pytest.mark.parametrize("outing", ["run", "then by car", "with a stop"])
@pytest.mark.parametrize("said", ["cycling", "walking", "alpinism"])
def test_corrected_to_a_run_it_is_the_run_said_at_once(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    said: str,
    outing: str,
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    body = run_body(SIX_KM + (BY_CAR if outing == "then by car" else []))
    body = {**body, "utc_offset_min": 120}
    if outing == "with a stop":
        body = stopped(body)
    save(client, ada, {**body, "activity": said}, KEY)
    assert game_of(client, ada)["best_s"] == {}
    drawn(client, ada, KEY, activity="running")
    save(client, bob, body, OTHER_KEY)
    judged = game_of(client, ada)
    assert judged == game_of(client, bob, OTHER_KEY)
    assert judged["counted"] and judged["unlocked"]
    if outing != "with a stop":
        assert (judged["best_s"], judged["unlocked"]) == (SIX_KM_BEST, SIX_KM_UNLOCKS)
    assert play(client, ada) == play(client, bob)
    assert given(database, KEY) == given(database, OTHER_KEY)
    # A day of mountaineering keeps no bests; the run it was has them.
    assert bests(database, KEY) == bests(database, OTHER_KEY) != {}


def test_with_the_runs_before_it_gives_a_step_and_an_edition(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # Three days of the same week, the last one said a walk by mistake.
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    for me, name, last in ((ada, "ada", "walking"), (bob, "bob", "running")):
        for n, said in enumerate(("running", "running", last)):
            start = MORNING - timedelta(days=2 - n)
            body = run_body(SIX_KM, start=start, activity=said)
            save(client, me, body, f"{name}0000{n}")
    assert given(database, "ada00002") != given(database, "bob00002")
    drawn(client, ada, "ada00002", activity="running")
    hers = given(database, "ada00002")
    assert hers == given(database, "bob00002")
    assert hers["game_personal"] and "'silver'" in str(hers["game_unlocks"])


def test_its_bests_are_those_of_the_sport_it_has_now(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # A ride said a day of skiing, with a stretch no bike goes at: skis may.
    legs = [(12_000.0, 8.0), (600.0, 30.0), (12_000.0, 8.0)]
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    save(client, ada, run_body(legs, activity="skiing"), KEY)
    assert bests(database, KEY) == {}
    drawn(client, ada, KEY, activity="cycling")
    save(client, bob, run_body(legs, activity="cycling"), OTHER_KEY)
    assert "20k" in bests(database, KEY)
    assert bests(database, KEY) == bests(database, OTHER_KEY)


def test_corrected_to_a_ride_its_metres_go_and_its_shapes_stay(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client, "ada")
    save(client, me, run_body(SIX_KM))
    drawn(client, me, KEY, activity="cycling")
    judged = game_of(client, me)
    assert (judged["counted"], judged["reason"]) == (False, "not_running")
    assert play(client, me)["counted_m"] == 0
    mine = shapes_of(client, me)
    unlocked = {name for name, shape in mine.items() if shape["unlocked_at"]}
    assert unlocked == set(SIX_KM_UNLOCKS)


def figures(database: Database) -> dict[str, Any]:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute("SELECT stats FROM run_stats").fetchone()
    assert row is not None
    return dict(row["stats"])


@pytest.mark.parametrize("sport", sorted(ON_SNOW))
def test_on_the_snow_after_all_it_has_no_weather(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    sport: str,
) -> None:
    # Asked for a run, it is that of where its owner was.
    weather = {"temperature_c": 1.5, "symbol": "snow", "wind_ms": 2.0}
    me = signed_up(client, "ada")
    save(client, me, run_body(SIX_KM, activity="running"))
    path = f"/me/activities/{KEY}/stats"
    assert client.put(path, json={"kcal": 500}, headers=me).status_code == 200
    with database.connect() as conn:
        conn.execute(
            "UPDATE run_stats SET stats = stats || %s", (Jsonb({"weather": weather}),)
        )
    drawn(client, me, KEY, activity="hiking")
    assert figures(database)["weather"] == weather
    # Null, and there: it was asked, and is not asked again.
    drawn(client, me, KEY, activity=sport)
    assert figures(database)["weather"] is None and figures(database)["kcal"] == 500
    drawn(client, me, KEY, activity="running")
    assert client.put(path, json={"kcal": 500}, headers=me).status_code == 200
    assert "weather" in figures(database) and figures(database)["weather"] is None


@pytest.mark.parametrize("said", [{}, {"activity": "running"}], ids=["old app", "new"])
def test_a_slow_day_of_skiing_said_late_has_its_lifts_and_pistes(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    tmp_path: Path,
    said: dict[str, str],
) -> None:
    # Never over 43 km/h, it is not counted again (run_recount.py).
    fixes = ridden(LIFT + wave(8, 2, 300, 60, 1))
    up = tuple(point for point, second in fixes if second <= len(LIFT))
    down = tuple(point for point, second in fixes if second >= len(LIFT))
    lift = SkiLine(1, "lift", "chair_lift", "Seggiovia Test", up)
    piste = SkiLine(2, "piste", "intermediate", "Pista Test", down)
    write_tiles([lift, piste], tmp_path)
    app: Any = client.app
    app.state.ski_dir = tmp_path
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    save(client, ada, request(fixes, **said))
    assert len(app.state.recent_runs) == 0
    drawn(client, ada, KEY, activity="skiing")
    save(client, bob, request(fixes, activity="skiing"), OTHER_KEY)
    with database.connect() as conn:
        rows = conn.execute("SELECT ski_names AS names FROM runs").fetchall()
    late, at_once = (row["names"] for row in rows)
    assert late == at_once
    assert [one["name"] for one in late["lifts"]] == ["Seggiovia Test"]
    assert [one["name"] for one in late["pistes"]] == ["Pista Test"]


def test_only_a_sport_that_changes_is_judged_again(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    keys: list[str] = []
    monkeypatch.setattr(drawings, "sport_changed", lambda *args: keys.append(args[-1]))
    me = signed_up(client, "ada")
    save(client, me, run_body(SIX_KM, activity="walking"))
    # Its title changed, its sport said again as it is, then another.
    drawn(client, me, KEY, title="Sunday heart")
    drawn(client, me, KEY, activity="walking")
    assert keys == []
    drawn(client, me, KEY, activity="hiking")
    assert keys == [KEY]
    # Refused, it changes nothing.
    drawn(client, me, KEY, status=422, activity="running", title="x" * 500)
    assert keys == [KEY]


def test_an_activity_of_another_app_still_has_no_game(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client, "ada")
    save(client, me, {**run_body(SIX_KM, activity="walking"), "source": "file"})
    drawn(client, me, KEY, activity="running")
    assert client.get(f"/game/runs/{KEY}", headers=me).status_code == 404
    assert play(client, me)["counted_m"] == 0


def held_piece(client: TestClient, clock: Clock, said: str) -> Any:  # noqa: F811
    """Ada, a piece of her team's challenge she holds, and 1.5 km of hers run
    after that, saved as `said`: how to read what the team has of it."""
    ada, _, team = two(client)
    challenge = challenge_of(client, ada, team["id"])
    hold(client, ada, challenge["id"], 0)
    start = NOW + timedelta(hours=1)
    clock.at = start + timedelta(hours=1)
    save(client, ada, run_body([(1_500.0, 3.0)], start=start, activity=said))
    return ada, lambda: read(client, ada, challenge["id"])


@pytest.mark.parametrize("said", ["cycling", "walking"])
def test_back_and_forth_its_metres_count_once(
    client: TestClient,  # noqa: F811
    clock: Clock,  # noqa: F811
    said: str,
) -> None:
    ada, challenge = held_piece(client, clock, said)
    assert gave(challenge()) == ([] if said == "cycling" else [("ada", 0, 1_500)])
    for sport in ("running", "cycling", "hiking", "skiing", "running", "cycling"):
        drawn(client, ada, KEY, activity=sport)
        # Its team has them once and for all, its own total while it is on foot.
        assert gave(challenge()) == [("ada", 0, 1_500)]
        assert pieces_of(challenge())[0] == ("ada", 1_500, False)
        on_foot = sport in ("running", "hiking")
        assert play(client, ada)["counted_m"] == (1_500 if on_foot else 0)


def test_two_corrections_at_once_count_once(
    client: TestClient,  # noqa: F811
    clock: Clock,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    ada, challenge = held_piece(client, clock, "cycling")
    with database.connect() as conn:
        run = conn.execute(
            "UPDATE runs SET activity = 'running' RETURNING user_id"
        ).fetchone()
    assert run is not None
    both, evaluate = threading.Barrier(2), sport_corrected.evaluate

    def together(*args: Any) -> Any:
        game = evaluate(*args)
        both.wait(20)  # each has read the run, neither has written
        return game

    monkeypatch.setattr(sport_corrected, "evaluate", together)
    corrections = [
        threading.Thread(
            target=sport_corrected.sport_changed,
            args=(database, clock, None, run["user_id"], KEY),
        )
        for _ in range(2)
    ]
    for correction in corrections:
        correction.start()
    for correction in corrections:
        correction.join(40)
    assert "was not judged again" not in caplog.text
    assert gave(challenge()) == [("ada", 0, 1_500)]
    assert play(client, ada)["counted_m"] == 1_500


def test_each_of_two_teams_has_what_it_gives_it(
    client: TestClient,  # noqa: F811
    clock: Clock,  # noqa: F811
) -> None:
    # One team wants metres, the other a fast kilometre: a walk has no times.
    ada, _, metres = two(client)
    fast = team_of(client, ada, "The fast ones")
    far = challenge_of(client, ada, metres["id"])
    quick = challenge_of(client, ada, fast["id"], pieces=2, piece=FAST_KM)
    for challenge in (far, quick):
        hold(client, ada, challenge["id"], 0)
    start = NOW + timedelta(hours=1)
    clock.at = start + timedelta(hours=1)
    save(client, ada, run_body([(1_500.0, 3.6)], start=start, activity="walking"))
    assert gave(read(client, ada, quick["id"])) == []
    for sport in ("running", "walking", "running"):
        drawn(client, ada, KEY, activity=sport)
        assert gave(read(client, ada, far["id"])) == [("ada", 0, 1_500)]
        assert gave(read(client, ada, quick["id"])) == [("ada", 0, 1_000)]


def test_the_account_does_not_wait_for_strava(
    client: TestClient,  # noqa: F811
    clock: Clock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client, "ada")
    save(client, me, run_body(SIX_KM, activity="cycling"))
    with database.connect() as conn:
        run = conn.execute(
            "UPDATE runs SET activity = 'running' RETURNING user_id"
        ).fetchone()
    assert run is not None
    judging = threading.Thread(
        target=sport_corrected._play, args=(database, clock, run["user_id"], KEY)
    )
    with database.connect() as strava:
        # As it holds the run while it uploads it.
        strava.execute("SELECT 1 FROM runs FOR UPDATE")
        judging.start()
        until, waits = time.monotonic() + 20, None
        while waits is None and time.monotonic() < until:
            with database.connect() as conn:
                waits = conn.execute(
                    "SELECT 1 FROM pg_stat_activity WHERE wait_event_type = 'Lock'"
                    " AND datname = current_database()"
                ).fetchone()
        assert waits is not None
        with database.connect() as conn:
            conn.execute("SELECT 1 FROM users FOR UPDATE NOWAIT")
    judging.join(20)
    assert game_of(client, me)["best_s"] == SIX_KM_BEST


def test_two_of_the_same_time_still_count_once(
    client: TestClient,  # noqa: F811
) -> None:
    # The phone's saved as a ride, then the watch's as a run, of the same hour.
    me = signed_up(client, "ada")
    save(client, me, run_body(SIX_KM, activity="cycling"))
    save(client, me, run_body(SIX_KM, activity="running"), OTHER_KEY)
    drawn(client, me, KEY, activity="running")
    assert game_of(client, me)["reason"] == "overlap"
    assert play(client, me)["counted_m"] == game_of(client, me, OTHER_KEY)["counted_m"]


def test_the_day_keeps_its_cap(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client, "ada")
    morning = NOW - timedelta(days=1, hours=11)
    for n, (key, said) in enumerate(((KEY, "cycling"), (OTHER_KEY, "running"))):
        start = morning + timedelta(hours=7 * n)
        body = run_body([(70_000.0, 3.0)], start=start, activity=said, every_s=20)
        save(client, me, body, key)
    assert play(client, me)["counted_m"] == pytest.approx(70_000, abs=20)
    drawn(client, me, KEY, activity="running")
    assert game_of(client, me)["reason"] == "daily_cap"
    assert play(client, me)["counted_m"] == 120_000


def test_nobody_is_told(
    client: TestClient,  # noqa: F811
    expo: FakeExpo,  # noqa: F811
) -> None:
    ada, _, _ = two(client)
    save(client, ada, run_body(SIX_KM, activity="cycling"))
    drawn(client, ada, KEY, activity="running")
    assert game_of(client, ada)["unlocked"] and expo.sent == []


def test_a_failure_is_told_by_its_kind_and_leaves_the_other_part(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    def fails(*_: Any) -> None:
        raise ValueError("LINESTRING M (11.0 46.0 0)")

    me = signed_up(client, "ada")
    save(client, me, run_body(SIX_KM, activity="alpinism"))
    monkeypatch.setattr(sport_corrected, "evaluate", fails)
    drawn(client, me, KEY, activity="running")
    assert "was not judged again by Play: ValueError" in caplog.text
    assert "LINESTRING" not in caplog.text
    assert bests(database, KEY) != {}
