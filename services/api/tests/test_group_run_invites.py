"""«Invite» (TASK-592 part E4, ADR-0456) in a real PostgreSQL, with Expo
faked: an outing for the followers and who is invited, made with its message
in one transaction and only in an open conversation; who sees where it meets,
at every endpoint, and who does not; the same invitation twice; the most in a
day; the push without a place or a time; the card, gone with the outing; what
the apps already installed read; the migration over the rows already there.
The bodies are the examples of packages/shared-types/fixtures."""

from __future__ import annotations

import contextlib
import io
import shutil
import threading
import zipfile
from datetime import timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from psycopg import errors as pg_errors
from route_engine.network import FileSource
from test_group_runs import (
    DAY,
    HOUR,
    MILAN,
    NOW,
    Headers,
    WallClock,
    _load,
    block,
    detail,
    error,
    follows,
    going,
    names,
    phone,
    public_id,
    pushes,
    rows,
    sending,
    signed_up,
)
from test_push import FAST_HASHER, FakeExpo

from shaperoute_api import outing_invites
from shaperoute_api.access import LIMIT_VARIABLE
from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.data_copy import DataCopies, DataCopyRound, install_data_copy
from shaperoute_api.db import Database, migrations
from shaperoute_api.group_runs import (
    DESTINATION_WRONG,
    MAX_UPCOMING,
    SPORT_WRONG,
    TOO_MANY,
    GroupRunDetailBody,
)
from shaperoute_api.messages import (
    ATTACHMENT_IN_REQUEST,
    READS_OUTING,
    WAITING,
    MessagesBody,
)
from shaperoute_api.outing_invites import (
    MAX_INVITES_A_DAY,
    MAX_INVITES_TO_ONE,
    TOO_MANY_INVITES,
    OutingInviteRequestBody,
    OutingInvites,
)
from shaperoute_api.outing_weather import install_outing_weather
from shaperoute_api.push import TEXTS

SHARED = Path(__file__).parents[3] / "packages/shared-types/src/outingInvite.ts"
SPORTS = "hiking, walking"
WITH = {"with": "attachments"}
MIGRATION = "0134_group_run_invites.sql"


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
def client(
    database: Database,
    expo: FakeExpo,
    wall: WallClock,
    monkeypatch: pytest.MonkeyPatch,
) -> TestClient:
    # Some tests send more than the POSTs of a minute.
    monkeypatch.setenv(LIMIT_VARIABLE, "0")
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=wall, hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    app.state.pusher = sending(database, expo)
    # Without MET Norway: the weather is null, and still only for who sees it.
    install_outing_weather(app)
    return TestClient(app)


# --- Helpers ---


def user(client: TestClient, name: str, push: bool = False) -> Headers:
    """A new account, from an app that reads the outing's sport and an
    outing attached."""
    return {
        **signed_up(client, name, push),
        "X-MuW-Reads": f"{SPORTS}, {READS_OUTING}",
    }


def write(client: TestClient, who: Headers, to: Headers) -> Any:
    return client.post(
        f"/conversations/{public_id(client, to)}/messages",
        json={"text": "Hello"},
        headers=who,
    )


def in_touch(client: TestClient, one: Headers, two: Headers) -> None:
    """An open conversation between two who do not follow each other."""
    assert write(client, one, two).status_code == 201
    accepted = client.put(
        f"/conversations/{public_id(client, one)}/accept", headers=two
    )
    assert accepted.status_code == 204, accepted.text


def invite(client: TestClient, who: Headers, whom: Headers, **changes: Any) -> Any:
    """The example, a day after NOW unless `starts_at` says otherwise."""
    body = {
        **_load("outing-invite-request.json"),
        "starts_at": (NOW + DAY).isoformat(),
        **changes,
    }
    return client.post(
        f"/users/{public_id(client, whom)}/outing-invites", json=body, headers=who
    )


def invited(
    client: TestClient, who: Headers, whom: Headers, **changes: Any
) -> dict[str, Any]:
    answer = invite(client, who, whom, **changes)
    assert answer.status_code == 201, answer.text
    return dict(answer.json())


def card(client: TestClient, who: Headers, other: Headers) -> Any:
    """The outing of the latest message, as `who` reads it."""
    answer = client.get(
        f"/conversations/{public_id(client, other)}/messages", params=WITH, headers=who
    )
    assert answer.status_code == 200, answer.text
    attachment = answer.json()["messages"][0]["attachment"]
    assert attachment["kind"] == "outing"
    return attachment["outing"]


