"""The workouts of Apple Health with no route, added as activities without
a track (TASK-672 part S, ADR-0489): a workout at the gym without sets, a
yoga or stretching session without a routine, a swim in a pool, each saved
with `source` `file` as an imported run. They carry the heart rate the watch
wrote, say «Imported» wherever a run says its source, and stay out of the
levels, the badges and the game."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    public_id,
    signed_up,
    wall,  # noqa: F401
)
from test_gym import FIXTURES, GYM_KEY, by_hand, workout
from test_pool_swims import POOL_KEY, THIS_APP
from test_stretching_api import STRETCH_KEY

from shaperoute_api.db import Database
from shaperoute_api.gym_sessions import GymSessionRequestBody
from shaperoute_api.health_imports import HEALTH_AHEAD
from shaperoute_api.pool_swims import PoolSwimRequestBody
from shaperoute_api.reads import READS_HEADER
from shaperoute_api.stretch_sessions import (
    HEALTH_ROUTINE,
    StretchSessionRequestBody,
)

Headers = dict[str, str]


def example(name: str, **changes: Any) -> dict[str, Any]:
    body = json.loads((FIXTURES / name).read_text(encoding="utf-8"))
    return {**body, **changes}


def gym(**changes: Any) -> dict[str, Any]:
    return example("gym-session-health.json", **changes)


def yoga(**changes: Any) -> dict[str, Any]:
    return example("stretch-session-health.json", **changes)


def swim(**changes: Any) -> dict[str, Any]:
    return example("pool-swim-health.json", **changes)


# The three as the phone sends them: path, key, example.
KINDS = [
    ("gym-sessions", GYM_KEY, gym),
    ("stretch-sessions", STRETCH_KEY, yoga),
    ("pool-swims", POOL_KEY, swim),
]


def reading(headers: Headers) -> Headers:
    return {**headers, READS_HEADER: THIS_APP}


@pytest.fixture(autouse=True)
def after_the_workouts(wall: WallClock) -> None:  # noqa: F811
    # The examples are of 2026-11-05, the latest ended at 17:45.
    wall.t = datetime(2026, 11, 5, 18, 10, tzinfo=UTC)


def kept(app: TestClient, headers: Headers, path: str, key: str, body: Any) -> Any:
    answer = app.put(f"/me/{path}/{key}", json=body, headers=headers)
    assert answer.status_code == 201, answer.text
    return answer.json()


# --- The contract, without a database ---


def test_the_examples_are_requests() -> None:
    workout_ = GymSessionRequestBody.model_validate(gym())
    assert (workout_.source, workout_.sets, workout_.heart_avg_bpm) == ("file", [], 118)
    session = StretchSessionRequestBody.model_validate(yoga())
    assert (session.source, session.routine, session.exercises) == (
        "file",
        HEALTH_ROUTINE,
        0,
    )
    assert (session.heart_avg_bpm, session.heart_max_bpm) == (96, 131)
    pool = PoolSwimRequestBody.model_validate(swim())
    assert (pool.source, pool.distance_m()) == ("file", 1500)


def test_an_app_of_before_says_no_source_and_it_is_muw() -> None:
    assert GymSessionRequestBody.model_validate(workout()).source == "muw"
    plain = example("stretch-session.json")
    assert StretchSessionRequestBody.model_validate(plain).source == "muw"
    assert PoolSwimRequestBody.model_validate(example("pool-swim.json")).source == "muw"


@pytest.mark.parametrize(
    "changes",
    [
        # Apple Health keeps no sets; MuW's timer and plans were not there.
        {"sets": workout()["sets"]},
        {"pauses": [{"from_s": 10, "to_s": 20}]},
        {"rests": 2, "rest_s": 120},
        {"plan": "ab12cd34ef56ab78"},
        {"stretch": {"routine": "afterGym", "minutes": 5, "seconds": 300, "done": 5}},
        # Both or neither, the average not above the maximum.
        {"heart_max_bpm": None},
        {"heart_avg_bpm": 170, "heart_max_bpm": 160},
    ],
)
def test_a_gym_workout_of_another_app_has_its_times_and_heart_only(
    changes: dict[str, Any],
) -> None:
    with pytest.raises(ValidationError):
        GymSessionRequestBody.model_validate(gym(**changes))


def test_only_a_workout_of_another_app_goes_without_sets_by_hand() -> None:
    # Written by hand, it still needs its sets (TASK-484).
    with pytest.raises(ValidationError, match="has its sets"):
        GymSessionRequestBody.model_validate(by_hand(sets=[]))


@pytest.mark.parametrize(
    "changes",
    [
        {"routine": "morning"},
        {"exercises": 3},
        {"pauses": [{"from_s": 10, "to_s": 20}]},
        {"heart_max_bpm": None},
        {"heart_avg_bpm": 140, "heart_max_bpm": 131},
        {"heart_avg_bpm": 29},
        {"heart_max_bpm": 231},
        {"source": "manual"},
    ],
)
def test_a_session_of_another_app_follows_no_routine(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        StretchSessionRequestBody.model_validate(yoga(**changes))


@pytest.mark.parametrize(
    "changes",
    [
        # A session MuW guided has no heart rate, and not Health's routine.
        {"heart_avg_bpm": 96, "heart_max_bpm": 131},
        {"routine": HEALTH_ROUTINE},
    ],
)
def test_a_session_muw_guided_is_as_before(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        StretchSessionRequestBody.model_validate(
            example("stretch-session.json", **changes)
        )


@pytest.mark.parametrize(
    "changes",
    [
        {"pauses": [{"from_s": 10, "to_s": 20}]},
        {"source": "manual"},
        # The pool is never made up: without it, no swim.
        {"pool_length_m": None},
        {"lengths": 0},
    ],
)
def test_a_swim_of_another_app_has_its_pool_and_no_pauses(
    changes: dict[str, Any],
) -> None:
    with pytest.raises(ValidationError):
        PoolSwimRequestBody.model_validate(swim(**changes))


# --- Saved as an imported run ---


@pytest.mark.parametrize(("path", "key", "body"), KINDS)
def test_it_is_saved_once_as_imported_with_its_heart_rate(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    path: str,
    key: str,
    body: Any,
) -> None:
    me = signed_up(client)
    saved = kept(client, me, path, key, body(heart_shown=False))
    assert (saved["heart_avg_bpm"], saved["heart_max_bpm"]) == (
        body()["heart_avg_bpm"],
        body()["heart_max_bpm"],
    )
    assert saved["heart_shown"] is False
    # The same workout of Apple Health has the same key: sent again, it
    # stays as it was, and it is one activity.
    again = client.put(f"/me/{path}/{key}", json=body(heart_avg_bpm=90), headers=me)
    assert again.status_code == 200, again.text
    assert again.json() == saved
    mine = client.get("/me/activities", headers=reading(me)).json()["activities"]
    assert [(a["id"], a["source"]) for a in mine] == [(key, "file")]
    with database.connect() as conn:
        row = conn.execute("SELECT source, track FROM runs").fetchone()
        assert row is not None
        assert (row["source"], row["track"]) == ("file", None)


@pytest.mark.parametrize(("path", "key", "body"), KINDS)
def test_the_key_of_one_recorded_with_muw_is_not_added_again(
    client: TestClient,  # noqa: F811
    path: str,
    key: str,
    body: Any,
) -> None:
    # What MuW recorded keeps its source: the import of its key changes
    # nothing (200, as saved).
    me = signed_up(client)
    recorded = {
        "gym-sessions": workout(),
        "stretch-sessions": example("stretch-session.json"),
        "pool-swims": example("pool-swim.json"),
    }[path]
    first = kept(client, me, path, key, recorded)
    again = client.put(f"/me/{path}/{key}", json=body(), headers=me)
    assert again.status_code == 200, again.text
    assert again.json() == first
    mine = client.get("/me/activities", headers=reading(me)).json()["activities"]
    assert [(a["id"], a["source"]) for a in mine] == [(key, "muw")]


@pytest.mark.parametrize(("path", "key", "body"), KINDS)
def test_one_of_another_app_ends_before_now(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    path: str,
    key: str,
    body: Any,
) -> None:
    me = signed_up(client)
    ended = datetime.fromisoformat(body()["ended_at"])
    # What Apple Health holds is over: not the day a recording may be
    # ahead (CLOCK_AHEAD), only the minutes two clocks differ by.
    wall.t = ended - HEALTH_AHEAD - timedelta(seconds=1)
    answer = client.put(f"/me/{path}/{key}", json=body(), headers=me)
    assert answer.status_code == 422, answer.text
    assert "of another app ends before now" in answer.json()["error"]["message"]
    wall.t = ended - HEALTH_AHEAD
    assert client.put(f"/me/{path}/{key}", json=body(), headers=me).status_code == 201


def test_one_recorded_with_muw_may_still_be_a_day_ahead(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    wall.t = datetime.fromisoformat(workout()["started_at"]) - timedelta(hours=23)
    answer = client.put(f"/me/gym-sessions/{GYM_KEY}", json=workout(), headers=me)
    assert answer.status_code == 201, answer.text


# --- Published: «Imported», and out of the levels and the badges ---


@pytest.mark.parametrize(("path", "key", "body"), KINDS)
def test_its_post_says_imported_and_makes_no_badge(
    client: TestClient,  # noqa: F811
    path: str,
    key: str,
    body: Any,
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me, path, key, body())
    drawing = drawn(client, me, key, title="From my watch")
    seen = client.get(f"/drawings/{drawing['id']}", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert seen.json()["source"] == "file"
    profile = client.get(f"/users/{public_id(client, me)}", headers=reading(reader))
    assert profile.status_code == 200, profile.text
    assert profile.json()["badges"] == []
    assert profile.json()["gym_levels"] == []


def test_the_gym_workout_shows_no_sets_and_reaches_no_level(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me, "gym-sessions", GYM_KEY, gym())
    drawing = drawn(client, me, GYM_KEY, title="Gym")
    path = f"/drawings/{drawing['id']}/exercises"
    mine = client.get(path, headers=reading(me)).json()
    assert (mine["sets"], mine["new_levels"]) == ([], [])
    theirs = client.get(path, headers=reading(reader)).json()
    assert (theirs["heart_avg_bpm"], theirs["heart_max_bpm"]) == (118, 164)


def test_the_session_shows_its_heart_rate_by_show_heart_rate(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me, "stretch-sessions", STRETCH_KEY, yoga(heart_shown=False))
    drawing = drawn(client, me, STRETCH_KEY, title="Yoga")
    path = f"/drawings/{drawing['id']}/stretch"
    mine = client.get(path, headers=reading(me)).json()
    assert (mine["heart_avg_bpm"], mine["heart_max_bpm"]) == (96, 131)
    theirs = client.get(path, headers=reading(reader))
    assert theirs.status_code == 200, theirs.text
    assert not any(name.startswith("heart_") for name in theirs.json())
    assert theirs.json()["routine"] == HEALTH_ROUTINE


def test_a_session_muw_guided_answers_no_heart_rate_as_before(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved = kept(
        client, me, "stretch-sessions", STRETCH_KEY, example("stretch-session.json")
    )
    assert not any(name.startswith("heart_") for name in saved)


def test_none_of_them_enters_the_game_or_the_bests(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client)
    for path, key, body in KINDS:
        kept(client, me, path, key, body())
        drawn(client, me, key, title="From my watch")
    with database.connect() as conn:
        for table in ("game_runs", "run_bests"):
            row = conn.execute(f"SELECT count(*) AS n FROM {table}").fetchone()
            assert row is not None
            assert row["n"] == 0, table
        rows = conn.execute("SELECT source FROM runs").fetchall()
        assert [row["source"] for row in rows] == ["file", "file", "file"]
