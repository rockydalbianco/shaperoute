"""The warm-up sets of a workout at the gym (TASK-623 part B1, ADR-0484):
marked by the runner before the sets of an exercise with the bar, kept and
shown with the workout, counted by no record, volume, level or leaderboard.
An app that does not send the mark gets the answers of before."""

from __future__ import annotations

import json
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_drawings import (
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    signed_up,
    wall,  # noqa: F401
)
from test_gym import (
    FIXTURES,
    GYM_KEY,
    after_the_workout,  # noqa: F401
    kept,
    reading,
    workout,
)
from test_gym_levels import expected, profile_levels

from shaperoute_api.gym_history import estimated_1rm
from shaperoute_api.gym_sessions import GymSessionRequestBody, GymSetBody

Headers = dict[str, str]
KEYS = iter(f"ef{n:014x}" for n in range(1, 10_000))


def warmed_up(**changes: Any) -> dict[str, Any]:
    body = json.loads(
        (FIXTURES / "gym-session-warmup.json").read_text(encoding="utf-8")
    )
    return {**body, **changes}


def bench(reps: int, kg: float, at_s: int, **more: Any) -> dict[str, Any]:
    return {
        "exercise": "bench_press",
        "kind": "load",
        "reps": reps,
        "load_kg": kg,
        "at_s": at_s,
        "live": True,
        **more,
    }


def warm(reps: int, kg: float, at_s: int) -> dict[str, Any]:
    return bench(reps, kg, at_s, warmup=True)


def saved(app: TestClient, headers: Headers, sets: list[dict[str, Any]]) -> str:
    key = next(KEYS)
    kept(app, headers, key, sets=sets)
    return key


def history(app: TestClient, headers: Headers) -> Any:
    answer = app.get(
        "/me/gym-history", params={"exercise": "bench_press"}, headers=headers
    )
    assert answer.status_code == 200, answer.text
    return answer.json()


def board(app: TestClient, headers: Headers) -> Any:
    answer = app.get(
        "/gym/leaderboard", params={"exercise": "bench_press"}, headers=headers
    )
    assert answer.status_code == 200, answer.text
    return answer.json()


# --- The contract, without a database ---


def test_the_example_is_the_workout_with_three_warm_up_sets() -> None:
    body = GymSessionRequestBody.model_validate(warmed_up())
    marked = [item for item in body.sets if item.warmup]
    assert [(item.reps, item.load_kg) for item in marked] == [
        (8, 30),
        (5, 42.5),
        (2, 50),
    ]
    # Before the first set of the bench press, and the rest is the example.
    first = next(
        n for n, item in enumerate(body.sets) if item.exercise == "bench_press"
    )
    assert all(item.warmup for item in body.sets[first : first + 3])
    plain = [item for item in warmed_up()["sets"] if not item.get("warmup")]
    assert {**warmed_up(), "sets": plain} == workout()


def test_an_app_of_before_sends_no_mark() -> None:
    body = GymSessionRequestBody.model_validate(workout())
    assert all(item.warmup is None for item in body.sets)
    # «False» is as no mark at all.
    assert GymSetBody.model_validate(bench(5, 60, 900, warmup=False)).warmup is False


@pytest.mark.parametrize(
    "item",
    [
        {"exercise": "pull_up", "kind": "bodyweight", "reps": 6},
        {"exercise": "plank", "kind": "timed", "duration_s": 60},
        {"exercise": "treadmill", "kind": "cardio", "duration_s": 600},
    ],
)
def test_only_a_load_set_is_a_warm_up(item: dict[str, Any]) -> None:
    with pytest.raises(ValidationError, match="only a load set"):
        GymSetBody.model_validate({**item, "at_s": 60, "live": True, "warmup": True})


# --- With the database ---


