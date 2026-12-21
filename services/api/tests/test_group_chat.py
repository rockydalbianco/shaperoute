"""The chat of a group in a real PostgreSQL, with Expo faked (TASK-495 part
E, ADR-0402 precisazione E, docs/GRUPPI.md §15): only the members read and
write, from when they joined; the filter on every text; a photo uploaded
first and read only by who sees its message; who deletes what; blocks
between members; the report and its email; the push at most once every five
minutes until read, silenced by «Mute», never in the bell nor in the email
of the day; what is new for the dot of «Messages» and the list of the chats;
the group or the account deleted. The bodies are the examples of
packages/shared-types/fixtures."""

from __future__ import annotations

import io
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from route_engine.network import FileSource
from test_group_runs import error, phone, public_id, pushes, rows, signed_up
from test_media_files import video
from test_messages import FAST_HASHER, Headers, WallClock, _load
from test_push import FakeExpo
from test_report_email import FakeResend, setup_with

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database, migrations
from shaperoute_api.expo_push import Expo
from shaperoute_api.group_chat import (
    NOT_YOUR_MESSAGE,
    ONLY_PHOTOS,
    PUSH_EVERY,
    GroupChat,
    GroupChatsBody,
    GroupMessageBody,
    GroupMessageNewsBody,
    GroupMessageRequestBody,
    GroupMessagesBody,
)
from shaperoute_api.groups import NO_GROUP, ONLY_MEMBERS
from shaperoute_api.media_files import MediaFolder
from shaperoute_api.message_media import MessageMedia, install_message_media
from shaperoute_api.messages import NO_UPLOAD, NOTHING_YET, UnreadBody
from shaperoute_api.moderation import NOT_YOURSELF_REPORT
from shaperoute_api.notice_email import EMAIL_KINDS
from shaperoute_api.notification_list import BELL_KINDS, NotificationList
from shaperoute_api.push import Pusher
from shaperoute_api.report_email import (
    Links,
    ReportEmails,
    apply,
    install_report_email,
    reported,
)

# The migration of the chat, whatever its number when merged.
(CHAT_SQL,) = [p for p in migrations() if p.name.endswith("_group_chat.sql")]
(KEYS_SQL,) = [p for p in migrations() if p.name.endswith("_client_keys.sql")]
GROUP_NAME = "Dolomites Saturday Hikers"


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


class DiskClock:
    """Years after the files are written: none is too new for the round."""

    def __init__(self) -> None:
        self.s = 4_000_000_000.0

    def __call__(self) -> float:
        return self.s


@pytest.fixture
def media(database: Database, tmp_path: Path, wall: WallClock) -> MessageMedia:
    folder = MediaFolder(tmp_path / "media" / "messages")
    return MessageMedia(database, folder, 10**9, wall, clock_s=DiskClock())


@pytest.fixture
def client(
    database: Database, wall: WallClock, expo: FakeExpo, media: MessageMedia
) -> Iterator[TestClient]:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    pusher = Pusher(
        database, Expo(send=expo), run=lambda task: task(), later=lambda *_: None
    )
    pusher.listeners.append(NotificationList(database, accounts.now).record)
    app.state.pusher = pusher
    install_report_email(
        app,
        ReportEmails(
            database, setup_with(FakeResend()), now=wall, run=lambda job: job()
        ),
    )
    install_message_media(app, media)
    yield TestClient(app)


def ok(answer: Any) -> None:
    assert answer.is_success, answer.text


def made(client: TestClient, admin: Headers, access: str = "public") -> str:
    body = {**_load("group-request.json"), "access": access}
    answer = client.post("/groups", json=body, headers=admin)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def joins(client: TestClient, who: Headers, group: str) -> None:
    ok(client.put(f"/groups/{group}/membership", headers=who))


def said(
    client: TestClient,
    who: Headers,
    group: str,
    text: str = "",
    media_id: str | None = None,
) -> Any:
    body: dict[str, Any] = {"text": text}
    if media_id is not None:
        body["attachment"] = {"media_id": media_id}
    answer = client.post(f"/groups/{group}/messages", json=body, headers=who)
    client.app.state.accounts.now.later()  # type: ignore[attr-defined]
    return answer