def feed(client: TestClient, who: Headers, point: Any = None) -> list[str]:
    where = {} if point is None else {"lat": point[0], "lon": point[1]}
    answer = client.get("/group-runs", params={"outings": "true", **where}, headers=who)
    assert answer.status_code == 200, answer.text
    return [one["id"] for one in answer.json()["group_runs"]]


def on_profile(client: TestClient, who: Headers, owner: Headers) -> list[str]:
    answer = client.get(
        f"/users/{public_id(client, owner)}/group-runs",
        params={"outings": "true"},
        headers=who,
    )
    if answer.status_code == 404:  # across a block there is no profile
        return []
    assert answer.status_code == 200, answer.text
    return [one["id"] for one in answer.json()["upcoming"]]


def sees(client: TestClient, who: Headers, owner: Headers, outing_id: str) -> bool:
    """Whether `who` sees the outing: the same answer from every endpoint
    that says something of it, or the test fails."""
    whole = client.get(f"/group-runs/{outing_id}", headers=who)
    said = {
        "detail": whole.status_code == 200,
        "going": client.get(f"/group-runs/{outing_id}/going", headers=who).is_success,
        "weather": client.get(
            f"/group-runs/{outing_id}/weather", headers=who
        ).is_success,
        # The rides are the members' of a group: 403 to who sees the outing.
        "rides": client.get(f"/group-runs/{outing_id}/rides", headers=who).status_code
        == 403,
        "ride": client.put(
            f"/group-runs/{outing_id}/ride", json={"kind": "need"}, headers=who
        ).status_code
        == 403,
        "I'm going": client.put(
            f"/group-runs/{outing_id}/going", headers=who
        ).is_success,
        # From Milan, far from the meeting point: not for being near it.
        "feed": outing_id in feed(client, who, MILAN),
        "profile": outing_id in on_profile(client, who, owner),
    }
    client.delete(f"/group-runs/{outing_id}/going", headers=who)
    assert len(set(said.values())) == 1, said
    if not said["detail"]:
        assert whole.status_code == 404
        # Near the meeting point neither: nearness shows nothing by itself.
        near = _load("outing-invite-request.json")["meeting_point"]
        assert outing_id not in feed(client, who, near)
    return said["detail"]


# --- The contract ---


def test_the_examples_are_the_bodies() -> None:
    OutingInviteRequestBody.model_validate(_load("outing-invite-request.json"))
    MessagesBody.model_validate(_load("message-outing.json"))
    source = SHARED.read_text(encoding="utf-8")
    assert f"OUTING_INVITES_A_DAY_MAX = {MAX_INVITES_A_DAY};" in source
    assert f"OUTING_INVITES_TO_ONE_MAX = {MAX_INVITES_TO_ONE};" in source


