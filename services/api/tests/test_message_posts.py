"""A post sent in a private message, in a real PostgreSQL (TASK-455 part A,
ADR-0382): the message keeps the drawing's id and nothing of it; who sends
it must see the drawing; each reader is shown its card only while it may
open the post itself, asked again at every reading: not a follower of a
post for the followers, a follow taken back, a block either way, a post
whose owner changes who sees it, one hidden, one deleted. An app that does
not say it reads a post reads «[Post]»; the push says «🗺️ Post» and no
more. The bodies are the examples of packages/shared-types/fixtures."""

from __future__ import annotations

from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from route_engine.network import FileSource
from test_drawings import KEY, run
from test_messages import (
    FAST_HASHER,
    Headers,
    WallClock,
    _load,
    box,
    follow,
    page,
    pid,
    report,
    rows,
    sent,
    signed_up,
)
from test_photo_posts import kept, with_photo
from test_push import FakeExpo, push_on, put_token
from test_recipe_posts import KEY as RECIPE_KEY
from test_recipe_posts import kept as recipe_kept
from test_recipe_posts import published as recipe_published
from test_recipe_posts import writer
from test_report_email import FakeResend, setup_with, token_of
from test_sleep_posts import published as sleep_published

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.drawings import NO_DRAWING
from shaperoute_api.expo_push import Expo
from shaperoute_api.messages import (
    ATTACHMENT_IN_REQUEST,
    POST_ONLY_YOU,
    READS_POST,
    MessageRequestBody,
    MessagesBody,
    PostCardBody,
)
from shaperoute_api.push import Pusher
from shaperoute_api.reads import READS_HEADER
from shaperoute_api.report_email import LINK_PATH, ReportEmails, install_report_email

BOB_PHONE = "ExponentPushToken[phone-of-bob]"
WITH = {"with": "attachments"}
# What an app that shows a post attached says.
READS = {READS_HEADER: READS_POST}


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
def resend() -> FakeResend:
    return FakeResend()


@pytest.fixture
def client(
    database: Database, wall: WallClock, expo: FakeExpo, resend: FakeResend
) -> TestClient:
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=wall, hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    app.state.pusher = Pusher(
        database, Expo(send=expo), run=lambda task: task(), later=lambda *_: None
    )
    install_report_email(
        app,
        ReportEmails(database, setup_with(resend), now=wall, run=lambda job: job()),
    )
    return TestClient(app)


def talking(client: TestClient) -> tuple[Headers, Headers]:
    """Ada and Bob in a conversation open to both: Ada wrote, Bob accepted."""
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    sent(client, ada, bob, "Hi Bob!")
    assert client.put(
        f"/conversations/{pid(client, ada)}/accept", headers=bob
    ).is_success
    return ada, bob


def posted(client: TestClient, who: Headers, visibility: str = "everyone") -> str:
    """A run of `who` saved and published for `visibility`: its drawing's id."""
    saved = client.put(f"/me/activities/{KEY}", json=run(), headers=who)
    assert saved.status_code == 201, saved.text
    return seen_by(client, who, visibility)


def seen_by(client: TestClient, who: Headers, visibility: str) -> str:
    """The owner says who sees its drawing; the drawing's id."""
    answer = client.put(
        f"/me/activities/{KEY}/drawing",
        json={"title": "Sunday star", "visibility": visibility},
        headers=who,
    )
    assert answer.status_code == 200, answer.text
    return str(answer.json()["id"])


def attach(
    client: TestClient, who: Headers, to: Headers, post_id: str, text: str = ""
) -> Any:
    answer = client.post(
        f"/conversations/{pid(client, to)}/messages",
        params=WITH,
        json={"text": text, "attachment": {"post_id": post_id}},
        headers={**who, **READS},
    )
    client.app.state.accounts.now.later()  # type: ignore[attr-defined]
    return answer


def attached(
    client: TestClient, who: Headers, to: Headers, post_id: str, text: str = ""
) -> Any:
    answer = attach(client, who, to, post_id, text)
    assert answer.status_code == 201, answer.text
    return answer.json()