def sent(client: TestClient, who: Headers, group: str, text: str) -> str:
    answer = said(client, who, group, text)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def chat(client: TestClient, who: Headers, group: str, **params: Any) -> Any:
    return client.get(f"/groups/{group}/messages", params=params, headers=who)


def texts(client: TestClient, who: Headers, group: str) -> list[str]:
    answer = chat(client, who, group)
    assert answer.status_code == 200, answer.text
    return [m["text"] for m in answer.json()["messages"]]


def photo(client: TestClient, who: Headers) -> str:
    picture = Image.new("RGB", (1600, 1200), (200, 120, 40))
    out = io.BytesIO()
    picture.save(out, "JPEG")
    answer = client.post(
        "/me/message-media",
        content=out.getvalue(),
        headers={**who, "Content-Type": "image/jpeg"},
    )
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def unread(client: TestClient, who: Headers) -> int:
    answer = client.get("/me/conversations/unread", headers=who)
    assert answer.status_code == 200, answer.text
    return int(answer.json()["groups"])


def hikers(client: TestClient) -> tuple[str, Headers, Headers, Headers]:
    """Ada's public group, with Bob and Cleo in it; all with a phone."""
    ada, bob, cleo = (signed_up(client, n, push=True) for n in ("ada", "bob", "cleo"))
    group = made(client, ada)
    joins(client, bob, group)
    joins(client, cleo, group)
    return group, ada, bob, cleo


def group_pushes(expo: FakeExpo) -> list[tuple[str, str]]:
    return [
        (to, body) for to, body, data in pushes(expo) if data["kind"] == "group_message"
    ]


# --- The contract ---


def test_the_examples_are_the_bodies() -> None:
    GroupMessageRequestBody.model_validate(_load("group-chat-message-request.json"))
    message = _load("group-chat-message.json")
    assert set(message) == set(GroupMessageBody.model_fields)
    GroupMessageBody.model_validate(message)
    page = _load("group-chat-messages.json")
    assert set(page) == set(GroupMessagesBody.model_fields)
    GroupMessagesBody.model_validate(page)
    GroupMessageNewsBody.model_validate(_load("group-chat-news.json"))
    GroupChatsBody.model_validate(_load("group-chats.json"))
    # An app of before reads the dot without the field of the groups.
    assert UnreadBody.model_validate({"unread": 1, "requests": 2}).groups == 0
    assert UnreadBody.model_validate(_load("conversations-unread.json")).groups == 1


def test_the_migration_rewrites_nothing() -> None:
    sql = CHAT_SQL.read_text(encoding="utf-8")
    assert "DEFAULT" not in sql.split("CREATE INDEX group_messages_of_sender")[1]


# --- Who reads and writes ---


def test_only_the_members_read_and_write(
    client: TestClient, database: Database
) -> None:
    ada, bob, cleo = (signed_up(client, n) for n in ("ada", "bob", "cleo"))
    group = made(client, ada)
    # Bob sees the public group from outside: 403; an id that is not there 404.
    assert error(chat(client, bob, group), 403, "http_error") == ONLY_MEMBERS
    assert error(said(client, bob, group, "Hi"), 403, "http_error") == ONLY_MEMBERS
    assert error(chat(client, bob, str(uuid4())), 404, "http_error") == NO_GROUP
    # An invite-only group is not there for who is not invited.
    hidden = made(client, ada, access="invite")
    assert error(chat(client, cleo, hidden), 404, "http_error") == NO_GROUP
    # Nor is a group whose admin blocked who asks.
    joins(client, bob, group)
    sent(client, bob, group, "Hi all")
    ok(client.put(f"/users/{public_id(client, bob)}/block", headers=ada))
    assert error(chat(client, bob, group), 404, "http_error") == NO_GROUP
    # Leaving ends the reading; the messages stay.
    joins(client, cleo, group)
    ok(client.delete(f"/groups/{group}/membership", headers=cleo))
    assert chat(client, cleo, group).status_code == 403
    assert len(rows(database, "SELECT id FROM group_messages")) == 1


