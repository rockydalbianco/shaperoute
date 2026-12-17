"""«Share link» on every post one sees (TASK-482 part E1, ADR-0391): the
members who see a drawing are told `post_links_on` — its owner leaves «Links
to my posts» on — for «Followers» and private posts too, so the app offers a
link that opens the post in the app. The page of the link is not widened: a
«Followers» post is the same 404 as an id that is not there, and GET /post
never says `post_links_on`. The switch off takes the link from everyone, the
owner's friends included. In a real PostgreSQL; the bodies are the examples
of packages/shared-types/fixtures."""

from __future__ import annotations

from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from test_drawings import KEY
from test_messages import Headers, WallClock, _load, follow, pid, signed_up
from test_post_links import app_of, link, posted, seen_by, turn

from shaperoute_api.db import Database
from shaperoute_api.drawings import DrawingBody
from shaperoute_api.post_links import PostLinkBody

# The examples of a drawing that say every field of today.
EXAMPLES = (
    "drawing-details-imported.json",
    "drawing-details-photos.json",
    "drawing-flight.json",
    "drawing-ski.json",
    "drawing-sleep.json",
)
FEED_EXAMPLES = ("feed-imported.json", "feed-photos.json", "feed-sleep.json")


@pytest.fixture
def wall() -> WallClock:
    return WallClock()


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


@pytest.fixture
def client(
    database: Database, wall: WallClock, monkeypatch: pytest.MonkeyPatch
) -> TestClient:
    monkeypatch.delenv("SHAPEROUTE_API_KEY", raising=False)
    return app_of(database, wall)


def same_answer(page: Any, nothing: Any) -> None:
    """The page of the link learns nothing: the very answer of an id that is
    not there — status, bytes and headers (but the clock's `date`)."""
    assert page.status_code == nothing.status_code == 404
    assert page.content == nothing.content

    def kept(answer: Any) -> dict[str, str]:
        return {k: v for k, v in answer.headers.items() if k.lower() != "date"}

    assert kept(page) == kept(nothing)


def told(client: TestClient, viewer: Headers, drawing_id: str) -> dict[str, Any]:
    answer = client.get(f"/drawings/{drawing_id}", headers=viewer)
    assert answer.status_code == 200, answer.text
    body: dict[str, Any] = answer.json()
    # A drawing with a link on the site always offers it in the app.
    assert not body["linkable"] or body["post_links_on"]
    return body


def everywhere(
    client: TestClient, viewer: Headers, owner: Headers, drawing_id: str
) -> list[bool]:
    """`post_links_on` as the drawing, its owner's list and the Feed tell it."""
    one = told(client, viewer, drawing_id)["post_links_on"]
    listed = client.get(f"/users/{pid(client, owner)}/drawings", headers=viewer).json()
    feed = client.get("/feed", headers=viewer).json()
    return [
        one,
        *[d["post_links_on"] for d in listed["drawings"]],
        *[p["post_links_on"] for p in feed["posts"]],
    ]


# --- The contract ---


def test_the_examples_say_it_and_an_older_answer_has_no_link() -> None:
    for name in EXAMPLES:
        assert isinstance(_load(name)["post_links_on"], bool), name
    for name in FEED_EXAMPLES:
        for post in _load(name)["posts"]:
            assert isinstance(post["post_links_on"], bool), name
    assert DrawingBody.model_fields["post_links_on"].default is False
    # The page of the link is never told the switch.
    assert "post_links_on" not in PostLinkBody.model_fields


# --- Who is told ---


def test_a_followers_post_has_a_link_in_the_app_and_none_on_the_web(
    client: TestClient,
) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    follow(client, bob, cleo)
    drawing_id = posted(client, cleo, "followers")
    # Bob, who follows Cleo, sees it: «Share link» for him, and for Cleo.
    assert everywhere(client, bob, cleo, drawing_id) == [True, True, True]
    assert told(client, cleo, drawing_id)["post_links_on"] is True
    # Still no link for the site: `linkable` is the page's rule, unchanged.
    assert told(client, bob, drawing_id)["linkable"] is False
    # The page of the link learns nothing: the very answer of an id that is
    # not there, of one that is no id, and of a post deleted, with no name,
    # no date, nothing of the post.
    page = link(client, drawing_id)
    nothing = link(client, str(uuid4()))
    same_answer(page, nothing)
    same_answer(link(client, "not-an-id"), nothing)
    assert "cleo" not in page.text and "Sunday star" not in page.text
    assert client.delete(f"/me/activities/{KEY}", headers=cleo).is_success
    same_answer(link(client, drawing_id), nothing)


def test_a_post_for_only_me_is_told_only_to_its_owner(client: TestClient) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    follow(client, bob, cleo)
    drawing_id = posted(client, cleo, "only_me")
    assert told(client, cleo, drawing_id)["post_links_on"] is True
    # Bob does not see it at all: nothing to tell him.
    assert client.get(f"/drawings/{drawing_id}", headers=bob).status_code == 404
    assert link(client, drawing_id).status_code == 404


def test_the_switch_off_takes_the_link_from_the_friends_too(
    client: TestClient,
) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    follow(client, bob, cleo)
    drawing_id = posted(client, cleo, "followers")
    turn(client, cleo, False)
    assert everywhere(client, bob, cleo, drawing_id) == [False, False, False]
    assert told(client, cleo, drawing_id)["post_links_on"] is False
    # A post for everyone of hers has none either.
    seen_by(client, cleo, "everyone")
    assert everywhere(client, bob, cleo, drawing_id) == [False, False, False]
    assert link(client, drawing_id).status_code == 404
    # On again: the link is back for Bob at the next read.
    turn(client, cleo, True)
    assert everywhere(client, bob, cleo, drawing_id) == [True, True, True]
    assert link(client, drawing_id).status_code == 200
