"""The rows of the bell older than KEPT_DAYS go at most once every
CLEAN_EVERY, not with every row written (TASK-543 part B, ADR-0429): a row
gone stale stays a few minutes, never shown, and goes with the first row
written once CLEAN_EVERY has passed. In a real PostgreSQL, on a clock the
test moves."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)
from test_notification_list import bell, kept, user_id

from shaperoute_api.db import Database
from shaperoute_api.notification_list import CLEAN_EVERY, KEPT_DAYS, NotificationList
from shaperoute_api.push import PushEvent


def test_the_rows_too_old_go_at_most_once_every_clean_every(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    me_id = user_id(database, "Runner_42")
    rows = NotificationList(database, wall)

    def piece(n: int) -> None:
        rows.record(PushEvent("piece_done", me_id, me_id, number=n))

    piece(1)
    # The second row cleans, a few minutes before the first one is stale.
    wall.t += timedelta(days=KEPT_DAYS) - timedelta(minutes=5)
    piece(2)
    assert kept(database) == 2
    # The first one is stale now; the third row comes before CLEAN_EVERY.
    wall.t += CLEAN_EVERY - timedelta(minutes=4)
    piece(3)
    assert kept(database) == 3
    # Kept a while, but shown nowhere: not in the list, not in the count.
    seen = bell(client, me)
    assert len(seen["notifications"]) == 2 and seen["unread"] == 2
    answer = client.get("/notifications/unread", headers=me)
    assert answer.status_code == 200 and answer.json()["unread"] == 2
    # CLEAN_EVERY after the last cleaning, the next row takes it away.
    wall.t += timedelta(minutes=4)
    piece(4)
    assert kept(database) == 3
    assert len(bell(client, me)["notifications"]) == 3


def test_the_first_row_of_a_list_cleans(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    signed_up(client)
    me_id = user_id(database, "Runner_42")
    NotificationList(database, wall).record(
        PushEvent("piece_done", me_id, me_id, number=1)
    )
    wall.t += timedelta(days=KEPT_DAYS)
    # Another list, as after a restart: its first row cleans at once.
    NotificationList(database, wall).record(
        PushEvent("piece_done", me_id, me_id, number=2)
    )
    assert kept(database) == 1


def test_clean_every_is_far_shorter_than_kept_days() -> None:
    assert timedelta(0) < CLEAN_EVERY <= timedelta(hours=1)
    assert CLEAN_EVERY < timedelta(days=KEPT_DAYS)
