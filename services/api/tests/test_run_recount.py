"""A run whose sport comes after it (TASK-707, ADR-0511), in a real PostgreSQL.
An app older than TASK-707 saves every run without its sport, and says it a
moment later with the drawing: a fast sport is then counted again, whole, and
a run on foot stays exactly as it was saved. The tracks are those of
test_track_speeds.py."""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from typing import Any

import pytest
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
from test_track_speeds import DOWNHILL_HOME, FAST, START_MS, Fix, metres, ridden, wave

from shaperoute_api import run_recount
from shaperoute_api.db import Database
from shaperoute_api.recent_runs import MAX_AGE_S, RecentRuns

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


def test_it_is_the_run_the_new_app_saves_at_once(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    fixes = ridden(FAST)
    saved(client, me, fixes)
    drawn(client, me, activity="skiing")
    told = saved(client, me, fixes, OTHER_KEY, activity="skiing")
    # Said at once, nothing has to wait for it.
    assert len(held(client)) == 0
    late, at_once = whole(client, me), whole(client, me, OTHER_KEY)
    for run in (late, at_once):
        for own in ("id", "title", "post"):
            run.pop(own, None)
    assert late == at_once
    assert told["distance_m"] == late["distance_m"] and late["duration_s"] == 2700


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
    drawn(client, me, activity=activity)
    assert {**whole(client, me), "activity": "running"} == before
    assert len(held(client)) == 0


def test_only_the_first_sport_said_counts_it_again(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    fixes = ridden(DOWNHILL_HOME)
    short = saved(client, me, fixes)["distance_m"]
    # A drawing that says no sport says nothing of it.
    drawn(client, me)
    assert len(held(client)) == 1
    drawn(client, me, activity="running")
    drawn(client, me, activity="cycling")
    assert whole(client, me)["distance_m"] == short
    # And one counted again is not cut when its sport is changed.
    saved(client, me, fixes, OTHER_KEY)
    drawn(client, me, OTHER_KEY, activity="cycling")
    long = whole(client, me, OTHER_KEY)["distance_m"]
    drawn(client, me, OTHER_KEY, activity="running")
    assert whole(client, me, OTHER_KEY)["distance_m"] == long > short


def test_a_drawing_refused_does_not_lose_the_ride(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me, ridden(DOWNHILL_HOME))
    drawn(client, me, status=422, activity="cycling", title="x" * 500)
    drawn(client, me, activity="cycling")
    assert whole(client, me)["duration_s"] == 3000


def test_the_drawing_is_kept_before_the_run_is_counted_again(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Who publishes does not wait for it: the drawing is written and answered.
    seen: list[Any] = []
    count = run_recount.recorded

    def recorded(*args: Any) -> Any:
        with database.connect() as conn:
            seen.append(conn.execute("SELECT activity FROM runs").fetchone())
        return count(*args)

    me = signed_up(client)
    saved(client, me, ridden(DOWNHILL_HOME))
    monkeypatch.setattr(run_recount, "recorded", recorded)
    drawn(client, me, activity="cycling")
    assert [row["activity"] for row in seen] == ["cycling"]


def test_a_failure_leaves_the_run_and_no_position_in_the_log(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    def fails(*_: Any) -> None:
        raise ValueError("LINESTRING M (11.3 46.0 0)")

    me = signed_up(client)
    short = saved(client, me, ridden(DOWNHILL_HOME))["distance_m"]
    monkeypatch.setattr(run_recount, "recorded", fails)
    with caplog.at_level(logging.DEBUG):
        drawn(client, me, activity="cycling")
    assert whole(client, me)["distance_m"] == short
    assert "a run was not counted again: ValueError" in caplog.text
    assert "LINESTRING" not in caplog.text and "46.0" not in caplog.text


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
    me = signed_up(client)
    fixes = ridden(DOWNHILL_HOME)
    runs = RecentRuns()

    def count_as(activity: Any, run_id: int, user_id: int) -> int:
        from json import dumps

        runs.hold(user_id, KEY, run_id, dumps(request(fixes)))
        run_recount.count_again(
            runs, database, lambda: datetime.now(UTC), user_id, KEY, activity
        )
        return int(whole(client, me)["distance_m"])

    short = saved(client, me, fixes)["distance_m"]
    with database.connect() as conn:
        row = conn.execute("SELECT id, user_id FROM runs").fetchone()
        assert row is not None
    # Another row of the key, another account, a sport the run no longer has.
    assert count_as("running", row["id"], row["user_id"]) == short
    assert count_as("cycling", row["id"], row["user_id"]) == short
    drawn(client, me, activity="cycling")
    long = whole(client, me)["distance_m"]
    assert long > short
    assert count_as("cycling", row["id"] + 1, row["user_id"]) == long
    assert count_as("cycling", row["id"], row["user_id"] + 1) == long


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


def test_the_oldest_leave_when_the_room_is_over() -> None:
    texts = [f"{n}" * 3 + bytes(range(n, n + 60)).hex() for n in range(8)]
    runs = RecentRuns(max_bytes=400)
    for n, text in enumerate(texts):
        runs.hold(1, str(n), n, text)
        runs.hold(1, str(n), n, text)  # sent twice, held once
    assert 1 <= len(runs) < len(texts)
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
    assert len(runs) == 1 and runs.take(2, "a") is not None
