"""A workout added from Apple Health takes part in no contest (TASK-672
part S, ADR-0489): saved as imported (`source` `file`), its post cannot be
entered, whichever of the three it is. With `muw` in its place the entry
would be taken: that is what this file is for."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_contest_entries import refused
from test_contest_themes import entered, entering, themed
from test_contests import (
    Headers,
    WallClock,
    client,  # noqa: F401  (the fixtures of the contest's tests)
    database,  # noqa: F401
    expo,  # noqa: F401
    pusher,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.contest_entries import NOT_ENTRANT
from shaperoute_api.db import Database

KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed"


def times(clock: WallClock) -> dict[str, str]:
    """An hour of workout ended a minute ago."""
    ended = clock.t - timedelta(minutes=1)
    return {
        "started_at": (ended - timedelta(hours=1)).isoformat(),
        "ended_at": ended.isoformat(),
    }


# The three as the phone sends them, without their times, and the same
# recorded with MuW.
KINDS: list[tuple[str, dict[str, Any], dict[str, Any]]] = [
    ("gym-sessions", {"source": "file"}, {}),
    (
        "stretch-sessions",
        {"source": "file", "routine": "appleHealth", "minutes": 60, "exercises": 0},
        {"routine": "morning", "minutes": 10, "exercises": 10},
    ),
    (
        "pool-swims",
        {"source": "file", "pool_length_m": 25, "lengths": 60},
        {"pool_length_m": 25, "lengths": 60},
    ),
]


def posted(
    app: TestClient,
    headers: Headers,
    clock: WallClock,
    path: str,
    body: dict[str, Any],
) -> str:
    saved = app.put(f"/me/{path}/{KEY}", json={**times(clock), **body}, headers=headers)
    assert saved.status_code == 201, saved.text
    drawing = app.put(
        f"/me/activities/{KEY}/drawing",
        json={"title": "From my watch", "visibility": "everyone"},
        headers=headers,
    )
    assert drawing.status_code == 200, drawing.text
    return str(drawing.json()["id"])


@pytest.mark.parametrize(("path", "imported", "recorded"), KINDS)
def test_its_post_cannot_enter_the_contest(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    path: str,
    imported: dict[str, Any],
    recorded: dict[str, Any],
) -> None:
    ada = signed_up(client, "ada")
    contest_id = themed(database, wall)
    wall.t += timedelta(days=1)
    drawing = posted(client, ada, wall, path, imported)
    answer = entering(client, ada, contest_id, drawing)
    assert refused(answer) == (409, "not_entrant", NOT_ENTRANT)
    assert entered(database) == []


@pytest.mark.parametrize(("path", "imported", "recorded"), KINDS)
def test_the_same_recorded_with_muw_can(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    path: str,
    imported: dict[str, Any],
    recorded: dict[str, Any],
) -> None:
    # The proof that the refusal above is of the source, not of the sport.
    ada = signed_up(client, "ada")
    contest_id = themed(database, wall)
    wall.t += timedelta(days=1)
    drawing = posted(client, ada, wall, path, recorded)
    answer = entering(client, ada, contest_id, drawing)
    assert answer.status_code < 300, answer.text
