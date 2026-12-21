"""The pictures of a group's chat at their addresses (TASK-543 part A,
ADR-0429): who wrote a message and the group carry `photo_url` beside
`photo`; an app that says «photo_urls» in X-MuW-Reads gets `photo` null and
no JPEG is read for it; an app of before gets the pictures in base64 as
before. In the page, its news, the answer of a message sent and the list of
the chats. In a real PostgreSQL, with Expo faked."""

from __future__ import annotations

import base64
import re
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_comment_author_photos import jpeg, with_picture
from test_group_chat import (  # noqa: F401  (the fixtures of the chat's tests)
    chat,
    client,
    database,
    expo,
    hikers,
    joins,
    made,
    media,
    said,
    sent,
    wall,
)
from test_group_runs import FIXTURES, public_id, signed_up
from test_messages import Headers, WallClock

from shaperoute_api.follows import PersonBody
from shaperoute_api.group_chat import (
    READS_PHOTO_URLS,
    GroupChatGroupBody,
    GroupChatPersonBody,
)

URLS = {"X-MuW-Reads": "swimming, PHOTO_URLS "}
# A JPEG read: the member's picture (p) or the group's photo (ph).
A_JPEG = re.compile(r"\b(p|ph)\.jpeg\b")


def group_photo(app: TestClient, admin: Headers, group: str, shade: int) -> None:
    answer = app.put(
        f"/groups/{group}/photo", json={"image": jpeg(shade)}, headers=admin
    )
    assert answer.status_code == 200, answer.text


def body(answer: Any) -> dict[str, Any]:
    assert answer.is_success, answer.text
    return dict(answer.json())


def read(app: TestClient, who: Headers, address: str) -> bytes:
    answer = app.get(address, headers=who)
    assert answer.status_code == 200, answer.text
    return bytes(answer.content)


def pictured(app: TestClient) -> tuple[str, Headers, Headers]:
    """Ada's group with a photo, Ada with a picture and a message."""
    group, ada, bob, _ = hikers(app)
    with_picture(app, ada)
    group_photo(app, ada, group, 120)
    sent(app, ada, group, "On the summit at nine")
    return group, ada, bob


def answers(
    app: TestClient, group: str, ada: Headers, bob: Headers, extra: Headers
) -> dict[str, tuple[dict[str, Any] | None, dict[str, Any]]]:
    """Each answer of the chat to an app that sends `extra`, every request
    from it: the group of the answer, when there is one, and the sender of
    Ada's latest message."""
    page = body(chat(app, {**bob, **extra}, group))
    sent(app, {**ada, **extra}, group, "Bring a jacket")
    news = body(chat(app, {**bob, **extra}, group, after=page["latest"]))
    posted = body(said(app, {**ada, **extra}, group, "See you"))
    (row,) = body(app.get("/me/group-chats", headers={**bob, **extra}))["chats"]
    return {
        "page": (page["group"], page["messages"][0]["sender"]),
        "news": (None, news["messages"][0]["sender"]),
        "send": (None, posted["sender"]),
        "chats": (row["group"], row["last"]["sender"]),
    }


def test_the_fields_are_new_beside_what_was_there() -> None:
    assert set(GroupChatPersonBody.model_fields) == {
        *PersonBody.model_fields,
        "photo_url",
    }
    assert GroupChatPersonBody.model_fields["photo_url"].default is None
    assert GroupChatGroupBody.model_fields["photo_url"].default is None
    assert READS_PHOTO_URLS == "photo_urls"
    # The app reads the same word from the shared types.
    source = (FIXTURES.parent / "src" / "groupChat.ts").read_text(encoding="utf-8")
    assert f'READS_GROUP_CHAT_PHOTO_URLS = "{READS_PHOTO_URLS}"' in source


def test_an_app_of_before_reads_the_pictures_as_before_and_their_addresses(
    client: TestClient,  # noqa: F811
) -> None:
    group, ada, bob = pictured(client)
    mine = f"/users/{public_id(client, ada)}/photo?v="
    for name, (of_group, sender) in answers(client, group, ada, bob, {}).items():
        assert sender["photo_url"].startswith(mine), name
        # The same small picture, in base64 and at its address.
        assert base64.b64decode(sender["photo"]) == read(
            client, bob, sender["photo_url"]
        ), name
        if of_group is not None:
            assert of_group["photo_url"].startswith(f"/groups/{group}/photo?v="), name
            assert base64.b64decode(of_group["photo"]) == read(
                client, bob, of_group["photo_url"]
            ), name


