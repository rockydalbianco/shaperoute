"""The members' pictures at their addresses in the groups, the group runs,
the lives, the yoga classes and the profile (TASK-556 part C, ADR-0440):
every person there carries `photo_url` beside `photo`, the profile's with
`side=256` for its bigger picture. An app that says «photo_urls» in
X-MuW-Reads gets `photo` null and no JPEG is read for it; an app of before
gets every answer as before, with the address beside. In a real PostgreSQL,
with Expo faked."""

from __future__ import annotations

import base64
import re
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_comment_author_photos import with_picture
from test_group_chat import (  # noqa: F401  (the fixtures of the chat's tests)
    client,
    database,
    expo,
    joins,
    made,
    media,
    wall,
)
from test_group_runs import asked as group_run_asked
from test_group_runs import follows, public_id, signed_up
from test_messages import Headers, WallClock
from test_planned_lives import fixture
from test_yoga_classes import asked as yoga_asked

from shaperoute_api.avatars import avatar_url, big_avatar_url
from shaperoute_api.db import Database
from shaperoute_api.follows import SMALL_PHOTOS
from shaperoute_api.yoga_teachers import switch_on

# A JPEG of a member read: profile_photos is `p` wherever a person is.
A_JPEG = re.compile(r"\bp\.jpeg\b")
URLS = {"X-MuW-Reads": "swimming, PHOTO_URLS "}
# The NOW of each part's own tests: their requests start after it.
RUNS_NOW = datetime(2026, 11, 2, 12, 0, tzinfo=UTC)
LIVES_NOW = datetime(2026, 11, 14, 8, 0, tzinfo=UTC)
YOGA_NOW = datetime(2026, 12, 3, 12, 0, tzinfo=UTC)
TRENTO = {"lat": 46.067, "lon": 11.1215}
PICTURED = ("ada", "bob")


def body(answer: Any) -> Any:
    assert answer.is_success, answer.text
    return answer.json()


class World:
    """Ada, with a picture, has a group with Bob in it, a private one he
    asked to join, a group run he goes to, a planned live he follows and a
    yoga class she teaches and he booked; Bob has a picture too."""

    def __init__(self, app: TestClient, db: Database, clock: WallClock) -> None:
        self.app, self.wall = app, clock
        clock.t = RUNS_NOW
        self.ada, self.bob = signed_up(app, "ada"), signed_up(app, "bob")
        with_picture(self.app, self.ada)
        with_picture(self.app, self.bob, shade=90)
        self.ada_id = public_id(app, self.ada)
        self.group = made(app, self.ada)
        joins(app, self.bob, self.group)
        self.closed = made(app, self.ada, access="request")
        joins(app, self.bob, self.closed)
        run = app.post(
            "/group-runs", json=group_run_asked(at=RUNS_NOW), headers=self.ada
        )
        self.run = body(run)["id"]
        assert app.put(f"/group-runs/{self.run}/going", headers=self.bob).is_success
        clock.t = LIVES_NOW
        follows(app, self.bob, self.ada)
        live = app.post(
            "/me/planned-lives",
            json=fixture("planned-live-request.json"),
            headers=self.ada,
        )
        self.live = body(live)["id"]
        clock.t = YOGA_NOW
        switch_on(db, "ada", clock())
        lesson = app.post("/yoga-classes", json=yoga_asked(), headers=self.ada)
        self.lesson = body(lesson)["id"]
        booked = app.put(f"/yoga-classes/{self.lesson}/booking", headers=self.bob)
        assert booked.status_code == 204, booked.text

    def answers(self, extra: Headers) -> dict[str, Any]:
        """Each answer of part C to an app that sends `extra`, every request
        from it: Bob reads, but where only Ada may (the members' admin's
        lists, who booked), Ada does."""
        app, clock = self.app, self.wall
        ada, bob = {**self.ada, **extra}, {**self.bob, **extra}
        got: dict[str, Any] = {
            "members": body(app.get(f"/groups/{self.group}/members", headers=ada)),
            "requests": body(app.get(f"/groups/{self.closed}/requests", headers=ada)),
            "profile": body(app.get(f"/users/{self.ada_id}", headers=bob)),
        }
        clock.t = RUNS_NOW
        got["runs"] = body(app.get("/group-runs", params=TRENTO, headers=bob))
        got["run"] = body(app.get(f"/group-runs/{self.run}", headers=bob))
        got["going"] = body(app.get(f"/group-runs/{self.run}/going", headers=ada))
        got["runs of the profile"] = body(
            app.get(f"/users/{self.ada_id}/group-runs", headers=bob)
        )
        clock.t = LIVES_NOW
        got["lives"] = body(app.get("/lives", headers=bob))
        got["live"] = body(app.get(f"/planned-lives/{self.live}", headers=bob))
        got["lives of the profile"] = body(
            app.get(f"/users/{self.ada_id}/lives", headers=bob)
        )
        clock.t = YOGA_NOW
        got["classes"] = body(app.get("/yoga-classes", headers=bob))
        got["class"] = body(app.get(f"/yoga-classes/{self.lesson}", headers=bob))
        got["my classes"] = body(app.get("/me/yoga-classes", headers=bob))
        got["bookings"] = body(
            app.get(f"/yoga-classes/{self.lesson}/bookings", headers=ada)
        )
        return got