def card(client: TestClient, who: Headers, other: Headers) -> Any:
    """The card of the post in the latest message, as `who` reads it now with
    an app that shows posts; None for a post it may not open."""
    latest = page(client, {**who, **READS}, other, **WITH)["messages"][0]
    assert latest["attachment"]["kind"] == "post"
    return latest["attachment"]["post"]


def error(answer: Any) -> str:
    return str(answer.json()["error"]["message"])


# --- The contract ---


def test_the_examples_are_the_bodies() -> None:
    example = _load("message-post.json")
    MessagesBody.model_validate(example)
    shown, gone = (m["attachment"] for m in example["messages"])
    assert set(shown["post"]) == set(PostCardBody.model_fields)
    assert gone["post"] is None
    # A plan sent (TASK-562): the card of a post without a run, the same
    # fields.
    plan = PostCardBody.model_validate(_load("message-post-plan.json"))
    assert (plan.source, plan.activity, plan.preview) == ("plan", "gym", [])
    assert set(_load("message-post-plan.json")) == set(PostCardBody.model_fields)
    assert shown["post"]["source"] is None
    # A recipe sent (TASK-564 part D): the same fields, with its name and
    # its cover, which no other card has.
    recipe = PostCardBody.model_validate(_load("message-post-recipe.json"))
    assert recipe.model_dump(mode="json") == _load("message-post-recipe.json")
    assert (recipe.source, recipe.activity, recipe.preview) == ("recipe", "recipe", [])
    assert recipe.cover is not None
    assert (shown["post"]["cover"], plan.cover) == (None, None)
    asked = {"text": "", "attachment": {"post_id": shown["post"]["id"]}}
    assert MessageRequestBody.model_validate(asked).attachment is not None
    # One thing in a message: never a post with a photo or a drawing.
    with pytest.raises(ValidationError):
        MessageRequestBody.model_validate(
            {
                "text": "",
                "attachment": {"post_id": str(uuid4()), "media_id": str(uuid4())},
            }
        )


# --- Sending ---


def test_a_post_is_sent_as_a_pointer(client: TestClient, database: Database) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo)
    message = attached(client, ada, bob, post_id, "Shall we run this?")
    # The message keeps the id and nothing of the drawing.
    assert rows(
        database,
        "SELECT attachment, post_id, drawing, drawing_card FROM messages"
        " WHERE attachment IS NOT NULL",
    ) == [
        {
            "attachment": "post",
            "post_id": UUID(post_id),
            "drawing": None,
            "drawing_card": None,
        }
    ]
    assert message["attachment"]["post"]["id"] == post_id
    for reader, other in ((bob, ada), (ada, bob)):
        shown = card(client, reader, other)
        assert shown["id"] == post_id
        assert shown["author"]["username"] == "cleo"
        assert shown["author"]["public_id"] == pid(client, cleo)
        assert (shown["title"], shown["activity"]) == ("Sunday star", "running")
        assert shown["distance_m"] > 0
        assert 2 <= len(shown["preview"]) <= 64
    # The post itself opens as ever, by its id.
    assert client.get(f"/drawings/{post_id}", headers=bob).status_code == 200
    kinds = page(client, {**bob, **READS}, ada, **WITH)["attachments"]["kinds"]
    assert kinds == ["drawing", "post"]
    last = box(client, {**bob, **READS}, **WITH)["conversations"][0]["last"]
    assert last["text"] == "Shall we run this?"
    assert last["attachment"]["post"]["id"] == post_id


def test_ones_own_post_is_sent_too(client: TestClient) -> None:
    ada, bob = talking(client)
    post_id = posted(client, ada)
    attached(client, ada, bob, post_id)
    assert card(client, bob, ada)["author"]["username"] == "ada"