def test_an_app_that_says_photo_urls_gets_the_addresses_only(
    client: TestClient,  # noqa: F811
) -> None:
    group, ada, bob = pictured(client)
    before = answers(client, group, ada, bob, {})
    page_group = before["page"][0]
    assert page_group is not None
    after = answers(client, group, ada, bob, URLS)
    for name, (of_group, sender) in after.items():
        assert sender["photo"] is None, name
        assert sender["photo_url"] == before[name][1]["photo_url"], name
        if of_group is not None:
            assert of_group["photo"] is None, name
            assert of_group["photo_url"] == page_group["photo_url"], name


def test_without_a_picture_there_is_no_address(
    client: TestClient,  # noqa: F811
) -> None:
    group, _, bob, cleo = hikers(client)
    sent(client, cleo, group, "No picture here")
    for extra in ({}, URLS):
        page = body(chat(client, {**bob, **extra}, group))
        sender = page["messages"][0]["sender"]
        assert sender["photo"] is None and sender["photo_url"] is None
        assert page["group"]["photo"] is None and page["group"]["photo_url"] is None


def test_a_new_picture_has_a_new_address(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    group, ada, bob = pictured(client)

    def addresses() -> tuple[str, str]:
        page = body(chat(client, {**bob, **URLS}, group))
        return page["group"]["photo_url"], page["messages"][0]["sender"]["photo_url"]

    of_group, of_ada = addresses()
    # Each address answers the picture of now: what it was is kept here.
    group_before, ada_before = read(client, bob, of_group), read(client, bob, of_ada)
    wall.later(60)
    with_picture(client, ada, shade=90)
    group_photo(client, ada, group, 60)
    new_group, new_ada = addresses()
    assert new_group != of_group and new_ada != of_ada
    assert read(client, bob, new_ada) != ada_before
    assert read(client, bob, new_group) != group_before


def test_no_jpeg_is_read_for_an_app_that_says_photo_urls(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    group, ada, bob = pictured(client)
    statements: list[str] = []
    run = psycopg.Connection.execute

    def counted(self: Any, query: Any, *args: Any, **kwargs: Any) -> Any:
        statements.append(str(query))
        return run(self, query, *args, **kwargs)

    with monkeypatch.context() as patch:
        patch.setattr(psycopg.Connection, "execute", counted)
        answers(client, group, ada, bob, URLS)
        mine = [s for s in statements if "group_messages" in s or "group_photos" in s]
        assert mine and not [s for s in mine if A_JPEG.search(s)]
        # The check of a member never reads the group's photo, whatever
        # the app: the news, a message sent, the chat read.
        statements.clear()
        latest = body(chat(client, bob, group))["latest"]
        statements.clear()
        body(chat(client, bob, group, after=latest))
        body(said(client, ada, group, "One more"))
        assert client.put(f"/groups/{group}/messages/read", headers=bob).is_success
        assert statements and not [s for s in statements if "ph.jpeg" in s]


def test_a_word_like_it_is_not_it(
    client: TestClient,  # noqa: F811
) -> None:
    group, _, bob = pictured(client)
    for value in ("photo_urlsx", "photo-urls", "photos"):
        page = body(chat(client, {**bob, "X-MuW-Reads": value}, group))
        assert page["messages"][0]["sender"]["photo"] is not None, value
    page = body(chat(client, {**bob, "X-MuW-Reads": "photo_urls"}, group))
    assert page["group"]["photo"] is None


def test_a_member_who_joined_later_reads_the_same_addresses(
    client: TestClient,  # noqa: F811
) -> None:
    group, ada, bob = pictured(client)
    dan = signed_up(client, "dan", push=True)
    joins(client, dan, group)
    sent(client, ada, group, "Welcome Dan")
    mine = body(chat(client, {**dan, **URLS}, group))["messages"][0]["sender"]
    theirs = body(chat(client, {**bob, **URLS}, group))["messages"][0]["sender"]
    assert mine["photo_url"] == theirs["photo_url"]
    assert read(client, dan, mine["photo_url"])


def test_a_group_made_without_a_photo_has_no_address(
    client: TestClient,  # noqa: F811
) -> None:
    _, ada, bob, _ = hikers(client)
    other = made(client, ada)
    joins(client, bob, other)
    sent(client, ada, other, "A new group")
    chats = body(client.get("/me/group-chats", headers={**bob, **URLS}))["chats"]
    (row,) = [one for one in chats if one["group"]["id"] == other]
    assert row["group"]["photo_url"] is None and row["group"]["photo"] is None