def people(answer: Any) -> list[dict[str, Any]]:
    """Every person of an answer with a picture: Ada's and Bob's."""
    found: list[dict[str, Any]] = []
    if isinstance(answer, list):
        for one in answer:
            found += people(one)
    elif isinstance(answer, dict):
        for one in answer.values():
            found += people(one)
        if {"public_id", "username", "photo"} <= answer.keys():
            if answer["username"] in PICTURED:
                found.append(answer)
    return found


def picture_of(db: Database, public: str) -> tuple[bytes, datetime]:
    with db.connect() as conn:
        row = conn.execute(
            "SELECT p.jpeg, p.updated_at FROM users u"
            " JOIN profile_photos p ON p.user_id = u.id WHERE u.public_id = %s",
            (public,),
        ).fetchone()
    assert row is not None
    return bytes(row["jpeg"]), row["updated_at"]


def expected(db: Database, person: dict[str, Any], big: bool, urls: bool) -> Any:
    """The person as the answers made it before TASK-556, `photo` null for
    an app that says «photo_urls», the address after it."""
    public = person["public_id"]
    jpeg, at = picture_of(db, public)
    if urls:
        photo = None
    elif big:
        photo = base64.b64encode(jpeg).decode("ascii")
    else:
        photo = SMALL_PHOTOS.of(jpeg)
    address = (big_avatar_url if big else avatar_url)(UUID(public), at)
    return photo, address


def check(db: Database, got: dict[str, Any], urls: bool) -> None:
    for name, answer in got.items():
        found = people(answer)
        assert found, name
        for person in found:
            photo, address = expected(db, person, name == "profile", urls)
            assert person["photo"] == photo, (name, person["username"])
            assert person["photo_url"] == address, (name, person["username"])
            keys = list(person)
            assert keys[keys.index("photo") + 1] == "photo_url", name


def test_an_app_of_before_gets_the_answer_of_before_and_the_addresses(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    world = World(client, database, wall)
    check(database, world.answers({}), urls=False)


def test_an_app_that_says_photo_urls_gets_the_addresses_only(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    world = World(client, database, wall)
    check(database, world.answers(URLS), urls=True)


def test_the_addresses_answer_the_pictures_of_before(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    world = World(client, database, wall)
    before, now = world.answers({}), world.answers(URLS)
    # The profile's address answers its picture as kept; a list's the small.
    for name in ("profile", "members"):
        (old, *_), (new, *_) = people(before[name]), people(now[name])
        picture = client.get(new["photo_url"], headers=world.bob)
        assert picture.status_code == 200, picture.text
        assert picture.content == base64.b64decode(old["photo"]), name
    # Any other side is the small picture, as without one.
    jpeg, at = picture_of(database, world.ada_id)
    odd = f"{avatar_url(UUID(world.ada_id), at)}&side=64"
    small = client.get(odd, headers=world.bob)
    assert small.content == base64.b64decode(SMALL_PHOTOS.of(jpeg))


def test_without_a_picture_there_is_no_address(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    group = made(client, ada)
    joins(client, bob, group)
    for extra in ({}, URLS):
        path = f"/users/{public_id(client, ada)}"
        profile = body(client.get(path, headers={**bob, **extra}))
        listed = client.get(f"/groups/{group}/members", headers={**ada, **extra})
        for person in [profile, *body(listed)["members"]]:
            assert person["photo"] is None and person["photo_url"] is None, extra


def test_a_new_picture_has_a_new_address(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    world = World(client, database, wall)
    path = f"/users/{world.ada_id}"
    first = body(client.get(path, headers={**world.bob, **URLS}))["photo_url"]
    wall.t += timedelta(seconds=60)
    with_picture(client, world.ada, shade=40)
    now = body(client.get(path, headers={**world.bob, **URLS}))["photo_url"]
    assert now != first and now.endswith("&side=256")


def test_no_jpeg_is_read_for_an_app_that_says_photo_urls(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    world = World(client, database, wall)
    statements: list[str] = []
    run = psycopg.Connection.execute

    def counted(self: Any, query: Any, *args: Any, **kwargs: Any) -> Any:
        statements.append(str(query))
        return run(self, query, *args, **kwargs)

    with monkeypatch.context() as patch:
        patch.setattr(psycopg.Connection, "execute", counted)
        world.answers(URLS)
        assert len([s for s in statements if "photo_at" in s]) >= 10
        assert not [s for s in statements if A_JPEG.search(s)]
        statements.clear()
        world.answers({})
        assert [s for s in statements if A_JPEG.search(s)]