def test_who_does_not_see_a_post_cannot_send_it(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo, "followers")
    # Ada does not follow Cleo: as an id that is not there.
    for unseen in (post_id, str(uuid4())):
        refused = attach(client, ada, bob, unseen)
        assert refused.status_code == 404
        assert error(refused) == NO_DRAWING
    seen_by(client, cleo, "only_me")
    assert attach(client, ada, bob, post_id).status_code == 404
    # Its owner sees it, and nobody else would. Ada follows Cleo now, so
    # Cleo writes to her freely.
    follow(client, ada, cleo)
    alone = attach(client, cleo, ada, post_id)
    assert alone.status_code == 422
    assert error(alone) == POST_ONLY_YOU
    assert rows(database, "SELECT 1 FROM messages WHERE attachment IS NOT NULL") == []


# A gym plan and a stretching routine posted, without a run (TASK-562):
# where each is put, what an app says to read it, and what its card says.
WITHOUT_RUN = [
    ("plan-posts", "plan-post-request.json", "plans", "plan", "gym"),
    ("routine-posts", "routine-post-request.json", "routines", "routine", "stretching"),
]


@pytest.mark.parametrize(
    ("path", "example", "reads", "source", "activity"), WITHOUT_RUN
)
def test_a_plan_or_a_routine_is_sent_with_its_card(
    client: TestClient, path: str, example: str, reads: str, source: str, activity: str
) -> None:
    ada, bob = talking(client)
    body = _load(example)
    put = client.put(f"/me/{path}/pp7k2m9q4x1c", json=body, headers=ada)
    assert put.status_code == 200, put.text
    post_id = str(put.json()["id"])
    message = attached(client, ada, bob, post_id, "Try this one")
    assert message["attachment"]["kind"] == "post"
    shown = page(client, {**bob, READS_HEADER: f"{READS_POST},{reads}"}, ada, **WITH)
    post = shown["messages"][0]["attachment"]["post"]
    assert post["id"] == post_id
    assert post["author"]["username"] == "ada"
    assert (post["source"], post["activity"]) == (source, activity)
    assert post["name"] == body[source]["name"]
    assert (post["distance_m"], post["preview"], post["shape"]) == (0, [], None)
    # An app that does not read plans or routines is not given the card: it
    # shows what it shows for a post it may not open.
    assert card(client, bob, ada) is None


# --- A member's recipe published (TASK-564 part D) ---

# What an app that shows a post attached and reads the recipes says.
READS_RECIPES = {READS_HEADER: f"{READS_POST},recipes"}


def recipe_card(client: TestClient, who: Headers, other: Headers) -> Any:
    """As `card`, read with an app that reads the recipes too."""
    latest = page(client, {**who, **READS_RECIPES}, other, **WITH)["messages"][0]
    assert latest["attachment"]["kind"] == "post"
    return latest["attachment"]["post"]


