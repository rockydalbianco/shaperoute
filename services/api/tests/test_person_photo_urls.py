"""The members' pictures at their addresses in the lists of people (TASK-556
part A, ADR-0440): the search, the followers, the followed, the requests,
the blocked, the members found from the contacts and the teams of the game
carry `photo_url` beside `photo`. An app that says «photo_urls» in
X-MuW-Reads gets `photo` null and no JPEG is read for it; an app of before
gets every answer as before, with the address beside. In a real PostgreSQL,
with Expo faked."""

from __future__ import annotations

import base64
import hashlib
import re
from collections.abc import Callable
from datetime import timedelta
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_comment_author_photos import with_picture
from test_group_runs import (  # noqa: F401  (the fixtures of the group runs' tests)
    FIXTURES,
    block,
    client,
    database,
    expo,
    follows,
    public_id,
    pusher,
    signed_up,
    wall,
)
from test_messages import Headers

from shaperoute_api.db import Database
from shaperoute_api.follows import (
    READS_PHOTO_URLS,
    SMALL_PHOTOS,
    PersonBody,
    person_columns,
)

URLS = {"X-MuW-Reads": "swimming, PHOTO_URLS "}
# A JPEG of a member read: profile_photos is `p` in every list.
A_JPEG = re.compile(r"\bp\.jpeg\b")
ADDRESS = re.compile(r"^/users/([0-9a-f-]{36})/photo\?v=\d+$")
PHONE = "+393331234567"

People = Callable[[TestClient, Headers], list[dict[str, Any]]]


def body(answer: Any) -> dict[str, Any]:
    assert answer.is_success, answer.text
    return dict(answer.json())


def read(app: TestClient, who: Headers, address: str) -> bytes:
    answer = app.get(address, headers=who)
    assert answer.status_code == 200, answer.text
    return bytes(answer.content)


def stored_small(db: Database, public: str) -> str | None:
    """The small picture in base64 as an answer of before made it, from the
    JPEG kept (follows._person before TASK-556); None without one."""
    with db.connect() as conn:
        row = conn.execute(
            "SELECT p.jpeg FROM users u JOIN profile_photos p ON p.user_id = u.id"
            " WHERE u.public_id = %s",
            (public,),
        ).fetchone()
    return None if row is None else SMALL_PHOTOS.of(bytes(row["jpeg"]))


class World:
    """Ada with a picture, Bob without; each list of part A has both of
    them for Cleo, who has neither a picture nor anything to hide."""

    def __init__(self, app: TestClient) -> None:
        self.app = app
        self.ada = signed_up(app, "ada_runs")
        self.bob = signed_up(app, "bob_runs")
        self.cleo = signed_up(app, "cleo")
        self.dan = signed_up(app, "dan")
        with_picture(app, self.ada)
        # Dan approves who follows (TASK-459): asking him makes a request.
        on = app.put(
            "/me/approve-followers", json={"approve_followers": True}, headers=self.dan
        )
        assert on.status_code == 200, on.text
        for one in (self.ada, self.bob):
            kept = app.put("/me/phone", json={"phone": PHONE}, headers=one)
            assert kept.status_code == 200, kept.text
            # Cleo follows both: «following»; both follow Cleo: «followers».
            follows(app, self.cleo, one)
            follows(app, one, self.cleo)
            # Both ask Dan, who has not answered: Dan's «requests».
            asked = app.post(f"/users/{public_id(app, self.dan)}/follow", headers=one)
            assert asked.status_code == 200, asked.text
        team = body(app.post("/game/teams", json={"name": "Hills"}, headers=self.cleo))
        for one in (self.ada, self.bob):
            body(app.post("/game/teams/join", json={"code": team["code"]}, headers=one))
        self.ada_id = public_id(app, self.ada)
        self.bob_id = public_id(app, self.bob)


def searched(app: TestClient, who: Headers) -> list[dict[str, Any]]:
    return list(body(app.get("/users", params={"q": "_runs"}, headers=who))["people"])


def page_of(path: str) -> People:
    def people(app: TestClient, who: Headers) -> list[dict[str, Any]]:
        return list(body(app.get(path, headers=who))["people"])

    return people


def from_contacts(app: TestClient, who: Headers) -> list[dict[str, Any]]:
    digest = hashlib.sha256(PHONE.encode()).hexdigest()
    answer = app.post("/people/from-contacts", json={"hashes": [digest]}, headers=who)
    return list(body(answer)["people"])


def team_members(app: TestClient, who: Headers) -> list[dict[str, Any]]:
    (team,) = body(app.get("/game/teams", headers=who))["teams"]
    return [one for one in team["members"] if one["username"] != "cleo"]


# Each list of part A, and who reads it with Ada and Bob in it.
LISTS: dict[str, tuple[People, str]] = {
    "search": (searched, "cleo"),
    "following": (page_of("/me/following"), "cleo"),
    "followers": (page_of("/me/followers"), "cleo"),
    "requests": (page_of("/me/follow-requests"), "dan"),
    "contacts": (from_contacts, "cleo"),
    "team": (team_members, "cleo"),
}


