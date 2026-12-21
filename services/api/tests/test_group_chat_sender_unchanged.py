"""Who wrote a message of a group's chat is the same answer after TASK-556
(ADR-0440) as before it: `photo_url` now comes from follows._person, and
group_chat._sender only takes it. Key by key and in their order, for an app
of before and for one that says «photo_urls», in the page, its news, the
answer of a message sent and the list of the chats. In a real PostgreSQL,
with Expo faked."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi.testclient import TestClient
from test_group_chat import (  # noqa: F401  (the fixtures of the chat's tests)
    client,
    database,
    expo,
    media,
    wall,
)
from test_group_chat_photo_urls import URLS, answers, pictured
from test_group_runs import public_id

from shaperoute_api.avatars import avatar_url
from shaperoute_api.db import Database
from shaperoute_api.follows import SMALL_PHOTOS


def sender_of_before(db: Database, public: str, photo: bool) -> dict[str, Any]:
    """The sender as group_chat._sender made it before TASK-556: PersonBody's
    fields, then the address from the picture's version; with `photo` the
    small picture in base64."""
    with db.connect() as conn:
        row = conn.execute(
            "SELECT u.username, p.jpeg, p.updated_at FROM users u"
            " JOIN profile_photos p ON p.user_id = u.id WHERE u.public_id = %s",
            (public,),
        ).fetchone()
    assert row is not None
    return {
        "public_id": public,
        "username": row["username"],
        "photo": SMALL_PHOTOS.of(bytes(row["jpeg"])) if photo else None,
        "photo_url": avatar_url(UUID(public), row["updated_at"]),
    }


def test_the_sender_is_the_answer_of_before(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    group, ada, bob = pictured(client)
    ada_id = public_id(client, ada)
    for extra, photo in (({}, True), (URLS, False)):
        expected = sender_of_before(database, ada_id, photo)
        for name, (_, sender) in answers(client, group, ada, bob, extra).items():
            assert sender == expected, (name, extra)
            assert list(sender) == list(expected), (name, extra)
