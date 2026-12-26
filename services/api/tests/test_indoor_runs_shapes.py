"""A run indoors added from Apple Health draws no piece of a group's shape
(TASK-672 part S2, ADR-0489): only a run recorded with MuW does."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient
from test_group_shapes import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the group shapes' tests)
    database,  # noqa: F401
    drew,
    error,
    expo,  # noqa: F401
    started,
    taken,
    three,
    wall,  # noqa: F401
)

from shaperoute_api.group_shapes import RUN_NOT_RECORDED

KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed"


def test_it_draws_no_piece(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, _cyd, group_id = three(client)
    shape_id = started(client, ada, group_id)["id"]
    taken(client, bob, shape_id, 1)
    wall.t += timedelta(hours=2)
    ended = wall.t - timedelta(minutes=1)
    saved = client.put(
        f"/me/indoor-runs/{KEY}",
        json={
            "activity": "running",
            "started_at": (ended - timedelta(hours=1)).isoformat(),
            "ended_at": ended.isoformat(),
            "distance_m": 8200,
        },
        headers=bob,
    )
    assert saved.status_code == 201, saved.text
    assert error(drew(client, bob, shape_id, 1, KEY), 422) == RUN_NOT_RECORDED
