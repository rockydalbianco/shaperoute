"""A run whose sport comes after it (TASK-707, ADR-0511), in a real PostgreSQL.
An app older than TASK-707 saves every run without its sport, and says it a
moment later with the drawing; an owner may correct it. A fast sport is then
counted again, whole, and a run on foot stays exactly as it was saved. The
tracks are those of test_track_speeds.py."""

from __future__ import annotations

import logging
import threading
import time
from datetime import timedelta
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from test_drawings import (
    KEY,
    OTHER_KEY,
    WallClock,
    api,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    signed_up,
    wall,  # noqa: F401
)
from test_gear import add, put_on
from test_gear_limit import limit_lines
from test_track_speeds import (
    DOWNHILL_HOME,
    FAST,
    FLIGHT,
    LIFT,
    START_MS,
    Fix,
    metres,
    ridden,
    wave,
)

from shaperoute_api import drawings, run_recount
from shaperoute_api.db import Database
from shaperoute_api.recent_runs import MAX_AGE_S, RecentRuns
from shaperoute_api.ski_extract import SkiLine, write_tiles

Headers = dict[str, str]
# Forty minutes on foot, then a quarter of an hour in a car: not stopped.
ON_FOOT = wave(2.9, 0.4, 2400, 120, 3)
BY_CAR = [v for n in range(3) for v in wave(20, 3, 260, 90, n) + [0.0] * 40]


def request(fixes: list[Fix], **changes: Any) -> dict[str, Any]:
    """What the phone sends: no sport, unless `changes` says one."""
    return {
        "track": [
            {
                "point": list(point),
                "time_ms": START_MS + 1000 * second,
                "accuracy_m": 5.0,
                "altitude_m": 900.0 + second % 40,
            }
            for point, second in fixes
        ],
        "pauses": [],
        "points": None,
        "similarity": None,
        **changes,
    }


def saved(
    client: TestClient,  # noqa: F811
    me: Headers,
    fixes: list[Fix],
    key: str = KEY,
    **changes: Any,
) -> dict[str, Any]:
    answer = client.put(
        f"/me/activities/{key}", json=request(fixes, **changes), headers=me
    )
    assert answer.status_code == 201, answer.text
    return dict(answer.json())


def whole(
    client: TestClient, me: Headers, key: str = KEY  # noqa: F811
) -> dict[str, Any]:
    return dict(client.get(f"/me/activities/{key}", headers=me).json())


def held(client: TestClient) -> RecentRuns:  # noqa: F811
    runs = client.app.state.recent_runs  # type: ignore[attr-defined]
    assert isinstance(runs, RecentRuns)
    return runs


