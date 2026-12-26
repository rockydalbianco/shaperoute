"""A sport corrected after «Save» (TASK-707), in a real PostgreSQL: «Play» judges
the activity again as the sport it has now, and its personal bests are there if
its first sport kept none. What it gave stays: the shapes, and once alone the
metres of its team."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_drawings import drawn
from test_game_api import (
    KEY,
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
    NOW,
    Clock,
    challenge_of,
    client,  # noqa: F401  (the fixtures of the challenges' tests)
    clock,  # noqa: F401
    database,  # noqa: F401
    expo,  # noqa: F401
    gave,
    hold,
    read,
    two,
)
from test_push import FakeExpo, signed_up

from shaperoute_api import drawings, sport_corrected
from shaperoute_api.db import Database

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


@pytest.mark.parametrize("legs", [SIX_KM, SIX_KM + BY_CAR], ids=["run", "then by car"])
@pytest.mark.parametrize("said", ["cycling", "walking", "alpinism"])
def test_corrected_to_a_run_it_is_the_run_said_at_once(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    said: str,
    legs: list[tuple[float, float]],
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    save(client, ada, run_body(legs, activity=said), KEY)
    assert game_of(client, ada)["best_s"] == {}
    drawn(client, ada, KEY, activity="running")
    save(client, bob, run_body(legs, activity="running"), OTHER_KEY)
    judged = game_of(client, ada)
    assert judged == game_of(client, bob, OTHER_KEY)
    assert judged["counted"] and judged["best_s"] == SIX_KM_BEST
    assert judged["unlocked"] == SIX_KM_UNLOCKS
    assert play(client, ada) == play(client, bob)
    # A day of mountaineering keeps no bests; the run it was has them.
    assert bests(database, KEY) == bests(database, OTHER_KEY) != {}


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


@pytest.mark.parametrize("said", ["cycling", "walking"])
def test_its_team_has_its_metres_once(
    client: TestClient,  # noqa: F811
    clock: Clock,  # noqa: F811
    said: str,
) -> None:
    ada, _, team = two(client)
    challenge = challenge_of(client, ada, team["id"])
    hold(client, ada, challenge["id"], 0)
    start = NOW + timedelta(hours=1)
    clock.at = start + timedelta(hours=1)
    save(client, ada, run_body([(1_500.0, 3.0)], start=start, activity=said))
    before = [] if said == "cycling" else [("ada", 0, 1_500)]
    assert gave(read(client, ada, challenge["id"])) == before
    for sport in ("running", "hiking", "cycling", "running"):
        drawn(client, ada, KEY, activity=sport)
        assert gave(read(client, ada, challenge["id"])) == [("ada", 0, 1_500)]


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