def test_a_recipe_is_sent_as_a_pointer_with_its_name_and_its_cover(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    cleo = writer(client, "cleo")
    post_id = recipe_published(client, cleo)
    message = attached(client, ada, bob, post_id, "Dinner?")
    # The message keeps the id and nothing of the recipe.
    assert rows(
        database,
        "SELECT attachment, post_id, drawing, drawing_card FROM messages"
        " WHERE attachment IS NOT NULL",
    ) == [
        {
            "attachment": "post",
            "post_id": UUID(post_id),
            "drawing": None,
            "drawing_card": None,
        }
    ]
    assert message["attachment"]["post"]["id"] == post_id
    name = _load("recipe-post-request.json")["recipe"]["name"]
    for reader, other in ((bob, ada), (ada, bob)):
        shown = recipe_card(client, reader, other)
        assert set(shown) == set(PostCardBody.model_fields)
        assert shown["id"] == post_id
        assert shown["author"]["username"] == "cleo"
        assert (shown["source"], shown["name"]) == ("recipe", name)
        assert (shown["activity"], shown["distance_m"]) == ("recipe", 0)
        assert (shown["preview"], shown["shape"], shown["title"]) == ([], None, None)
        cover = shown["cover"]
        assert cover["url"].startswith(f"/drawings/{post_id}/photos/1?v=")
        assert cover["width"] > 0 and cover["height"] > 0
        # The cover is read as any photo of a post, with the token.
        photo = client.get(cover["url"], headers={**reader, **READS_RECIPES})
        assert photo.status_code == 200
        assert photo.headers["content-type"] == "image/jpeg"
    last = box(client, {**bob, **READS_RECIPES}, **WITH)["conversations"][0]["last"]
    assert last["attachment"]["post"]["source"] == "recipe"


def test_an_app_that_does_not_read_recipes_is_given_no_card(
    client: TestClient,
) -> None:
    ada, bob = talking(client)
    post_id = recipe_published(client, writer(client, "cleo"))
    attached(client, ada, bob, post_id)
    assert recipe_card(client, bob, ada)["id"] == post_id
    # As a post it may not open: «This post is no longer available.».
    assert card(client, bob, ada) is None
    plans = {**bob, READS_HEADER: f"{READS_POST},photos,sleep,plans,routines"}
    latest = page(client, plans, ada, **WITH)["messages"][0]
    shown = latest["attachment"]
    assert (shown["kind"], shown["post"]) == ("post", None)
    # And one that shows no post attached reads its label, as ever.
    old = page(client, {**bob, READS_HEADER: "recipes"}, ada, **WITH)["messages"][0]
    assert (old["text"], old["attachment"]) == ("[Post]", None)


def test_the_cover_of_a_recipe_is_its_first_photo_by_place(
    client: TestClient,
) -> None:
    ada, bob = talking(client)
    cleo = writer(client, "cleo")
    recipe_kept(client, cleo)
    for n in (3, 2):
        put = client.put(
            f"/me/recipe-posts/{RECIPE_KEY}/photos/{n}",
            json=_load("drawing-photo-request.json"),
            headers=cleo,
        )
        assert put.status_code == 200, put.text
    post_id = str(put.json()["id"])
    attached(client, ada, bob, post_id)
    first = recipe_card(client, bob, ada)["cover"]["url"]
    assert first.startswith(f"/drawings/{post_id}/photos/2?v=")
    # Its owner changes that photo: a new address, read at the next page.
    client.app.state.accounts.now.later()  # type: ignore[attr-defined]
    again = client.put(
        f"/me/recipe-posts/{RECIPE_KEY}/photos/2",
        json=_load("drawing-photo-request.json"),
        headers=cleo,
    )
    assert again.status_code == 200, again.text
    second = recipe_card(client, bob, ada)["cover"]["url"]
    assert second.startswith(f"/drawings/{post_id}/photos/2?v=")
    assert second != first


def test_a_recipe_without_a_photo_yet_is_not_sent(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    accepted_by = client.put("/me/recipe-rules", headers=ada)
    assert accepted_by.status_code == 200
    # Its owner sees it and nobody else would: as an id that is not there.
    waiting = str(recipe_kept(client, ada)["id"])
    refused = attach(client, ada, bob, waiting)
    assert refused.status_code == 404
    assert error(refused) == NO_DRAWING
    assert rows(database, "SELECT 1 FROM messages WHERE attachment IS NOT NULL") == []


def test_a_recipe_gone_reads_as_a_post_no_longer_there(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    cleo = writer(client, "cleo")
    post_id = recipe_published(client, cleo)
    attached(client, ada, bob, post_id, "Look")
    both = ((bob, ada), (ada, bob))
    assert all(recipe_card(client, r, o)["id"] == post_id for r, o in both)
    # Hidden from a report's email (TASK-291): shown to nobody.
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = now() WHERE id = %s", (post_id,))
    assert all(recipe_card(client, r, o) is None for r, o in both)
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = NULL WHERE id = %s", (post_id,))
    # A block between who reads and its author, either way: no card for Bob.
    assert client.put(f"/users/{pid(client, cleo)}/block", headers=bob).is_success
    assert recipe_card(client, bob, ada) is None
    assert recipe_card(client, ada, bob)["id"] == post_id
    assert client.delete(f"/users/{pid(client, cleo)}/block", headers=bob).is_success
    assert client.put(f"/users/{pid(client, bob)}/block", headers=cleo).is_success
    assert recipe_card(client, bob, ada) is None
    assert client.delete(f"/users/{pid(client, bob)}/block", headers=cleo).is_success
    assert recipe_card(client, bob, ada)["id"] == post_id
    # Its last photo removed: it waits again, and is published for nobody.
    removed = client.delete(f"/me/recipe-posts/{RECIPE_KEY}/photos/1", headers=cleo)
    assert removed.is_success
    assert all(recipe_card(client, r, o) is None for r, o in both)
    # Deleted: the message stays, without its post.
    assert client.delete(f"/me/recipe-posts/{RECIPE_KEY}", headers=cleo).is_success
    assert rows(
        database, "SELECT text, attachment, post_id FROM messages WHERE text = 'Look'"
    ) == [{"text": "Look", "attachment": "post", "post_id": None}]
    assert all(recipe_card(client, r, o) is None for r, o in both)


def test_a_post_of_photos_or_of_a_night_is_not_sent(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    kept(client, ada)
    photos = str(with_photo(client, ada)["id"])
    night = str(sleep_published(client, ada)["id"])
    for post_id in (photos, night):
        refused = attach(client, ada, bob, post_id)
        assert refused.status_code == 404
        assert error(refused) == NO_DRAWING
    assert rows(database, "SELECT 1 FROM messages WHERE attachment IS NOT NULL") == []


def test_a_request_carries_no_post(client: TestClient) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = posted(client, ada)
    refused = attach(client, ada, bob, post_id, "Look")
    assert refused.status_code == 409
    assert error(refused) == ATTACHMENT_IN_REQUEST


# --- Reading: the permissions are the reader's, at every reading ---


def test_a_post_for_the_followers_opens_only_for_a_follower(
    client: TestClient,
) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo, "followers")
    follow(client, ada, cleo)
    attached(client, ada, bob, post_id, "Look at Cleo's")
    # Bob does not follow Cleo: the message, and no card.
    assert card(client, bob, ada) is None
    assert card(client, ada, bob)["id"] == post_id
    last = box(client, {**bob, **READS}, **WITH)["conversations"][0]["last"]
    assert (last["attachment"]["kind"], last["attachment"]["post"]) == ("post", None)
    assert client.get(f"/drawings/{post_id}", headers=bob).status_code == 404
    follow(client, bob, cleo)
    assert card(client, bob, ada)["id"] == post_id
    # The follow taken back, the card goes at the next reading.
    assert client.delete(f"/users/{pid(client, cleo)}/follow", headers=bob).is_success
    assert card(client, bob, ada) is None
    # And for who sent it, once it stops following.
    assert client.delete(f"/users/{pid(client, cleo)}/follow", headers=ada).is_success
    assert card(client, ada, bob) is None


def test_a_block_either_way_closes_the_card(client: TestClient) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo)
    attached(client, ada, bob, post_id)
    assert card(client, bob, ada)["id"] == post_id
    # Bob blocks Cleo: Bob reads no card, Ada still does.
    assert client.put(f"/users/{pid(client, cleo)}/block", headers=bob).is_success
    assert card(client, bob, ada) is None
    assert card(client, ada, bob)["id"] == post_id
    assert client.delete(f"/users/{pid(client, cleo)}/block", headers=bob).is_success
    assert card(client, bob, ada)["id"] == post_id
    # Cleo blocks Bob: the same.
    assert client.put(f"/users/{pid(client, bob)}/block", headers=cleo).is_success
    assert card(client, bob, ada) is None
    assert card(client, ada, bob)["id"] == post_id


def test_the_owner_changes_who_sees_it_after_it_was_sent(client: TestClient) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo)
    follow(client, bob, cleo)
    attached(client, ada, bob, post_id)
    assert card(client, ada, bob)["id"] == post_id
    # For the followers: Bob follows Cleo, Ada who sent it does not.
    seen_by(client, cleo, "followers")
    assert card(client, bob, ada)["id"] == post_id
    assert card(client, ada, bob) is None
    seen_by(client, cleo, "only_me")
    assert card(client, bob, ada) is None
    assert card(client, ada, bob) is None
    seen_by(client, cleo, "everyone")
    assert card(client, bob, ada)["id"] == post_id
    assert card(client, ada, bob)["id"] == post_id


def test_a_post_hidden_is_shown_to_nobody(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo)
    attached(client, ada, bob, post_id)
    # Hidden from a report's email (TASK-291).
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = now() WHERE id = %s", (post_id,))
    assert card(client, bob, ada) is None
    assert card(client, ada, bob) is None
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = NULL WHERE id = %s", (post_id,))
        conn.execute("UPDATE users SET hidden_at = now() WHERE username = 'cleo'")
    # Its owner hidden: apart from everybody, as behind a block.
    assert card(client, bob, ada) is None
    assert card(client, ada, bob) is None


def test_a_post_deleted_leaves_the_message(
    client: TestClient, database: Database
) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo)
    attached(client, ada, bob, post_id, "Look")
    assert client.delete(f"/me/activities/{KEY}", headers=cleo).is_success
    assert rows(
        database, "SELECT text, attachment, post_id FROM messages WHERE text = 'Look'"
    ) == [{"text": "Look", "attachment": "post", "post_id": None}]
    for reader, other in ((bob, ada), (ada, bob)):
        assert card(client, reader, other) is None
    latest = page(client, {**bob, **READS}, ada, **WITH)["messages"][0]
    assert latest["text"] == "Look"


