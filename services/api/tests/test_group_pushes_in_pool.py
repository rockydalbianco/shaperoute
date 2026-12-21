"""The pushes of the groups outside their requests (TASK-543 part B,
ADR-0429): a message of a group's chat, a new outing, the outings cancelled
when their organiser leaves, a group deleted answer with nothing told yet
and one task where the pushes run; that task tells who it told before. One
event that fails stops none of the others, and nothing reaches the caller.
In a real PostgreSQL, with Expo faked; who is told, with which words, stays
in the tests of each module, which run the task at once."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_chat import group_pushes, hikers, made, sent
from test_group_outings import group_of, member_of, outing, sent_to, user
from test_group_runs import going, phone, rows
from test_messages import FAST_HASHER, WallClock
from test_push import FakeExpo

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.push import Pusher, PushEvent


class Pool:
    """Where the pusher's tasks wait until the test runs them."""

    def __init__(self) -> None:
        self.tasks: list[Callable[[], None]] = []

    def __call__(self, task: Callable[[], None]) -> object:
        self.tasks.append(task)
        return None

    def drain(self) -> None:
        """Every task, those the tasks queue too."""
        while self.tasks:
            self.tasks.pop(0)()


@pytest.fixture
def wall() -> WallClock:
    return WallClock()


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


@pytest.fixture
def expo() -> FakeExpo:
    return FakeExpo()


@pytest.fixture
def pool() -> Pool:
    return Pool()


@pytest.fixture
def told() -> list[PushEvent]:
    """Every event the pusher's listeners heard, as the bell hears them."""
    return []


@pytest.fixture
def client(
    database: Database,
    wall: WallClock,
    expo: FakeExpo,
    pool: Pool,
    told: list[PushEvent],
) -> TestClient:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    pusher = Pusher(database, Expo(send=expo), run=pool, later=lambda *_: None)
    pusher.listeners.append(told.append)
    app.state.pusher = pusher
    return TestClient(app)


def quiet(pool: Pool, expo: FakeExpo, told: list[PushEvent]) -> None:
    """What came before the step tested, told and forgotten."""
    pool.drain()
    expo.sent.clear()
    told.clear()


def nothing_told_yet(pool: Pool, expo: FakeExpo, told: list[PushEvent]) -> None:
    """The request answered with one task waiting, and nothing of it run:
    no listener, no query of a recipient, nothing sent."""
    assert len(pool.tasks) == 1
    assert told == []
    assert expo.sent == []


def user_id(database: Database, name: str) -> int:
    (row,) = rows(database, "SELECT id FROM users WHERE username = %s", name)
    return int(row["id"])


def test_a_message_answers_before_its_pushes(
    client: TestClient, pool: Pool, expo: FakeExpo, told: list[PushEvent]
) -> None:
    group, ada, _, _ = hikers(client)
    quiet(pool, expo, told)
    sent(client, ada, group, "On the summit at nine")
    nothing_told_yet(pool, expo, told)
    pool.drain()
    assert sorted(to for to, _ in group_pushes(expo)) == [phone("bob"), phone("cleo")]
    assert [event.kind for event in told] == ["group_message"] * 2


def test_a_new_outing_answers_before_its_pushes(
    client: TestClient, pool: Pool, expo: FakeExpo, told: list[PushEvent]
) -> None:
    ada, bea, cleo = (user(client, n, push=True) for n in ("ada", "bea", "cleo"))
    group_id = group_of(client, ada)
    for who in (bea, cleo):
        member_of(client, ada, group_id, who)
    quiet(pool, expo, told)
    outing(client, bea, group_id)
    nothing_told_yet(pool, expo, told)
    pool.drain()
    assert len(sent_to(expo, "ada")) == 1 and len(sent_to(expo, "cleo")) == 1
    assert sent_to(expo, "bea") == []
    assert [event.kind for event in told] == ["group_outing_new"] * 2


def test_the_outings_cancelled_on_leaving_answer_before_their_pushes(
    client: TestClient, pool: Pool, expo: FakeExpo, told: list[PushEvent]
) -> None:
    ada, bea, cleo = (user(client, n, push=True) for n in ("ada", "bea", "cleo"))
    group_id = group_of(client, ada)
    for who in (bea, cleo):
        member_of(client, ada, group_id, who)
    mine = outing(client, bea, group_id)
    going(client, cleo, mine["id"])
    quiet(pool, expo, told)
    answer = client.delete(f"/groups/{group_id}/membership", headers=bea)
    assert answer.status_code == 204, answer.text
    nothing_told_yet(pool, expo, told)
    pool.drain()
    assert sent_to(expo, "cleo") == ["bea cancelled Cima Tosa at dawn."]


def test_a_group_deleted_answers_before_its_pushes(
    client: TestClient, pool: Pool, expo: FakeExpo, told: list[PushEvent]
) -> None:
    group, ada, _, _ = hikers(client)
    quiet(pool, expo, told)
    assert client.delete(f"/groups/{group}", headers=ada).status_code == 204
    nothing_told_yet(pool, expo, told)
    pool.drain()
    assert [event.kind for event in told] == ["group_deleted"] * 2
    assert sorted(to for to, _, _ in _sent(expo)) == [phone("bob"), phone("cleo")]


def test_a_write_that_tells_nobody_queues_nothing(
    client: TestClient, pool: Pool, expo: FakeExpo, told: list[PushEvent]
) -> None:
    ada = user(client, "ada", push=True)
    group = made(client, ada)
    quiet(pool, expo, told)
    # Alone in the group: a message tells nobody.
    sent(client, ada, group, "Anyone?")
    assert pool.tasks == [] and told == [] and expo.sent == []


def test_one_event_that_fails_stops_none_of_the_others(
    client: TestClient, database: Database, expo: FakeExpo
) -> None:
    for name in ("ada", "bob", "cleo"):
        user(client, name, push=True)
    ada, bob, cleo = (user_id(database, n) for n in ("ada", "bob", "cleo"))

    def blocked(_: Any, actor: int, recipient: int) -> bool:
        if recipient == bob:
            raise RuntimeError("the database went away")
        return False

    heard: list[int] = []
    pusher = Pusher(
        database,
        Expo(send=expo),
        run=lambda task: task(),
        later=lambda *_: None,
        blocked=blocked,
    )
    pusher.listeners.append(lambda event: heard.append(event.recipient_id))
    expo.sent.clear()
    pusher.notify_all(
        [
            PushEvent("group_message", ada, recipient, text="Hi", key=str(recipient))
            for recipient in (bob, cleo)
        ]
    )
    assert heard == [bob, cleo]
    assert [to for to, _, _ in _sent(expo)] == [phone("cleo")]


def test_a_pool_that_fails_reaches_no_caller(database: Database) -> None:
    def broken(_: Callable[[], None]) -> object:
        raise RuntimeError("the pool is shut")

    pusher = Pusher(database, run=broken, later=lambda *_: None)
    pusher.notify_all([PushEvent("group_message", 1, 2, text="Hi", key="k")])
    # And none at all asks nothing of the pool.
    pusher.notify_all([])


def _sent(expo: FakeExpo) -> list[tuple[str, str, dict[str, str]]]:
    return [(m["to"], m["body"], m["data"]) for m in expo.sent]
