"""Who booked a yoga class is told it is cancelled (TASK-574 part B,
ADR-0447), in a real PostgreSQL: by its teacher before the start, or with
the teacher's account; once, never to the teacher nor to who is kept apart
from the teacher, and never for a class started or cancelled already. The
account is deleted all the same when the push fails."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_push import FAST_HASHER, FakeExpo, push_on, put_token
from test_yoga_classes import (
    MINUTE,
    NOW,
    WallClock,
    booked,
    database,  # noqa: F401  (the fixtures of the classes' tests)
    made,
    signed_up,
    teacher,
    wall,  # noqa: F401
)

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.notification_list import NotificationList
from shaperoute_api.push import TEXTS, Pusher, PushEvent, data_of, text_of

Headers = dict[str, str]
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
def expo() -> FakeExpo:
    return FakeExpo()


@pytest.fixture
def later() -> Later:
    return Later()


@pytest.fixture
def client(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    later: Later,
) -> TestClient:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    pusher = Pusher(database, Expo(send=expo), run=later, later=lambda *_: None)
    # The bell, as install_notification_list hangs it on the app's pusher.
    pusher.listeners.append(NotificationList(database, wall).record)
    app.state.pusher = pusher
    return TestClient(app)


def phone(name: str) -> str:
    return f"ExponentPushToken[phone-of-{name}]"


def with_phone(client: TestClient, headers: Headers, name: str, **more: Any) -> None:
    push_on(client, headers)
    assert put_token(client, headers, phone(name), **more).status_code == 204


def pushes(expo: FakeExpo) -> list[tuple[str, str, dict[str, str]]]:
    return [(m["to"], m["body"], m["data"]) for m in expo.sent]


def public_id(client: TestClient, headers: Headers) -> str:
    return str(client.get("/me", headers=headers).json()["public_id"])


# --- The texts ---


def test_the_push_names_the_teacher_and_the_class_and_opens_it() -> None:
    class_id = uuid4()
    event = PushEvent(
        "yoga_class_cancelled",
        1,
        2,
        text="Morning flow",
        key=str(class_id),
        yoga_class_id=class_id,
    )
    assert set(TEXTS["yoga_class_cancelled"]) == {"en", "de", "it", "es", "fr"}
    assert text_of(event, "ada", "it") == "ada ha annullato la lezione «Morning flow»."
    assert text_of(event, "ada", None) == "ada cancelled the class “Morning flow”."
    assert data_of(event, class_id, "ada") == {
        "kind": "yoga_class_cancelled",
        "yoga_class_id": str(class_id),
    }


# --- Cancelled by the teacher ---


def test_cancelling_a_class_tells_who_booked_once(
    client: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    later: Later,
) -> None:
    ada = teacher(client, database, wall, "ada")
    with_phone(client, ada, "ada")
    bob, cleo, dan = (signed_up(client, n) for n in ("bob", "cleo", "dan"))
    with_phone(client, bob, "bob", language="it")
    with_phone(client, cleo, "cleo")
    with_phone(client, dan, "dan")
    flow = made(client, ada)
    other = made(client, ada, title="Evening flow")
    booked(client, bob, flow["id"])
    booked(client, cleo, flow["id"])
    booked(client, dan, other["id"])
    # Cleo blocks the teacher after booking: she is not told.
    answer = client.put(f"/users/{public_id(client, ada)}/block", headers=cleo)
    assert answer.status_code == 204, answer.text
    assert client.delete(f"/yoga-classes/{flow['id']}", headers=ada).status_code == 204
    later.run()
    assert pushes(expo) == [
        (
            phone("bob"),
            "ada ha annullato la lezione «Morning flow».",
            {"kind": "yoga_class_cancelled", "yoga_class_id": flow["id"]},
        )
    ]
    # The bell says it too, and opens the class.
    (line,) = client.get("/notifications", headers=bob).json()["notifications"]
    assert line["kind"] == "yoga_class_cancelled"
    assert line["opens"] == {
        "kind": "yoga_class_cancelled",
        "yoga_class_id": flow["id"],
    }
    # Cancelled again: done already, nobody told again.
    assert client.delete(f"/yoga-classes/{flow['id']}", headers=ada).status_code == 204
    later.run()
    assert len(pushes(expo)) == 1


# --- With the teacher's account ---


def test_deleting_the_teacher_tells_who_booked_a_class_not_started(
    client: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    later: Later,
) -> None:
    """The push thread runs after the account is gone: the teacher's name
    was read before, so the push still says it."""
    ada = teacher(client, database, wall, "ada")
    bob = signed_up(client, "bob")
    with_phone(client, bob, "bob")
    upcoming = made(client, ada, title="Upcoming")
    started = made(client, ada, title="Started", starts_in=30 * MINUTE)
    cancelled = made(client, ada, title="Cancelled")
    for one in (upcoming, started, cancelled):
        booked(client, bob, one["id"])
    assert client.delete(f"/yoga-classes/{cancelled['id']}", headers=ada).is_success
    later.run()
    expo.sent.clear()
    wall.t = NOW + 31 * MINUTE
    assert client.delete("/me", headers=ada).status_code == 204
    with database.connect() as conn:
        assert (
            conn.execute("SELECT count(*) FROM yoga_classes").fetchone()["count"] == 0
        )
    later.run()
    assert pushes(expo) == [
        (
            phone("bob"),
            "ada cancelled the class “Upcoming”.",
            {"kind": "yoga_class_cancelled", "yoga_class_id": upcoming["id"]},
        )
    ]


def test_the_account_goes_when_the_push_fails(
    client: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    class Broken:
        def notify(self, event: PushEvent) -> None:
            raise RuntimeError("no push today")

    ada = teacher(client, database, wall, "ada")
    bob = signed_up(client, "bob")
    booked(client, bob, made(client, ada)["id"])
    client.app.state.pusher = Broken()  # type: ignore[attr-defined]
    assert client.delete("/me", headers=ada).status_code == 204
    with database.connect() as conn:
        assert (
            conn.execute("SELECT count(*) FROM yoga_classes").fetchone()["count"] == 0
        )