# --- An app of before, and the push ---


def test_an_app_that_does_not_read_posts_reads_its_label(client: TestClient) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    attached(client, ada, bob, posted(client, cleo), "Look")
    # With ?with=attachments, as the apps before TASK-455; and without.
    for query in (WITH, {}):
        read = page(client, bob, ada, **query)
        assert read["messages"][0]["text"] == "[Post] Look"
        assert read["messages"][0]["attachment"] is None
        last = box(client, bob, **query)["conversations"][0]["last"]
        assert (last["text"], last["attachment"]) == ("[Post] Look", None)
    assert page(client, bob, ada, **WITH)["attachments"]["kinds"] == ["drawing"]
    # The header is read without case, among the other kinds.
    mixed = {**bob, READS_HEADER: "hiking, Post ,gym"}
    assert page(client, mixed, ada, **WITH)["messages"][0]["attachment"]["post"]


def test_the_push_says_a_post_and_nothing_of_it(
    client: TestClient, expo: FakeExpo
) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo, "followers")
    follow(client, ada, cleo)
    push_on(client, bob)
    put_token(client, bob, BOB_PHONE)
    # Bob does not follow Cleo: the push names neither her nor her drawing.
    attached(client, ada, bob, post_id)
    attached(client, ada, bob, post_id, "Her best\nso far")
    assert [m["body"] for m in expo.sent[-2:]] == [
        "ada: 🗺️ Post",
        "ada: 🗺️ Her best so far",
    ]
    assert expo.sent[-1]["data"]["kind"] == "message"