def test_a_page_the_latest_first_and_what_came_after(client: TestClient) -> None:
    group, ada, bob, _ = hikers(client)
    empty = chat(client, ada, group).json()
    assert empty["messages"] == [] and empty["latest"] == NOTHING_YET
    assert empty["role"] == "admin" and empty["group"]["name"] == GROUP_NAME
    # Its sports, for the sign of a group without a photo (TASK-540, O26).
    assert empty["group"]["sports"] == _load("group-request.json")["sports"]
    assert empty["attachments"]["kinds"] == ["photo"]
    for n in range(3):
        sent(client, ada if n % 2 == 0 else bob, group, f"message {n}")
    first = chat(client, bob, group, limit=2).json()
    assert [m["text"] for m in first["messages"]] == ["message 2", "message 1"]
    assert [m["mine"] for m in first["messages"]] == [False, True]
    assert first["messages"][0]["sender"]["username"] == "ada"
    older = chat(client, bob, group, limit=2, cursor=first["next"]).json()
    assert [m["text"] for m in older["messages"]] == ["message 0"]
    assert older["next"] is None and older["latest"] is None
    # Nothing new: the same place back.
    nothing = chat(client, bob, group, after=first["latest"]).json()
    assert nothing == {"messages": [], "more": False, "latest": first["latest"]}
    sent(client, ada, group, "message 3")
    news = chat(client, bob, group, after=first["latest"]).json()
    assert [m["text"] for m in news["messages"]] == ["message 3"]
    assert news["latest"] != first["latest"]
    both = chat(client, bob, group, after=first["latest"], cursor=first["next"])
    assert both.status_code == 422


def test_a_member_reads_from_when_it_joined(client: TestClient) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    group = made(client, ada)
    sent(client, ada, group, "before Bob")
    joins(client, bob, group)
    sent(client, ada, group, "with Bob")
    assert texts(client, bob, group) == ["with Bob"]
    # Taken out and back in: from then on.
    ok(client.delete(f"/groups/{group}/members/{public_id(client, bob)}", headers=ada))
    sent(client, ada, group, "without Bob")
    joins(client, bob, group)
    sent(client, ada, group, "Bob again")
    assert texts(client, bob, group) == ["Bob again"]
    assert texts(client, ada, group)[-1] == "before Bob"


# --- What a message is ---


def test_every_text_passes_the_filter(client: TestClient, database: Database) -> None:
    group, ada, bob, _ = hikers(client)
    sent(client, ada, group, "Saturday at 7?")
    # Not only the first message, as in a request: every one.
    assert error(said(client, bob, group, "che merda"), 422, "comment_rejected")
    assert error(said(client, bob, group, "   "), 422)
    assert error(said(client, bob, group, "x" * 1001), 422)
    assert [r["text"] for r in rows(database, "SELECT text FROM group_messages")] == [
        "Saturday at 7?"
    ]


def test_a_photo_is_read_by_who_sees_its_message(
    client: TestClient, database: Database, media: MessageMedia
) -> None:
    group, ada, bob, _ = hikers(client)
    dan = signed_up(client, "dan")
    kept = photo(client, ada)
    answer = said(client, ada, group, "", kept)
    assert answer.status_code == 201, answer.text
    attachment = answer.json()["attachment"]
    assert attachment["kind"] == "photo" and attachment["media_id"] == kept
    assert client.get(f"/message-media/{kept}", headers=bob).status_code == 200
    assert client.get(f"/message-media/{kept}", headers=dan).status_code == 404
    # Sent once: not again, here nor in a private message.
    assert error(said(client, ada, group, "", kept), 404, "http_error") == NO_UPLOAD
    # The hourly round keeps it: its message holds it.
    media.sweep()
    assert rows(database, "SELECT id FROM message_media") == [{"id": UUID(kept)}]
    assert client.get(f"/message-media/{kept}", headers=bob).status_code == 200


def test_a_video_is_not_for_the_chat(client: TestClient) -> None:
    group, ada, _, _ = hikers(client)
    answer = client.post(
        "/me/message-media",
        content=video(),
        headers={**ada, "Content-Type": "video/mp4"},
    )
    assert answer.status_code == 201, answer.text
    refused = said(client, ada, group, "", str(answer.json()["id"]))
    assert error(refused, 422) == ONLY_PHOTOS