def lists(world: World, extra: Headers) -> dict[str, list[dict[str, Any]]]:
    """Ada and Bob in each list, Ada first, read by an app that sends
    `extra` in every request."""
    out = {}
    for name, (people, reader) in LISTS.items():
        who = {**getattr(world, reader), **extra}
        found = [one for one in people(world.app, who) if one["username"] != "cleo"]
        out[name] = sorted(found, key=lambda one: one["username"])
        assert [one["username"] for one in out[name]] == ["ada_runs", "bob_runs"], name
    return out


def test_the_field_is_new_beside_what_was_there() -> None:
    assert PersonBody.model_fields["photo_url"].default is None
    assert set(PersonBody.model_fields) == {
        "public_id",
        "username",
        "photo",
        "photo_url",
    }
    assert READS_PHOTO_URLS == "photo_urls"
    # The app reads the same word from the shared types.
    source = (FIXTURES.parent / "src" / "index.ts").read_text(encoding="utf-8")
    assert f'READS_PHOTO_URLS = "{READS_PHOTO_URLS}"' in source
    assert "NULL::bytea AS jpeg" in person_columns(True)
    assert "p.jpeg" in person_columns(False)
    assert not A_JPEG.search(person_columns(True))


def test_an_app_of_before_gets_the_answer_of_before_and_the_addresses(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    world = World(client)
    small = {"ada_runs": stored_small(database, world.ada_id), "bob_runs": None}
    assert small["ada_runs"] is not None
    for name, people in lists(world, {}).items():
        for one in people:
            # What the answer was before TASK-556, key by key, in its order.
            before = {
                "public_id": one["public_id"],
                "username": one["username"],
                "photo": small[one["username"]],
            }
            # (and where Cleo stands, for the contacts: unchanged).
            kept = {k: v for k, v in one.items() if k not in ("photo_url", "follow")}
            assert kept == before, name
            assert list(one)[:3] == ["public_id", "username", "photo"], name
        ada, bob = people
        assert bob["photo_url"] is None, name
        found = ADDRESS.match(ada["photo_url"])
        assert found is not None and found.group(1) == world.ada_id, name
        # The same small picture, in base64 and at its address.
        assert base64.b64decode(ada["photo"]) == read(
            client, world.cleo, ada["photo_url"]
        ), name


def test_an_app_that_says_photo_urls_gets_the_addresses_only(
    client: TestClient,  # noqa: F811
) -> None:
    world = World(client)
    before = lists(world, {})
    after = lists(world, URLS)
    for name, people in after.items():
        for one, then in zip(people, before[name], strict=True):
            assert one["photo"] is None, name
            assert one["photo_url"] == then["photo_url"], name
            assert set(one) == set(then), name


def test_the_blocked_carry_the_address_too(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, cleo = signed_up(client, "ada"), signed_up(client, "cleo")
    with_picture(client, ada)
    block(client, cleo, ada)
    (one,) = body(client.get("/me/blocked", headers=cleo))["people"]
    assert one["photo"] == stored_small(database, public_id(client, ada))
    assert ADDRESS.match(one["photo_url"])
    (one_now,) = body(client.get("/me/blocked", headers={**cleo, **URLS}))["people"]
    assert one_now["photo"] is None
    assert one_now["photo_url"] == one["photo_url"]
    # Across the block the address answers nothing, as the picture of
    # someone without one (avatars.py).
    assert client.get(one["photo_url"], headers=cleo).status_code == 404


def test_a_new_picture_has_a_new_address(
    client: TestClient,  # noqa: F811
    wall: Any,  # noqa: F811
) -> None:
    world = World(client)
    first = lists(world, URLS)["search"][0]["photo_url"]
    was = read(client, world.cleo, first)
    wall.t += timedelta(seconds=60)
    with_picture(client, world.ada, shade=90)
    now = lists(world, URLS)["search"][0]["photo_url"]
    assert now != first
    assert read(client, world.cleo, now) != was


def test_no_jpeg_is_read_for_an_app_that_says_photo_urls(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    world = World(client)
    eve = signed_up(client, "eve")
    block(client, eve, world.ada)
    statements: list[str] = []
    run = psycopg.Connection.execute

    def counted(self: Any, query: Any, *args: Any, **kwargs: Any) -> Any:
        statements.append(str(query))
        return run(self, query, *args, **kwargs)

    with monkeypatch.context() as patch:
        patch.setattr(psycopg.Connection, "execute", counted)
        lists(world, URLS)
        body(client.get("/me/blocked", headers={**eve, **URLS}))
        people = [s for s in statements if "photo_at" in s]
        # Search, three pages of follows, contacts, team, blocked.
        assert len(people) >= 7
        assert not [s for s in statements if A_JPEG.search(s)]
        statements.clear()
        lists(world, {})
        assert [s for s in statements if A_JPEG.search(s)]


def test_a_word_like_it_is_not_it(
    client: TestClient,  # noqa: F811
) -> None:
    world = World(client)
    for value in ("photo_urlsx", "photo-urls", "photos"):
        ada, _ = lists(world, {"X-MuW-Reads": value})["search"]
        assert ada["photo"] is not None, value
    ada, _ = lists(world, {"X-MuW-Reads": "photo_urls"})["search"]
    assert ada["photo"] is None
