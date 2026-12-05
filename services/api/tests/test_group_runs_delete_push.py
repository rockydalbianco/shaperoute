"""Who goes to a group run is told it is cancelled when its organiser
deletes the account, also when the push thread runs after the account is
gone (TASK-574): the organiser's name and the phones are read before the
delete, and only the sending waits."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_runs import (
    DAY,
    WallClock,
    database,  # noqa: F401  (the fixtures of the group runs' tests)
    expo,  # noqa: F401
    going,
    made,
    phone,
    pushes,
    signed_up,
    wall,  # noqa: F401
)
from test_push import FAST_HASHER, FakeExpo

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.push import Pusher

Task = Callable[[], Any]


class Later:
    """The push thread, held: its tasks run when the test says so."""

    def __init__(self) -> None:
        self.tasks: list[Task] = []

    def __call__(self, task: Task) -> None:
        self.tasks.append(task)

    def run(self) -> None:
        while self.tasks:
            self.tasks.pop(0)()


@pytest.fixture
def later() -> Later:
    return Later()


@pytest.fixture
def client(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,  # noqa: F811
    later: Later,
) -> TestClient:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    app.state.pusher = Pusher(
        database, Expo(send=expo), run=later, later=lambda *_: None
    )
    return TestClient(app)


def test_who_went_is_told_when_the_push_thread_runs_after_the_delete(
    client: TestClient,
    database: Database,  # noqa: F811
    expo: FakeExpo,  # noqa: F811
    later: Later,
) -> None:
    ada, bob = signed_up(client, "ada", push=True), signed_up(client, "bob", push=True)
    upcoming = made(client, ada, title="Upcoming", starts_in=DAY)
    going(client, bob, upcoming["id"])
    later.run()
    expo.sent.clear()
    assert client.delete("/me", headers=ada).status_code == 204
    with database.connect() as conn:
        assert conn.execute("SELECT count(*) FROM group_runs").fetchone()["count"] == 0
    later.run()
    assert pushes(expo) == [
        (
            phone("bob"),
            "ada cancelled Upcoming.",
            {"kind": "group_run_cancelled", "group_run_id": upcoming["id"]},
        )
    ]