# --- Deleting, blocking, reporting ---


def test_who_wrote_it_and_the_admins_delete_a_message(client: TestClient) -> None:
    group, ada, bob, cleo = hikers(client)
    bobs = sent(client, bob, group, "Bob's")
    cleos = sent(client, cleo, group, "Cleo's")
    gone = client.delete(f"/group-messages/{cleos}", headers=bob)
    assert error(gone, 403, "http_error") == NOT_YOUR_MESSAGE
    ok(client.delete(f"/group-messages/{bobs}", headers=bob))
    # The admin names Bob co-admin: he deletes Cleo's too, for everybody.
    ok(
        client.put(
            f"/groups/{group}/members/{public_id(client, bob)}/role",
            json={"role": "coadmin"},
            headers=ada,
        )
    )
    ok(client.delete(f"/group-messages/{cleos}", headers=bob))
    assert texts(client, cleo, group) == []
    assert client.delete(f"/group-messages/{cleos}", headers=ada).status_code == 404
    assert client.delete("/group-messages/not-an-id", headers=ada).status_code == 404


def test_two_members_kept_apart_do_not_see_each_other(client: TestClient) -> None:
    group, ada, bob, cleo = hikers(client)
    sent(client, bob, group, "from Bob")
    sent(client, cleo, group, "from Cleo")
    ok(client.put(f"/users/{public_id(client, cleo)}/block", headers=bob))
    assert texts(client, bob, group) == ["from Bob"]
    assert texts(client, cleo, group) == ["from Cleo"]
    assert texts(client, ada, group) == ["from Cleo", "from Bob"]