def test_an_invitation_is_an_outing_and_a_message(
    client: TestClient, database: Database
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    GroupRunDetailBody.model_validate(outing)
    assert (outing["visibility"], outing["group_id"]) == ("followers", None)
    assert outing["destination"] == "Around Lake Levico"
    assert (outing["points"], outing["preview"]) == ([], [])
    assert outing["start"] == [46.0072, 11.2989]
    shown = {
        "id": outing["id"],
        "title": "Sunday walk by the lake",
        "activity": "hiking",
        "starts_at": outing["starts_at"],
    }
    assert card(client, bob, ada) == {**shown, "i_am_going": False}
    assert card(client, ada, bob) == {**shown, "i_am_going": True}
    going(client, bob, outing["id"])
    assert card(client, bob, ada)["i_am_going"] is True
    assert names(detail(client, ada, outing["id"])["people"]) == ["ada", "bob"]
    # The list of the conversations and the news say the same.
    listed = client.get("/me/conversations", params=WITH, headers=bob).json()
    last = listed["conversations"][0]["last"]
    assert last["attachment"]["outing"]["id"] == outing["id"]


# --- Who sees where it meets ---


def test_the_followers_and_who_is_invited_see_it_and_nobody_else(
    client: TestClient,
) -> None:
    ada, bob, fan, asking, friend, stranger = (
        user(client, n) for n in ("ada", "bob", "fan", "asking", "friend", "stranger")
    )
    in_touch(client, bob, ada)
    follows(client, fan, ada)
    # A private profile: asked and not accepted yet. And one ada follows, who
    # does not follow her.
    private = client.put(
        "/me/approve-followers", json={"approve_followers": True}, headers=ada
    )
    assert private.status_code == 200, private.text
    pending = client.post(f"/users/{public_id(client, ada)}/follow", headers=asking)
    assert pending.status_code == 200, pending.text
    follows(client, ada, friend)
    outing = invited(client, ada, bob)
    seen = {
        name: sees(client, who, ada, outing["id"])
        for name, who in (
            ("bob", bob),
            ("fan", fan),
            ("asking", asking),
            ("friend", friend),
            ("stranger", stranger),
        )
    }
    assert seen == {
        "bob": True,
        "fan": True,
        "asking": False,
        "friend": False,
        "stranger": False,
    }


def test_who_is_invited_sees_only_that_outing(client: TestClient) -> None:
    ada, bob, eve = (user(client, n) for n in ("ada", "bob", "eve"))
    in_touch(client, bob, ada)
    in_touch(client, eve, ada)
    first = invited(client, ada, bob)
    second = invited(client, ada, eve, title="Another walk")
    assert sees(client, bob, ada, first["id"])
    assert not sees(client, bob, ada, second["id"])


def test_who_stops_following_still_sees_it(client: TestClient) -> None:
    ada, bob, fan = (user(client, n) for n in ("ada", "bob", "fan"))
    follows(client, bob, ada)
    follows(client, fan, ada)
    outing = invited(client, ada, bob)
    for who in (bob, fan):
        stopped = client.delete(f"/users/{public_id(client, ada)}/follow", headers=who)
        assert stopped.is_success, stopped.text
    assert sees(client, bob, ada, outing["id"])
    assert card(client, bob, ada)["id"] == outing["id"]
    # The fan was not invited: a follower while it follows, and no more.
    assert not sees(client, fan, ada, outing["id"])


@pytest.mark.parametrize("blocker", ["ada", "bob"])
def test_a_block_either_way_hides_it_for_good(
    client: TestClient, database: Database, blocker: str
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    going(client, bob, outing["id"])
    who, whom = (ada, bob) if blocker == "ada" else (bob, ada)
    block(client, who, whom)
    assert not sees(client, bob, ada, outing["id"])
    assert names(detail(client, ada, outing["id"])["people"]) == ["ada"]
    assert rows(database, "SELECT * FROM group_run_invites") == []
    # Unblocking brings nothing back.
    undone = client.delete(f"/users/{public_id(client, whom)}/block", headers=who)
    assert undone.is_success, undone.text
    assert not sees(client, bob, ada, outing["id"])


def test_an_unblock_takes_away_an_invitation_written_meanwhile(
    client: TestClient, database: Database
) -> None:
    """An invitation that did not see the block yet, written after the block
    took the others away: here by hand."""
    ada, bob = user(client, "ada"), user(client, "bob")
    in_touch(client, bob, ada)
    outing = invited(client, ada, bob)
    path = f"/users/{public_id(client, ada)}/block"
    # Nobody was blocked: undoing nothing takes no invitation away.
    assert client.delete(path, headers=bob).is_success
    assert sees(client, bob, ada, outing["id"])
    block(client, bob, ada)
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO group_run_invites (group_run_id, user_id, created_at)"
            " SELECT %s, id, %s FROM users WHERE username = 'bob'",
            (outing["id"], NOW),
        )
    assert not sees(client, bob, ada, outing["id"])
    assert client.delete(path, headers=bob).is_success
    assert not sees(client, bob, ada, outing["id"])


def test_it_stays_once_the_conversation_is_not_open(
    client: TestClient, database: Database
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    in_touch(client, bob, ada)
    outing = invited(client, ada, bob)
    # No way back from `open` in the app but a block: written by hand.
    with database.connect() as conn:
        conn.execute("UPDATE conversation_members SET accepted_at = NULL")
    assert error(invite(client, ada, bob, title="Again"), 409, "http_error")
    assert sees(client, bob, ada, outing["id"])


def test_a_hidden_organiser_or_outing_is_seen_by_nobody_else(
    client: TestClient, database: Database
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    with database.connect() as conn:
        conn.execute("UPDATE group_runs SET hidden_at = %s", (NOW,))
    assert not sees(client, bob, ada, outing["id"])
    assert card(client, bob, ada) is None
    with database.connect() as conn:
        conn.execute("UPDATE group_runs SET hidden_at = NULL")
        conn.execute("UPDATE users SET hidden_at = %s WHERE username = 'ada'", (NOW,))
    assert client.get(f"/group-runs/{outing['id']}", headers=bob).status_code == 404


def test_a_deleted_account_takes_its_invitations(
    client: TestClient, database: Database
) -> None:
    ada, bob, eve = (user(client, n) for n in ("ada", "bob", "eve"))
    in_touch(client, bob, ada)
    in_touch(client, eve, ada)
    outing = invited(client, ada, bob)
    kept = invited(client, ada, eve)
    assert client.delete("/me", headers=bob).status_code == 204
    left = rows(database, "SELECT group_run_id FROM group_run_invites")
    assert [str(row["group_run_id"]) for row in left] == [kept["id"]]
    assert client.get(f"/group-runs/{outing['id']}", headers=ada).status_code == 200
    assert client.delete("/me", headers=ada).status_code == 204
    assert rows(database, "SELECT id FROM group_runs") == []
    assert rows(database, "SELECT group_run_id FROM group_run_invites") == []


# --- Only in an open conversation, all or nothing ---


def nothing_made(database: Database) -> bool:
    return all(
        rows(database, f"SELECT 1 FROM {table}") == []
        for table in ("group_runs", "group_run_invites", "conversations", "messages")
    )


def test_not_outside_an_open_conversation(
    client: TestClient, database: Database, expo: FakeExpo
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob", push=True)
    # Following is not enough: who receives has to follow, or have accepted.
    follows(client, ada, bob)
    expo.sent.clear()
    said = error(invite(client, ada, bob), 409, "http_error")
    assert said == ATTACHMENT_IN_REQUEST
    assert nothing_made(database)
    assert write(client, ada, bob).status_code == 201
    expo.sent.clear()
    assert error(invite(client, ada, bob), 409, "http_error") == WAITING
    assert rows(database, "SELECT 1 FROM group_runs") == []
    assert expo.sent == []


def test_to_nobody_to_oneself_and_across_a_block(
    client: TestClient, database: Database
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    assert (
        client.post(
            f"/users/{uuid4()}/outing-invites",
            json={
                **_load("outing-invite-request.json"),
                "starts_at": (NOW + DAY).isoformat(),
            },
            headers=ada,
        ).status_code
        == 404
    )
    error(invite(client, ada, ada), 422)
    block(client, bob, ada)
    error(invite(client, ada, bob), 404, "http_error")
    assert nothing_made(database)


def test_a_message_that_fails_leaves_no_outing(
    client: TestClient, database: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)

    def broken(*_: Any) -> Any:
        raise RuntimeError("the message was not kept")

    monkeypatch.setattr(OutingInvites, "_message", staticmethod(broken))
    with pytest.raises(RuntimeError):
        invite(client, ada, bob)
    assert nothing_made(database)


def test_what_an_outing_refuses(client: TestClient, database: Database) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    assert error(invite(client, ada, bob, activity="strength"), 422) == SPORT_WRONG
    assert (
        error(invite(client, ada, bob, destination="x" * 81), 422) == DESTINATION_WRONG
    )
    error(invite(client, ada, bob, title=" "), 422)
    error(invite(client, ada, bob, starts_at=NOW.isoformat()), 422)
    # Nothing to choose about who sees it.
    error(invite(client, ada, bob, visibility="everyone"), 422)
    assert nothing_made(database)


# --- The same one twice, and the most in a day ---


def test_the_same_invitation_twice_is_one(
    client: TestClient, database: Database, expo: FakeExpo
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob", push=True)
    follows(client, bob, ada)
    expo.sent.clear()
    first, second = invited(client, ada, bob), invited(client, ada, bob)
    assert first["id"] == second["id"]
    assert len(rows(database, "SELECT 1 FROM messages")) == 1
    assert len(expo.sent) == 1
    # Another place is another invitation; so is the same one once cancelled.
    other = invited(client, ada, bob, meeting_point=[46.01, 11.3])
    assert client.delete(f"/group-runs/{first['id']}", headers=ada).is_success
    again = invited(client, ada, bob)
    assert len({first["id"], other["id"], again["id"]}) == 3


def test_two_requests_together_are_one_invitation(
    client: TestClient, database: Database, expo: FakeExpo
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob", push=True)
    follows(client, bob, ada)
    expo.sent.clear()
    barrier = threading.Barrier(2)
    answers: list[Any] = []

    def ask() -> None:
        barrier.wait()
        answers.append(invite(client, ada, bob))

    threads = [threading.Thread(target=ask) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert [answer.status_code for answer in answers] == [201, 201]
    assert len({answer.json()["id"] for answer in answers}) == 1
    for table in ("group_runs", "group_run_invites", "messages"):
        assert len(rows(database, f"SELECT 1 FROM {table}")) == 1, table
    assert len(expo.sent) == 1


def test_two_requests_to_two_members_keep_the_most_in_a_day(
    client: TestClient, database: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The last one of the day, asked for two members at once: two different
    conversations, so only the lock on who invites counts them one by one.
    Each waits, its count done, for the other to count too: without the lock
    both would find room, and both would go."""
    monkeypatch.setattr(outing_invites, "MAX_INVITES_A_DAY", 1)
    ada, bob, eve = (user(client, n) for n in ("ada", "bob", "eve"))
    follows(client, bob, ada)
    follows(client, eve, ada)
    counted = threading.Barrier(2)
    count = OutingInvites._check_counts

    def count_then_wait(*args: Any) -> None:
        count(*args)
        with contextlib.suppress(threading.BrokenBarrierError):
            counted.wait(timeout=2)

    monkeypatch.setattr(OutingInvites, "_check_counts", staticmethod(count_then_wait))
    answers: list[Any] = []
    threads = [
        threading.Thread(target=lambda whom=whom: answers.append(whom()))
        for whom in (lambda: invite(client, ada, bob), lambda: invite(client, ada, eve))
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(answer.status_code for answer in answers) == [201, 429]
    for table in ("group_runs", "group_run_invites", "messages"):
        assert len(rows(database, f"SELECT 1 FROM {table}")) == 1, table


def test_an_invitation_and_a_message_together_both_go(
    client: TestClient, database: Database
) -> None:
    """The two take the same locks: neither waits for the other for ever."""
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    barrier = threading.Barrier(2)
    codes: list[int] = []

    def ask(what: Any) -> None:
        barrier.wait()
        codes.append(what().status_code)

    threads = [
        threading.Thread(target=ask, args=(lambda: invite(client, ada, bob),)),
        threading.Thread(target=ask, args=(lambda: write(client, ada, bob),)),
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert codes == [201, 201]
    assert len(rows(database, "SELECT 1 FROM messages")) == 2


def test_the_most_to_one_member_in_a_day(
    client: TestClient, wall: WallClock, expo: FakeExpo
) -> None:
    ada, bob, eve = (user(client, n) for n in ("ada", "bob", "eve"))
    follows(client, bob, ada)
    follows(client, eve, ada)
    for n in range(MAX_INVITES_TO_ONE):
        outing = invited(client, ada, bob, title=f"Walk {n}")
        # Cancelling does not give one back.
        assert client.delete(f"/group-runs/{outing['id']}", headers=ada).is_success
        wall.t += HOUR
    refused = invite(client, ada, bob, title="One more")
    assert error(refused, 429, "too_many_requests") == TOO_MANY_INVITES
    left = DAY - MAX_INVITES_TO_ONE * HOUR
    assert refused.headers["Retry-After"] == str(int(left.total_seconds()))
    assert invite(client, ada, eve, title="One more").status_code == 201
    wall.t = NOW + DAY + timedelta(seconds=1)
    starts_at = (wall.t + DAY).isoformat()
    assert invite(client, ada, bob, starts_at=starts_at).status_code == 201


def test_the_most_in_a_day_and_upcoming(client: TestClient, database: Database) -> None:
    ada = user(client, "ada")
    friends = [user(client, f"friend{n}") for n in range(MAX_INVITES_A_DAY + 1)]
    # In the database: so many follows in a minute are refused.
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO follows (follower_id, followed_id, status, asked_at,"
            " accepted_at) SELECT f.id, a.id, 'accepted', %s, %s FROM users f, users a"
            " WHERE a.username = 'ada' AND f.username LIKE 'friend%%'",
            (NOW, NOW),
        )
    made = [invited(client, ada, friend) for friend in friends[:MAX_UPCOMING]]
    assert error(invite(client, ada, friends[-1]), 422) == TOO_MANY
    for outing in made:
        assert client.delete(f"/group-runs/{outing['id']}", headers=ada).is_success
    for friend in friends[MAX_UPCOMING:MAX_INVITES_A_DAY]:
        outing = invited(client, ada, friend)
        assert client.delete(f"/group-runs/{outing['id']}", headers=ada).is_success
    refused = invite(client, ada, friends[-1])
    assert error(refused, 429, "too_many_requests") == TOO_MANY_INVITES


# --- The push and the card ---


def test_the_push_names_who_invites_and_nothing_else(
    client: TestClient, expo: FakeExpo
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob", push=True)
    fan = user(client, "fan", push=True)
    follows(client, bob, ada)
    follows(client, fan, ada)
    expo.sent.clear()
    invited(client, ada, bob)
    # Bob alone, and the whole message without the title, the place, the time.
    ((to, text, data),) = pushes(expo)
    assert (to, text) == (phone("bob"), "ada invites you on an outing")
    assert data["kind"] == "message"
    whole = str(expo.sent)
    for secret in ("Sunday", "Levico", "beach", "coffee", "46.0", "11.2", "2026"):
        assert secret not in whole, secret
    assert set(TEXTS["message_outing"]) == {"en", "de", "it", "es", "fr"}
    for template in TEXTS["message_outing"].values():
        assert template.replace("{name}", "").count("{") == 0


def test_the_card_goes_with_the_outing(client: TestClient) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    assert client.delete(f"/group-runs/{outing['id']}", headers=ada).is_success
    assert card(client, bob, ada) is None
    assert card(client, ada, bob) is None


def test_a_message_cannot_carry_an_outing_by_itself(client: TestClient) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    answer = client.post(
        f"/conversations/{public_id(client, bob)}/messages",
        params=WITH,
        json={"text": "", "attachment": {"group_run_id": outing["id"]}},
        headers=ada,
    )
    assert answer.status_code == 422


def test_the_copy_of_who_is_invited_does_not_say_where(
    client: TestClient, database: Database, wall: WallClock, tmp_path: Path
) -> None:
    """«Download my data»: the outing is its organiser's; who was invited
    has the invitation and the message, without the outing's texts."""
    copies = DataCopies(
        database, tmp_path, wall, most_bytes=50_000_000, most_all_bytes=500_000_000
    )
    install_data_copy(client.app, copies)  # type: ignore[arg-type]
    copies.ready = lambda *_: None
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    said: dict[str, str] = {}
    for name, who in (("ada", ada), ("bob", bob)):
        assert client.post("/me/data-copy", headers=who).is_success
        DataCopyRound(copies).once()
        answer = client.get("/me/data-copy/file", headers=who)
        assert answer.status_code == 200, answer.text
        archive = zipfile.ZipFile(io.BytesIO(answer.content))
        said[name] = "".join(
            archive.read(one).decode("utf-8", "replace") for one in archive.namelist()
        )
    assert "Sunday walk by the lake" in said["ada"]
    assert outing["id"] in said["bob"]
    for secret in ("Sunday walk", "Levico", "beach entrance", "46.0072", "11.2989"):
        assert secret not in said["bob"], secret


# --- The apps already installed ---


def test_an_app_of_before_reads_a_text_in_the_chat(client: TestClient) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    invited(client, ada, bob)
    path = f"/conversations/{public_id(client, ada)}/messages"
    old = {**bob, "X-MuW-Reads": f"{SPORTS}, live"}
    for params in (WITH, {}):
        message = client.get(path, params=params, headers=old).json()["messages"][0]
        assert (message["text"], message["attachment"]) == ("[Outing]", None)


def test_an_app_of_before_reads_the_outing_without_a_destination(
    client: TestClient,
) -> None:
    """1.2.2 and OTA 48 (groupRunsApi.ts) take a null «Destination» in a
    list (isGroupRun), and then do not open the outing: isGroupRunDetail
    wants a text for one without a route."""
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob, destination=None)
    whole = detail(client, bob, outing["id"])
    listed = client.get("/group-runs", params={"outings": "true"}, headers=bob)
    profile = client.get(
        f"/users/{public_id(client, ada)}/group-runs",
        params={"outings": "true"},
        headers=bob,
    )
    for one in (
        whole,
        *listed.json()["group_runs"],
        *profile.json()["upcoming"],
    ):
        assert one["id"] == outing["id"]
        assert one["destination"] == ""
        assert (one["preview"], one["group_id"], one["group_name"]) == ([], None, None)
        assert one["visibility"] in ("everyone", "followers", "group")
        assert one["distance_m"] is None
    assert whole["points"] == []
    # An app of before TASK-495 C2 is not shown it in its lists.
    assert client.get("/group-runs", headers=bob).json()["group_runs"] == []


def test_the_organiser_changes_it_with_or_without_a_destination(
    client: TestClient,
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    body = {"title": "Later", "starts_at": (NOW + 2 * DAY).isoformat()}
    path = f"/group-runs/{outing['id']}"
    for sent, kept in (({}, ""), ({"destination": "The hut"}, "The hut")):
        changed = client.put(path, json={**body, **sent}, headers=ada)
        assert changed.status_code == 200, changed.text
        assert changed.json()["destination"] == kept
    assert card(client, bob, ada)["title"] == "Later"


# --- The migration ---


def test_the_rows_already_there_pass_the_new_checks(
    database_url: str, tmp_path: Path
) -> None:
    """0134 adds its checks NOT VALID. Rows written before it, a route, an
    outing of a group, a message of text and one with a live, are still
    there after it, and pass the new checks."""
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path)
    before = Database(database_url)
    before.migrate(tmp_path)
    with before.connect() as conn:
        for name in ("ada", "bob"):
            conn.execute(
                "INSERT INTO users (email, password_hash, username, confirmed_16_at,"
                " created_at) VALUES (%s, 'x', %s, %s, %s)",
                (f"{name}@example.com", name, NOW, NOW),
            )
        conn.execute(
            "INSERT INTO groups (name, sports, city, area, access, created_at,"
            " updated_at) VALUES ('Lake', '{hiking}', 'Levico Terme',"
            " 'POINT(11.3 46)', 'public', %s, %s)",
            (NOW, NOW),
        )
        conn.execute(
            "INSERT INTO group_runs (owner_id, title, starts_at, visibility,"
            " activity, city, distance_m, route_m, similarity, line, start,"
            " created_at, updated_at) SELECT id, 'Star', %s, 'everyone', 'running',"
            " 'Trento', 5000, 5120, 0.9,"
            " ST_GeomFromText('LINESTRING(11.12 46.06,11.13 46.07)', 4326),"
            " 'POINT(11.12 46.06)', %s, %s FROM users WHERE username = 'ada'",
            (NOW, NOW, NOW),
        )
        conn.execute(
            "INSERT INTO group_runs (owner_id, group_id, title, starts_at,"
            " visibility, activity, city, destination, start, created_at,"
            " updated_at) SELECT u.id, g.id, 'Hut', %s, 'group', 'hiking',"
            " 'Levico Terme', 'The hut', 'POINT(11.3 46)', %s, %s"
            " FROM users u, groups g WHERE u.username = 'ada'",
            (NOW, NOW, NOW),
        )
        conn.execute(
            "INSERT INTO conversations (low_id, high_id, created_at)"
            " SELECT min(id), max(id), %s FROM users",
            (NOW,),
        )
        for text, attachment, live in (("Hello", None, None), ("", "live", uuid4())):
            conn.execute(
                "INSERT INTO messages (conversation_id, sender_id, text, created_at,"
                " attachment, live_share_id) SELECT id, low_id, %s, %s, %s, %s"
                " FROM conversations",
                (text, NOW, attachment, live),
            )
    applied = before.migrate()
    assert applied[0] == MIGRATION.removesuffix(".sql")
    assert len(rows(before, "SELECT 1 FROM group_runs")) == 2
    assert len(rows(before, "SELECT 1 FROM messages WHERE group_run_id IS NULL")) == 2
    with before.connect() as conn:
        for table, check in (
            ("group_runs", "group_runs_route_check"),
            ("messages", "messages_attachment_check"),
            ("messages", "messages_outing_check"),
        ):
            conn.execute(f"ALTER TABLE {table} VALIDATE CONSTRAINT {check}")


@pytest.mark.parametrize(
    "change",
    [
        "UPDATE group_runs SET distance_m = 5000",
        "UPDATE group_runs SET visibility = 'group'",
        "UPDATE messages SET attachment = 'live'",
        "UPDATE messages SET attachment = 'something'",
    ],
)
def test_the_new_checks_hold(
    client: TestClient, database: Database, change: str
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    invited(client, ada, bob)
    with pytest.raises(pg_errors.CheckViolation), database.connect() as conn:
        conn.execute(change)