def test_the_mark_is_kept_and_answered_only_when_true(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    path = f"/me/gym-sessions/{GYM_KEY}"
    answer = client.put(path, json=warmed_up(), headers=me)
    assert answer.status_code == 201, answer.text
    assert answer.json()["sets"] == warmed_up()["sets"]
    assert client.get(path, headers=me).json() == answer.json()


def test_an_app_of_before_gets_the_answers_of_before(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    path = f"/me/gym-sessions/{GYM_KEY}"
    answer = client.put(path, json=workout(), headers=me)
    assert answer.status_code == 201, answer.text
    assert answer.json()["sets"] == workout()["sets"]
    assert not any("warmup" in item for item in answer.json()["sets"])
    # «False» sent is kept as no mark: answered without it.
    other_key = next(KEYS)
    sets = [{**item, "warmup": False} for item in workout()["sets"]]
    assert kept(client, me, other_key, sets=sets)["sets"] == workout()["sets"]
    # The post shows the sets as before.
    drawing = drawn(client, me, GYM_KEY, title="Push day")
    seen = client.get(f"/drawings/{drawing['id']}/exercises", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert seen.json()["sets"] == workout()["sets"]


def test_the_post_shows_the_warm_up_sets_marked(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    kept(client, me, sets=warmed_up()["sets"])
    drawing = drawn(client, me, GYM_KEY, title="Push day")
    seen = client.get(f"/drawings/{drawing['id']}/exercises", headers=reading(reader))
    assert seen.status_code == 200, seen.text
    assert seen.json()["sets"] == warmed_up()["sets"]


def test_a_warm_up_set_reaches_no_level(client: TestClient) -> None:  # noqa: F811
    me, reader = signed_up(client), other(client)
    # The example's levels are the same with its warm-up sets.
    kept(client, me, sets=warmed_up()["sets"])
    assert profile_levels(client, me, reader) == expected(workout()["sets"])
    # A warm-up heavier than every set counted is still no level.
    you = signed_up(client, email="warm@example.com", username="warm_runner")
    saved(client, you, [warm(1, 140, 600), bench(5, 40, 700)])
    assert profile_levels(client, you, reader) == expected([bench(5, 40, 700)])


def test_a_warm_up_set_makes_no_point_and_no_record(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    first = saved(client, me, [warm(1, 100, 600), bench(5, 60, 700)])
    only_warm = saved(client, me, [warm(8, 30, 600), warm(5, 42.5, 660)])
    body = history(client, me)
    # Both workouts are there, with their sets as kept.
    shown = {item["id"]: item for item in body["workouts"]}
    assert set(shown) == {first, only_warm}
    assert shown[first]["sets"] == [warm(1, 100, 600), bench(5, 60, 700)]
    # The point is the set counted, 60 kg × 5; the workout of warm-ups has
    # none.
    assert [point["workout"] for point in body["points"]] == [first]
    assert body["points"][0]["value"] == round(estimated_1rm(60, 5), 2)
    assert "value" not in shown[only_warm]
    records = {record["kind"]: record for record in body["records"]}
    assert records["heaviest_kg"]["value"] == 60
    assert records["most_reps"]["value"] == 5
    assert records["best_volume_kg"]["value"] == 300
    assert records["best_estimate_kg"]["value"] == round(estimated_1rm(60, 5), 2)


def test_the_history_is_the_same_without_warm_up_sets(
    client: TestClient,  # noqa: F811
) -> None:
    me, you = signed_up(client), other(client)
    kept(client, me, sets=warmed_up()["sets"])
    kept(client, you)
    mine, yours = history(client, me), history(client, you)
    assert mine["points"] == yours["points"]
    assert mine["records"] == yours["records"]
    assert mine["workouts"][0]["value"] == yours["workouts"][0]["value"]


def test_a_warm_up_set_is_on_no_leaderboard(
    client: TestClient,  # noqa: F811
) -> None:
    me, you = signed_up(client), other(client)
    mine = saved(client, me, [warm(1, 120, 600), bench(1, 80, 700)])
    drawn(client, me, mine, title="Gym", visibility="everyone")
    yours = saved(client, you, [bench(1, 90, 700)])
    drawn(client, you, yours, title="Gym", visibility="everyone")
    rows = board(client, me)["rows"]
    assert [(row["user"]["username"], row["value"]) for row in rows] == [
        ("other_runner", 90.0),
        ("Runner_42", 80.0),
    ]