def test_a_message_is_reported_and_hidden_from_the_email(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    group, ada, bob, cleo = hikers(client)
    dan = signed_up(client, "dan")
    bobs = sent(client, bob, group, "nasty words")
    body = {"kind": "group_message", "id": bobs, "reason": "harassment"}
    own = client.post("/reports", json=body, headers=bob)
    assert error(own, 422) == NOT_YOURSELF_REPORT
    assert client.post("/reports", json=body, headers=dan).status_code == 404
    ok(client.post("/reports", json=body, headers=cleo))
    (report,) = rows(database, "SELECT id FROM reports")
    with database.connect() as conn:
        told = reported(conn, report["id"])
        assert told is not None and told.author == "bob"
        assert "Message: nasty words" in told.lines
        link = Links(b"s" * 32, "https://api.example").new(
            "hide", "group_message", UUID(bobs), wall()
        )
        assert apply(conn, link, wall()) == "done"
    assert texts(client, cleo, group) == []
    assert texts(client, ada, group) == []
    assert texts(client, bob, group) == ["nasty words"]


# --- The push ---


def test_the_push_at_most_once_every_five_minutes_until_read(
    client: TestClient, expo: FakeExpo, wall: WallClock
) -> None:
    group, ada, bob, cleo = hikers(client)
    expo.sent.clear()
    sent(client, ada, group, "Saturday at 7?")
    told = group_pushes(expo)
    assert told == [
        (phone("bob"), f"ada in {GROUP_NAME}: Saturday at 7?"),
        (phone("cleo"), f"ada in {GROUP_NAME}: Saturday at 7?"),
    ]
    (data,) = {str(d) for _, _, d in pushes(expo) if d["kind"] == "group_message"}
    assert data == str({"kind": "group_message", "group_id": group})
    # Again within five minutes: nobody, but Ada told of Bob's answer.
    expo.sent.clear()
    sent(client, ada, group, "Or at 8?")
    sent(client, bob, group, "7 is fine")
    assert group_pushes(expo) == [(phone("ada"), f"bob in {GROUP_NAME}: 7 is fine")]
    # Cleo reads, Bob read by writing: the next one tells them at once.
    ok(client.put(f"/groups/{group}/messages/read", headers=cleo))
    expo.sent.clear()
    sent(client, ada, group, "See you")
    assert [to for to, _ in group_pushes(expo)] == [phone("bob"), phone("cleo")]
    # Not read since: nobody for five minutes, then again.
    expo.sent.clear()
    sent(client, ada, group, "Bring water")
    assert group_pushes(expo) == []
    wall.later(PUSH_EVERY.total_seconds())
    sent(client, ada, group, "And a jacket")
    assert [to for to, _ in group_pushes(expo)] == [phone("bob"), phone("cleo")]


def test_mute_silences_the_chat_and_a_photo_says_so(
    client: TestClient, expo: FakeExpo
) -> None:
    group, ada, bob, cleo = hikers(client)
    ok(client.put(f"/groups/{group}/mute", headers=cleo))
    expo.sent.clear()
    said(client, ada, group, "the top", photo(client, ada))
    assert group_pushes(expo) == [(phone("bob"), f"ada in {GROUP_NAME}: 📷 the top")]


def test_never_in_the_bell_nor_in_the_email_of_the_day(
    client: TestClient, database: Database
) -> None:
    assert "group_message" not in BELL_KINDS
    assert "group_message" not in EMAIL_KINDS
    group, ada, bob, _ = hikers(client)
    sent(client, ada, group, "Saturday at 7?")
    kinds = {r["kind"] for r in rows(database, "SELECT kind FROM notifications")}
    assert "group_message" not in kinds


# --- What is new, the list of the chats ---


def test_the_dot_and_the_list_of_the_chats(client: TestClient) -> None:
    group, ada, bob, _ = hikers(client)
    other = made(client, bob)
    assert unread(client, ada) == 0
    assert client.get("/me/group-chats", headers=ada).json()["chats"] == []
    sent(client, bob, group, "one")
    sent(client, bob, group, "two")
    assert unread(client, ada) == 1
    # Writing reads one's own chat.
    assert unread(client, bob) == 0
    joins(client, ada, other)
    sent(client, bob, other, "in the other")
    listed = client.get("/me/group-chats", headers=ada).json()["chats"]
    assert [c["last"]["text"] for c in listed] == ["in the other", "two"]
    assert [c["unread_count"] for c in listed] == [1, 2]
    sports = _load("group-request.json")["sports"]
    assert [c["group"]["sports"] for c in listed] == [sports, sports]
    ok(client.put(f"/groups/{group}/messages/read", headers=ada))
    assert unread(client, ada) == 1
    paged = client.get("/me/group-chats", params={"limit": 1}, headers=ada).json()
    assert len(paged["chats"]) == 1 and paged["next"] is not None
    rest = client.get(
        "/me/group-chats", params={"cursor": paged["next"]}, headers=ada
    ).json()
    assert [c["last"]["text"] for c in rest["chats"]] == ["two"]
    assert rest["chats"][0]["unread"] is False


# --- Deleted ---


def test_the_group_or_the_account_deleted_takes_the_messages(
    client: TestClient, database: Database
) -> None:
    group, ada, bob, _ = hikers(client)
    sent(client, bob, group, "from Bob")
    said(client, ada, group, "", photo(client, ada))
    ok(client.delete("/me", headers=bob))
    assert len(rows(database, "SELECT id FROM group_messages")) == 1
    ok(client.delete(f"/groups/{group}", headers=ada))
    assert rows(database, "SELECT id FROM group_messages") == []
    assert rows(database, "SELECT id FROM message_media") == []


def test_five_minutes_between_two_pushes() -> None:
    # The user's choice E3 of 2026-12-02.
    assert PUSH_EVERY == timedelta(minutes=5)


# --- The phone's key (TASK-569 part D, ADR-0445) ---


def keyed(
    client: TestClient,
    who: Headers,
    group: str,
    text: str,
    key: str,
    media_id: str | None = None,
) -> Any:
    body: dict[str, Any] = {"text": text, "client_key": key}
    if media_id is not None:
        body["attachment"] = {"media_id": media_id}
    answer = client.post(f"/groups/{group}/messages", json=body, headers=who)
    client.app.state.accounts.now.later()  # type: ignore[attr-defined]
    return answer


def test_the_keys_migration_rewrites_nothing() -> None:
    sql = KEYS_SQL.read_text(encoding="utf-8")
    assert "DEFAULT" not in sql.replace("no default", "")
    assert "CONCURRENTLY" not in sql


def test_the_same_key_again_is_the_same_message_with_no_push(
    client: TestClient, expo: FakeExpo
) -> None:
    group, ada, bob, cleo = hikers(client)
    expo.sent.clear()
    first = keyed(client, ada, group, "Saturday at 7?", "k-0001-aaaa")
    assert first.status_code == 201, first.text
    told = group_pushes(expo)
    assert [to for to, _ in told] == [phone("bob"), phone("cleo")]
    # Both read: a new message would tell them at once, a try again not.
    ok(client.put(f"/groups/{group}/messages/read", headers=bob))
    ok(client.put(f"/groups/{group}/messages/read", headers=cleo))
    again = keyed(client, ada, group, "Saturday at 7?", "k-0001-aaaa")
    assert again.status_code == 201, again.text
    assert again.json() == first.json()
    assert texts(client, bob, group) == ["Saturday at 7?"]
    assert group_pushes(expo) == told
    # Another key, or none, is another message, as before.
    assert keyed(client, ada, group, "Saturday at 7?", "k-0002-bbbb").status_code == 201
    assert said(client, ada, group, "Saturday at 7?").status_code == 201
    assert texts(client, bob, group) == ["Saturday at 7?"] * 3
    # The same key from Bob is Bob's own message.
    assert keyed(client, bob, group, "Yes", "k-0001-aaaa").status_code == 201
    assert texts(client, cleo, group) == ["Yes"] + ["Saturday at 7?"] * 3


def test_the_key_is_one_group_s(client: TestClient) -> None:
    group, ada, _, _ = hikers(client)
    other = made(client, ada)
    here = keyed(client, ada, group, "Hi", "k-same-1111")
    there = keyed(client, ada, other, "Hi", "k-same-1111")
    assert here.status_code == there.status_code == 201
    assert here.json()["id"] != there.json()["id"]


def test_a_photo_sent_again_with_its_key_is_its_message_not_a_404(
    client: TestClient,
) -> None:
    group, ada, bob, _ = hikers(client)
    kept = photo(client, ada)
    first = keyed(client, ada, group, "", "photo-key-1", kept)
    assert first.status_code == 201, first.text
    again = keyed(client, ada, group, "", "photo-key-1", kept)
    assert again.status_code == 201, again.text
    assert again.json()["id"] == first.json()["id"]
    assert again.json()["attachment"]["media_id"] == kept
    assert len(chat(client, bob, group).json()["messages"]) == 1


def test_a_key_still_needs_a_member(client: TestClient) -> None:
    group, _, _, _ = hikers(client)
    dan = signed_up(client, "dan")
    assert error(keyed(client, dan, group, "Hi", "k-dan-0001"), 403, "http_error") == (
        ONLY_MEMBERS
    )


def test_a_key_not_of_letters_and_digits_is_refused(client: TestClient) -> None:
    group, ada, _, _ = hikers(client)
    for key in ("short", "with space 1", "x" * 65):
        assert keyed(client, ada, group, "Hi", key).status_code == 422


def test_the_same_key_twice_at_once_makes_one_message(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    group, ada, bob, _ = hikers(client)
    first = keyed(client, ada, group, "Saturday at 7?", "k-race-0001")
    assert first.status_code == 201, first.text
    # The other send wrote between the look and the write: the first look
    # finds nothing, the write meets the key, the look after finds it.
    real = GroupChat._sent_with
    looks: list[str] = []

    def late(self: GroupChat, *args: Any) -> Any:
        looks.append("look")
        return None if len(looks) == 1 else real(self, *args)

    monkeypatch.setattr(GroupChat, "_sent_with", late)
    again = keyed(client, ada, group, "Saturday at 7?", "k-race-0001")
    assert again.status_code == 201, again.text
    assert again.json()["id"] == first.json()["id"]
    assert looks == ["look", "look"]
    monkeypatch.undo()
    assert texts(client, bob, group) == ["Saturday at 7?"]
