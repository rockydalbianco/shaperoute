"""The members' pictures at their addresses in the bell and the mail
(TASK-556 part B, ADR-0440): who acted in a line of the bell, who a
conversation is with, in the list and in the conversation, and who
published a post attached carry `photo_url` beside `photo`. An app that says
«photo_urls» in X-MuW-Reads gets `photo` null and no JPEG is read for it; an
app of before gets every answer as before, with the address beside. In a
real PostgreSQL, with Expo faked."""

from __future__ import annotations

import base64
import re
from datetime import timedelta
from typing import Any
from uuid import UUID

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_comment_author_photos import with_picture
from test_message_posts import (  # noqa: F401  (the fixtures of the posts' tests)
    WITH,
    client,
    database,
    expo,
    posted,
    resend,
    talking,
    wall,
)
from test_messages import Headers, box, page, pid

from shaperoute_api.avatars import avatar_url
from shaperoute_api.db import Database
from shaperoute_api.follows import SMALL_PHOTOS
from shaperoute_api.notification_list import NotificationList

# A JPEG of a member read: profile_photos is `p` wherever a person is.
A_JPEG = re.compile(r"\bp\.jpeg\b")


def reads(urls: bool) -> Headers:
    """What the app says: it shows a post attached, and with `urls` the
    pictures from their addresses."""
    return {"X-MuW-Reads": "post, PHOTO_URLS " if urls else "post"}


def person_of_before(db: Database, public: str, photo: bool) -> dict[str, Any]:
    """A person as the answers made it before TASK-556, with the address
    after it; with `photo` the small picture in base64."""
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


def pictured(app: TestClient) -> tuple[Headers, Headers, str]:
    """Ada, with a picture, in a conversation with Bob; she asked to follow
    him (a line of his bell) and sent him a post of hers."""
    # The posts' tests put their pusher after the app was made: the bell
    # listens to it from here (notification_list.install_notification_list).
    state: Any = app.app.state  # type: ignore[attr-defined]
    bell = NotificationList(state.accounts.database, state.accounts.now)
    state.pusher.listeners.append(bell.record)
    ada, bob = talking(app)
    with_picture(app, ada)
    on = app.put("/me/approve-followers", json={"approve_followers": True}, headers=bob)
    assert on.is_success, on.text
    asked = app.post(f"/users/{pid(app, bob)}/follow", headers=ada)
    assert asked.is_success, asked.text
    return ada, bob, posted(app, ada)


def answers(
    app: TestClient, ada: Headers, bob: Headers, post: str, urls: bool
) -> dict[str, dict[str, Any]]:
    """Ada in each answer of part B, every request from an app that says
    reads(urls)."""
    mine, his = {**ada, **reads(urls)}, {**bob, **reads(urls)}
    # Not test_message_posts.attach: it says only `post` in X-MuW-Reads.
    answer = app.post(
        f"/conversations/{pid(app, bob)}/messages",
        params=WITH,
        json={"text": "", "attachment": {"post_id": post}},
        headers=mine,
    )
    assert answer.status_code == 201, answer.text
    sent = answer.json()
    (line,) = [
        one
        for one in app.get("/notifications", headers=his).json()["notifications"]
        if one["actor"]["username"] == "ada"
    ]
    (row,) = box(app, his)["conversations"]
    talk = page(app, his, ada, **WITH)
    return {
        "bell": line["actor"],
        "inbox": row["person"],
        "conversation": talk["person"],
        "post": talk["messages"][0]["attachment"]["post"]["author"],
        "post sent": sent["attachment"]["post"]["author"],
    }


def test_an_app_of_before_gets_the_answer_of_before_and_the_addresses(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob, post = pictured(client)
    expected = person_of_before(database, pid(client, ada), photo=True)
    for name, person in answers(client, ada, bob, post, urls=False).items():
        assert person == expected, name
        assert list(person) == list(expected), name


def test_an_app_that_says_photo_urls_gets_the_addresses_only(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob, post = pictured(client)
    expected = person_of_before(database, pid(client, ada), photo=False)
    for name, person in answers(client, ada, bob, post, urls=True).items():
        assert person == expected, name
    # The address answers the same small picture an app of before reads.
    address = expected["photo_url"]
    small = person_of_before(database, pid(client, ada), photo=True)["photo"]
    picture = client.get(address, headers=bob)
    assert picture.status_code == 200, picture.text
    assert small is not None
    assert base64.b64decode(small) == picture.content


def test_without_a_picture_there_is_no_address(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = talking(client)
    for urls in (False, True):
        person = page(client, {**bob, **reads(urls)}, ada)["person"]
        assert person["photo"] is None and person["photo_url"] is None


def test_a_new_picture_has_a_new_address(
    client: TestClient,  # noqa: F811
    wall: Any,  # noqa: F811
) -> None:
    ada, bob, _ = pictured(client)
    first = page(client, {**bob, **reads(True)}, ada)["person"]["photo_url"]
    wall.t += timedelta(seconds=60)
    with_picture(client, ada, shade=90)
    now = page(client, {**bob, **reads(True)}, ada)["person"]["photo_url"]
    assert now != first and now.startswith(f"/users/{pid(client, ada)}/photo?v=")


def test_no_jpeg_is_read_for_an_app_that_says_photo_urls(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob, post = pictured(client)
    statements: list[str] = []
    run = psycopg.Connection.execute

    def counted(self: Any, query: Any, *args: Any, **kwargs: Any) -> Any:
        statements.append(str(query))
        return run(self, query, *args, **kwargs)

    with monkeypatch.context() as patch:
        patch.setattr(psycopg.Connection, "execute", counted)
        answers(client, ada, bob, post, urls=True)
        people = [s for s in statements if "photo_at" in s]
        # The bell, the list, the conversation's person, two post cards.
        assert len(people) >= 5
        assert not [s for s in statements if A_JPEG.search(s)]
        statements.clear()
        answers(client, ada, bob, post, urls=False)
        assert [s for s in statements if A_JPEG.search(s)]