# --- A report ---


def test_a_reported_message_with_a_post_has_its_page(
    client: TestClient, resend: FakeResend
) -> None:
    ada, bob = talking(client)
    cleo = signed_up(client, "cleo")
    post_id = posted(client, cleo)
    message = attached(client, ada, bob, post_id, "Look at this")
    assert report(client, bob, message["id"]).status_code == 204
    email = resend.emails()[-1]
    assert "Look at this" in email["text"]
    assert f"With a post attached (drawing {post_id})" in email["text"]
    # The page of the link opens, with nothing of the post on it.
    token = token_of(email["html"])
    asked = client.get(LINK_PATH, params={"t": token})
    assert asked.status_code == 200
    assert "<polyline" not in asked.text
    assert (
        client.get(LINK_PATH, params={"t": token, "part": "media"}).status_code == 404
    )
    # Once the post is deleted the email says so, and the page still opens.
    assert client.delete(f"/me/activities/{KEY}", headers=cleo).is_success
    again = attached(client, bob, ada, posted(client, cleo), "And this")
    assert client.delete(f"/me/activities/{KEY}", headers=cleo).is_success
    assert report(client, ada, again["id"]).status_code == 204
    email = resend.emails()[-1]
    assert "With a post attached (deleted since)" in email["text"]
    assert client.get(LINK_PATH, params={"t": token_of(email["html"])}).is_success