@pytest.fixture(autouse=True)
def tried_again_at_once(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(run_recount, "AGAIN_S", 0.01)


def user_ids(database: Database) -> list[int]:  # noqa: F811
    with database.connect() as conn:
        rows = conn.execute("SELECT id FROM users ORDER BY id").fetchall()
    return [row["id"] for row in rows]


def counted_again(
    client: TestClient, database: Database, user_id: int  # noqa: F811
) -> None:
    """As a drawing that says «cycling» asks for it."""
    run_recount.count_again(
        Request({"type": "http", "app": client.app}),
        database,
        WallClock(),
        user_id,
        KEY,
        "cycling",
    )


def bests(client: TestClient, me: Headers) -> dict[tuple[str, str], int]:  # noqa: F811
    mine = client.get("/me", headers=me).json()["public_id"]
    seen = client.get(f"/users/{mine}", headers=me).json()["personal_bests"]
    return {(b["sport"], b["distance"]): b["seconds"] for b in seen}


def test_a_ride_is_counted_again_when_its_drawing_says_it_was_one(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    fixes = ridden(DOWNHILL_HOME)
    # As every sport was saved before: ten minutes of descent are missing.
    first = saved(client, me, fixes)
    assert first["distance_m"] < 20_000 and first["duration_s"] == 2401
    # The figures of its post come before the drawing, as the app sends them.
    stats = client.put(f"/me/activities/{KEY}/stats", json={"kcal": 700}, headers=me)
    assert stats.status_code == 200, stats.text
    splits = len(stats.json()["splits_km"])

    drawing = drawn(client, me, activity="cycling")
    now = whole(client, me)
    assert now["distance_m"] >= 0.99 * metres([point for point, _ in fixes])
    assert now["duration_s"] == 3000 and now["activity"] == "cycling"
    assert now["started_at"] == first["started_at"]
    assert ("cycling", "20k") in bests(client, me)
    # And what was copied from it: the line of the post, and its splits.
    post = client.get(f"/drawings/{drawing['id']}", headers=me).json()
    assert len(post["track"]) == len(now["track"]) > 2700
    assert len(post["stats"]["splits_km"]) >= splits + 8
    assert post["stats"]["kcal"] == 700
    assert len(held(client)) == 0


def a_ride() -> tuple[str, dict[str, Any], dict[str, Any]]:
    """Along a route, with a pause of its own and one of the app's."""
    fixes = ridden(DOWNHILL_HOME)
    route = [list(point) for point, _ in fixes[::20]]
    pauses = [
        {"from_ms": START_MS + 1000 * at, "to_ms": START_MS + 1000 * (at + 60)}
        for at in (900, 2700)
    ]
    pauses[1]["auto"] = True
    run = request(fixes, points=route, similarity=0.9, pauses=pauses)
    return "cycling", run, {"kcal": 700, "cadence_spm": 80}


def a_day_on_skis(ski_dir: Path) -> tuple[str, dict[str, Any], dict[str, Any]]:
    """Its first lift and its first piste have a name."""
    fixes = ridden(FAST)
    up = [point for point, second in fixes if second <= len(LIFT)]
    down = [point for point, second in fixes if len(LIFT) <= second <= len(LIFT) + 180]
    write_tiles(
        [
            SkiLine(1, "lift", "chair_lift", "Seggiovia Test", tuple(up)),
            SkiLine(2, "piste", "intermediate", "Pista Test", tuple(down)),
        ],
        ski_dir,
    )
    part = {"n": 1, "moving_s": 180, "metres": 3000, "height_m": 500}
    parts = [
        {
            **part,
            "kind": kind,
            "start_ms": START_MS + 1000 * start,
            "end_ms": START_MS + 1000 * end,
        }
        for kind, start, end in (("lift", 0, 360), ("descent", 360, 540))
    ]
    return "skiing", request(fixes), {"ski_parts": parts}


def a_flight() -> tuple[str, dict[str, Any], dict[str, Any]]:
    return "paragliding", request(ridden(FLIGHT)), {"kcal": 300}


def kept(database: Database, key: str) -> dict[str, Any]:  # noqa: F811
    """All the database has of the run, but what is its own."""
    with database.connect() as conn:
        run = conn.execute("SELECT * FROM runs WHERE key = %s", (key,)).fetchone()
        assert run is not None
        rows = {
            table: conn.execute(
                f"SELECT * FROM {table} WHERE run_id = %s", (run["id"],)
            ).fetchall()
            for table in ("drawings", "run_bests", "run_stats")
        }
    (drawing,), (stats,) = rows["drawings"], rows["run_stats"]
    return {
        "run": {k: v for k, v in run.items() if k not in ("id", "key")},
        "drawing": {k: v for k, v in drawing.items() if k not in ("id", "run_id")},
        "bests": sorted(
            (b["sport"], b["distance"], b["seconds"]) for b in rows["run_bests"]
        ),
        # Null and not there are the same to who reads them.
        "stats": {k: v for k, v in stats["stats"].items() if v is not None},
    }


@pytest.mark.parametrize("name", ["ride", "skis", "flight"])
def test_it_is_the_run_the_new_app_saves_at_once(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    tmp_path: Path,
    name: str,
) -> None:
    activity, run, stats = {
        "ride": a_ride,
        "skis": lambda: a_day_on_skis(tmp_path),
        "flight": a_flight,
    }[name]()
    client.app.state.ski_dir = tmp_path  # type: ignore[attr-defined]
    me = signed_up(client)
    # In the order of the app: the run, its figures, its drawing.
    for key, said in ((KEY, {}), (OTHER_KEY, {"activity": activity})):
        path = f"/me/activities/{key}"
        assert client.put(path, json={**run, **said}, headers=me).status_code == 201
        # Said at once, nothing has to wait for it.
        assert len(held(client)) == (0 if said else 1)
        answer = client.put(f"{path}/stats", json=stats, headers=me)
        assert answer.status_code == 200, answer.text
        drawn(client, me, key, activity=activity)
    late, at_once = kept(database, KEY), kept(database, OTHER_KEY)
    for part, whole_part in at_once.items():
        assert late[part] == whole_part, part
    # And they are the runs meant: scored, named, with where they took off.
    assert at_once["run"]["duration_s"] >= 2700
    assert (at_once["run"]["score"] is not None) == (name == "ride")
    assert (at_once["run"]["takeoff_point"] is not None) == (name == "flight")
    if name == "skis":
        names = at_once["run"]["ski_names"]
        assert [lift["name"] for lift in names["lifts"]] == ["Seggiovia Test"]
        assert [piste["name"] for piste in names["pistes"]] == ["Pista Test"]
    else:
        assert at_once["run"]["ski_names"] is None


@pytest.mark.parametrize("way_home", [[], BY_CAR], ids=["alone", "then by car"])
@pytest.mark.parametrize("activity", ["running", "walking", "inline_skating"])
def test_a_run_stays_exactly_as_it_was_saved(
    client: TestClient,  # noqa: F811
    activity: str,
    way_home: list[float],
) -> None:
    me = signed_up(client)
    saved(client, me, ridden(ON_FOOT + way_home))
    before = whole(client, me)
    # The car is not in it: some eight kilometres in forty minutes.
    assert before["distance_m"] < 8_500 and before["duration_s"] <= 2_410
    # But it was held: it could have been a ride.
    assert len(held(client)) == (1 if way_home else 0)
    drawn(client, me, activity=activity)
    assert {**whole(client, me), "activity": "running"} == before
    # On foot it still can: who left a wrong sport may correct it for an hour.
    assert len(held(client)) == (1 if way_home else 0)


@pytest.mark.parametrize("said", [{}, {"activity": "running"}], ids=["old app", "new"])
def test_a_sport_corrected_within_the_hour_counts_it_again_once(
    client: TestClient,  # noqa: F811
    said: dict[str, str],
) -> None:
    me = signed_up(client)
    fixes = ridden(DOWNHILL_HOME)
    short = saved(client, me, fixes, **said)["distance_m"]
    # Shared without its sport, then as a walk: still on foot, still held.
    drawn(client, me)
    drawn(client, me, activity="walking")
    assert whole(client, me)["distance_m"] == short
    assert len(held(client)) == 1
    drawn(client, me, activity="cycling")
    long = whole(client, me)["distance_m"]
    assert long >= 0.99 * metres([point for point, _ in fixes]) > short
    assert len(held(client)) == 0
    # Once counted again it is not cut when its sport is changed.
    drawn(client, me, activity="running")
    assert whole(client, me)["distance_m"] == long


def test_a_drawing_refused_does_not_lose_the_ride(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me, ridden(DOWNHILL_HOME))
    drawn(client, me, status=422, activity="cycling", title="x" * 500)
    drawn(client, me, activity="cycling")
    assert whole(client, me)["duration_s"] == 3000


def test_who_publishes_has_the_answer_before_the_run_is_counted_again(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[str] = []
    count = run_recount.recorded

    async def watched(scope: Any, receive: Any, send: Any) -> None:
        async def sent(message: Any) -> None:
            await send(message)
            seen.append(message["type"] + (" …" if message.get("more_body") else ""))

        await client.app(scope, receive, sent)

    def recorded(*args: Any) -> Any:
        seen.append("counted again")
        return count(*args)

    me = signed_up(client)
    saved(client, me, ridden(DOWNHILL_HOME))
    monkeypatch.setattr(run_recount, "recorded", recorded)
    monkeypatch.setattr(drawings, "sport_changed", lambda *_: seen.append("judged"))
    drawn(TestClient(watched), me, activity="cycling")
    answer = ["http.response.start", "http.response.body"]
    assert seen == [*answer, "counted again", "judged"]
    assert whole(client, me)["duration_s"] == 3000


def test_play_does_not_read_the_metres_found_again(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The shape game judges the run when it is saved and when its sport changes
    # (test_sport_corrected.py), by its sport: the recount gives it nothing.
    monkeypatch.setattr(drawings, "sport_changed", lambda *_: None)
    me = signed_up(client)
    saved(client, me, ridden(ON_FOOT + BY_CAR))

    def play() -> tuple[Any, Any]:
        mine = client.get("/game/me", headers=me).json()
        return mine, client.get(f"/game/runs/{KEY}", headers=me).json()

    before = play()
    assert before[0]["counted_m"] > 8_000 and before[1]["unlocked"]
    drawn(client, me, activity="cycling")
    assert whole(client, me)["distance_m"] > 20_000
    assert play() == before


def test_the_gear_its_new_metres_take_past_a_limit_is_told(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    fixes = ridden(DOWNHILL_HOME)
    short = saved(client, me, fixes)["distance_m"]
    # Past already, past with the metres that were missing, and not yet.
    limits = (short - 1_000, short + 1_000, short + 100_000)
    items = [add(client, me, name=f"{limit}", limit_m=limit) for limit in limits]
    put_on(client, me, [item["id"] for item in items])
    assert len(limit_lines(client, me)) == 1
    drawn(client, me, activity="cycling")
    told = [line["opens"]["gear_id"] for line in limit_lines(client, me)]
    assert sorted(told) == sorted(item["id"] for item in items[:2])


def test_the_parts_of_a_day_are_read_on_its_new_track(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # They are kept a while by when the figures were written (ski_day_parts.py).
    me = signed_up(client)
    saved(client, me, ridden(FAST))
    client.put(f"/me/activities/{KEY}/stats", json={"kcal": 700}, headers=me)
    wall.t += timedelta(seconds=5)
    drawn(client, me, activity="skiing")
    with database.connect() as conn:
        row = conn.execute("SELECT updated_at FROM run_stats").fetchone()
    assert row is not None and row["updated_at"] == wall.t


def test_a_failure_leaves_the_run_and_no_position_in_the_log(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    tries: list[int] = []

    def fails(*_: Any) -> None:
        tries.append(1)
        raise ValueError("LINESTRING M (11.3 46.0 0)")

    me = signed_up(client)
    short = saved(client, me, ridden(DOWNHILL_HOME))["distance_m"]
    monkeypatch.setattr(run_recount, "recorded", fails)
    with caplog.at_level(logging.DEBUG):
        drawn(client, me, activity="cycling")
    assert whole(client, me)["distance_m"] == short
    assert "a run was not counted again: ValueError" in caplog.text
    assert "LINESTRING" not in caplog.text and "46.0" not in caplog.text
    # It would fail again: only what the database did not take is tried again.
    assert len(tries) == 1


@pytest.mark.parametrize("failures", [1, 2])
@pytest.mark.parametrize("step", ["_write", "keep_run_bests"])
def test_a_step_the_database_does_not_take_is_tried_once_more(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    step: str,
    failures: int,
) -> None:
    me = signed_up(client)
    fixes = ridden(DOWNHILL_HOME)
    short = saved(client, me, fixes)["distance_m"]
    real, left = getattr(run_recount, step), [failures]

    def busy(*args: Any) -> Any:
        real(*args)  # written, and then all of the step is undone
        if left[0] > 0:
            left[0] -= 1
            raise psycopg.OperationalError("no connection free")

    monkeypatch.setattr(run_recount, step, busy)
    drawn(client, me, activity="cycling")
    told = [r.getMessage() for r in caplog.records if "a run " in r.getMessage()]
    long = whole(client, me)["distance_m"] > short
    twenty_km = ("cycling", "20k") in bests(client, me)
    if failures == 1:
        assert long and twenty_km and told == []
    elif step == "_write":
        assert not long and not twenty_km
        assert told == ["a run was not counted again: OperationalError"]
    else:
        # The run is whole, and the log says what is not.
        assert long and not twenty_km
        assert told == [
            "a run counted again keeps the splits, bests and score it had:"
            " OperationalError"
        ]


def test_after_a_restart_the_ride_stays_as_it_was(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    before = api(database, wall)
    me = signed_up(before)
    short = saved(before, me, ridden(DOWNHILL_HOME))["distance_m"]
    after = api(database, wall)
    drawn(after, me, activity="cycling")
    now = whole(after, me)
    assert (now["distance_m"], now["activity"]) == (short, "cycling")


def test_a_run_gone_or_changed_meanwhile_is_not_written(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me, you = signed_up(client), other(client)
    mine, yours = user_ids(database)
    runs = held(client)
    saved(client, me, ridden(DOWNHILL_HOME))
    was = runs.take(mine, KEY)
    assert was is not None

    def late(user_id: int = mine) -> dict[str, Any]:
        """The run after a recount of the first one saved, that comes late."""
        runs.hold(user_id, KEY, was.run_id, was.body_json)
        counted_again(client, database, user_id)
        assert len(runs) == 0
        return whole(client, me)

    # On foot by now: it stays short.
    short = whole(client, me)
    assert late() == short
    # Asked by another account: not its own to write.
    drawn(client, me, activity="cycling")
    assert late(yours) == {**short, "activity": "cycling"}
    # Deleted: nothing comes back.
    client.delete(f"/me/activities/{KEY}", headers=me)
    assert "distance_m" not in late()
    # Another one saved under the same key, of the same sport.
    saved(client, me, ridden(FAST), activity="cycling")
    another = whole(client, me)
    assert late() == another
    assert client.get(f"/me/activities/{KEY}", headers=you).status_code == 404


def test_the_sport_is_the_one_the_run_has_when_it_is_counted(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # Changed again in a moment, from the ride that asked for it to a flight:
    # it has where it took off.
    me = signed_up(client)
    fixes = ridden(FLIGHT)
    saved(client, me, fixes)
    with database.connect() as conn:
        conn.execute("UPDATE runs SET activity = 'paragliding'")
    counted_again(client, database, *user_ids(database))
    now = whole(client, me)
    assert now["distance_m"] >= 0.99 * metres([point for point, _ in fixes])
    with database.connect() as conn:
        row = conn.execute("SELECT takeoff_point FROM runs").fetchone()
    assert row is not None and row["takeoff_point"] is not None


def test_a_run_deleted_while_its_splits_are_counted_leaves_nothing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    me = signed_up(client)
    saved(client, me, ridden(DOWNHILL_HOME))
    count = run_recount.counted

    def counted(*args: Any) -> Any:
        # No lock is held here: with one this would wait for ever.
        client.delete(f"/me/activities/{KEY}", headers=me)
        return count(*args)

    monkeypatch.setattr(run_recount, "counted", counted)
    drawn(client, me, activity="cycling")
    assert "not counted again" not in caplog.text
    with database.connect() as conn:
        for table in ("runs", "run_bests", "run_stats", "drawings"):
            assert conn.execute(f"SELECT 1 FROM {table}").fetchone() is None


def test_it_gives_way_to_who_holds_the_rows(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    caplog: pytest.LogCaptureFixture,
) -> None:
    # An account being deleted has its drawings first, and then wants its runs.
    me = signed_up(client)
    short = saved(client, me, ridden(DOWNHILL_HOME))["distance_m"]
    drawn(client, me)
    with database.connect() as conn:
        conn.execute("UPDATE runs SET activity = 'cycling'")
    with database.connect() as conn:
        conn.execute("SELECT 1 FROM drawings FOR UPDATE")
        began = time.monotonic()
        gives_way = threading.Thread(
            target=counted_again, args=(client, database, *user_ids(database))
        )
        gives_way.start()
        gives_way.join(10)
        assert not gives_way.is_alive() and time.monotonic() - began < 5
    assert "a run was not counted again: LockNotAvailable" in caplog.text
    assert whole(client, me)["distance_m"] == short


def test_only_a_run_whose_sport_matters_is_held(
    client: TestClient,  # noqa: F811
) -> None:
    me, you = signed_up(client), other(client)
    saved(client, me, ridden(ON_FOOT))
    assert len(held(client)) == 0
    saved(client, me, ridden(DOWNHILL_HOME), OTHER_KEY)
    saved(client, you, ridden(DOWNHILL_HOME), OTHER_KEY)
    assert len(held(client)) == 2
    # Gone with the run, and with the account.
    client.delete(f"/me/activities/{OTHER_KEY}", headers=me)
    assert len(held(client)) == 1
    assert client.delete("/me", headers=you).status_code == 204
    assert len(held(client)) == 0
    # One that says a fast sport at once has nothing to wait for.
    saved(client, me, ridden(DOWNHILL_HOME), OTHER_KEY, activity="cycling")
    assert len(held(client)) == 0


# --- What waits in memory ---


def test_what_is_held_is_taken_once_and_not_after_an_hour() -> None:
    clock = [0.0]
    runs = RecentRuns(clock=lambda: clock[0])
    runs.hold(1, "a", 7, '{"title": "è"}')
    assert runs.take(2, "a") is None and runs.take(1, "b") is None
    taken = runs.take(1, "a")
    assert taken is not None
    assert (taken.run_id, taken.body_json) == (7, '{"title": "è"}')
    assert runs.take(1, "a") is None
    runs.hold(1, "a", 7, "{}")
    clock[0] = MAX_AGE_S - 1
    runs.sweep()
    assert len(runs) == 1
    # With nobody asking for it.
    clock[0] = MAX_AGE_S
    runs.sweep()
    assert len(runs) == 0


def test_the_oldest_leave_when_the_room_is_over(
    caplog: pytest.LogCaptureFixture,
) -> None:
    texts = [f"{n}" * 3 + bytes(range(n, n + 60)).hex() for n in range(8)]
    runs = RecentRuns(max_bytes=400)
    for n, text in enumerate(texts):
        runs.hold(1, str(n), n, text)
        runs.hold(1, str(n), n, text)  # sent twice, held once
    assert 1 <= len(runs) < len(texts)
    # Told as a number alone: not whose, nor which.
    told = [record.getMessage() for record in caplog.records]
    assert set(told) == {
        "no room to hold 1 runs until their sport comes",
        "3 runs waiting for their sport take over half of 400 bytes",
    }
    assert runs.take(1, "0") is None
    last = runs.take(1, "7")
    assert last is not None and last.body_json == texts[7]
    # One too big for all the room is not held, and makes room for the next.

    nothing = RecentRuns(max_bytes=0)
    nothing.hold(1, "a", 1, "{}")
    assert len(nothing) == 0


def test_an_account_is_forgotten_alone() -> None:
    runs = RecentRuns()
    for user, key in ((1, "a"), (1, "b"), (2, "a")):
        runs.hold(user, key, 1, "{}")
    runs.forget_account(1)
    assert len(runs) == 1
    # Its last run, still being saved while it goes, is not held either.
    runs.hold(1, "c", 1, "{}")
    assert len(runs) == 1 and runs.take(2, "a") is not None


def test_what_is_too_old_goes_by_itself() -> None:
    runs = RecentRuns(max_age_s=0.05)
    runs.hold(1, "a", 1, "{}")
    until = time.monotonic() + 10
    while len(runs) > 0 and time.monotonic() < until:
        time.sleep(0.01)
    assert len(runs) == 0


def test_with_no_thread_to_put_it_out_nothing_is_held(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def no_thread(_: threading.Timer) -> None:
        raise RuntimeError("can't start new thread")

    runs = RecentRuns()
    with monkeypatch.context() as patch:
        patch.setattr(threading.Timer, "start", no_thread)
        # In the middle of a save: it must not stop it.
        runs.hold(1, "a", 1, "{}")
        assert len(runs) == 0 and runs.take(1, "a") is None
    runs.hold(1, "b", 1, "{}")
    assert runs.take(1, "b") is not None
