"""«Photos of my activities» in a real PostgreSQL (TASK-525 part A, ADR-0422):
the switch, on from the start, that only its owner reads and turns;
`track_photo` in what the members are told of a drawing, for «Everyone» and
for «Followers» alike, off for a hidden drawing, for one of a hidden owner and
while the switch is off. The photo itself is made on the phone: the server
is told nothing of it."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_drawings import KEY, run
from test_messages import (
    FAST_HASHER,
    Headers,
    WallClock,
    _load,
    follow,
    pid,
    signed_up,
)

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.drawings import TRACK_PHOTO_SQL, DrawingBody
from shaperoute_api.track_photos import TrackPhotosBody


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
    return TestClient(
        create_app(
            FileSource(Path("unused.graphml")),
            accounts=Accounts(database, now=wall, hasher=FAST_HASHER),
            run_places=PlaceNames(None),
        )
    )


def posted(client: TestClient, who: Headers, visibility: str = "everyone") -> str:
    """A run of `who` saved and published for `visibility`: its drawing's id."""
    saved = client.put(f"/me/activities/{KEY}", json=run(), headers=who)
    assert saved.status_code == 201, saved.text
    return published(client, who, visibility)


def published(client: TestClient, who: Headers, visibility: str) -> str:
    answer = client.put(
        f"/me/activities/{KEY}/drawing",
        json={"title": "Sunday star", "visibility": visibility},
        headers=who,
    )
    assert answer.status_code == 200, answer.text
    return str(answer.json()["id"])


def turn(client: TestClient, who: Headers, on: bool) -> Any:
    answer = client.put("/me/track-photos", json={"track_photos": on}, headers=who)
    assert answer.status_code == 200, answer.text
    return answer.json()


def offered(client: TestClient, viewer: Headers, drawing_id: str) -> bool:
    answer = client.get(f"/drawings/{drawing_id}", headers=viewer)
    assert answer.status_code == 200, answer.text
    return bool(answer.json()["track_photo"])


# --- The contract ---


def test_the_examples_are_the_bodies() -> None:
    assert TrackPhotosBody.model_validate({"track_photos": False}).track_photos is False
    # The examples written since say it: a run with a line, a post of
    # photos only without one.
    assert _load("drawing-details-imported.json")["track_photo"] is True
    assert _load("drawing-details-photos.json")["track_photo"] is False
    assert DrawingBody.model_fields["track_photo"].default is False


# --- The switch ---


def test_the_photos_are_on_from_the_start_and_their_owner_turns_them_off(
    client: TestClient,
) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    drawing_id = posted(client, cleo)
    assert client.get("/me/track-photos", headers=cleo).json() == {"track_photos": True}
    assert offered(client, bob, drawing_id)
    assert turn(client, cleo, False) == {"track_photos": False}
    assert client.get("/me/track-photos", headers=cleo).json() == {
        "track_photos": False
    }
    # Off at once for everyone else.
    assert not offered(client, bob, drawing_id)
    # Bob's own switch is his own.
    assert client.get("/me/track-photos", headers=bob).json() == {"track_photos": True}
    assert turn(client, cleo, True) == {"track_photos": True}
    assert offered(client, bob, drawing_id)


def test_the_switch_is_its_owner_s_and_takes_one_thing(client: TestClient) -> None:
    cleo = signed_up(client, "cleo")
    assert client.get("/me/track-photos").status_code == 401
    assert (
        client.put("/me/track-photos", json={"track_photos": False}).status_code == 401
    )
    for wrong in ({}, {"track_photos": "maybe"}, {"track_photos": True, "more": 1}):
        refused = client.put("/me/track-photos", json=wrong, headers=cleo)
        assert refused.status_code == 422, wrong
    assert client.get("/me/track-photos", headers=cleo).json() == {"track_photos": True}


def test_the_links_switch_is_another_one(client: TestClient) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    drawing_id = posted(client, cleo)
    # «Links to my posts» off leaves the photos on, and the other way round.
    assert client.put(
        "/me/post-links", json={"post_links": False}, headers=cleo
    ).is_success
    assert offered(client, bob, drawing_id)
    assert client.put(
        "/me/post-links", json={"post_links": True}, headers=cleo
    ).is_success
    turn(client, cleo, False)
    seen = client.get(f"/drawings/{drawing_id}", headers=bob).json()
    assert seen["linkable"] is True and seen["track_photo"] is False


# --- What the members are told ---


def test_followers_are_told_too_in_the_drawing_and_in_the_lists(
    client: TestClient,
) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    follow(client, bob, cleo)
    drawing_id = posted(client, cleo, "followers")
    # A post for followers has no link, and the photo is offered all the same.
    assert offered(client, bob, drawing_id)
    listed = client.get(f"/users/{pid(client, cleo)}/drawings", headers=bob).json()
    assert [d["track_photo"] for d in listed["drawings"]] == [True]
    feed = client.get("/feed", headers=bob).json()
    assert [p["track_photo"] for p in feed["posts"]] == [True]
    turn(client, cleo, False)
    listed = client.get(f"/users/{pid(client, cleo)}/drawings", headers=bob).json()
    assert [d["track_photo"] for d in listed["drawings"]] == [False]
    feed = client.get("/feed", headers=bob).json()
    assert [p["track_photo"] for p in feed["posts"]] == [False]


def test_a_hidden_drawing_or_owner_is_never_offered(
    client: TestClient, database: Database
) -> None:
    cleo, bob = signed_up(client, "cleo"), signed_up(client, "bob")
    drawing_id = posted(client, cleo)

    def told() -> bool:
        with database.connect() as conn:
            row = conn.execute(
                f"SELECT {TRACK_PHOTO_SQL} AS offered FROM drawings d WHERE d.id = %s",
                (drawing_id,),
            ).fetchone()
        assert row is not None
        return bool(row["offered"])

    assert told()
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET hidden_at = now() WHERE id = %s", (drawing_id,)
        )
    assert not told()
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET hidden_at = NULL WHERE id = %s", (drawing_id,)
        )
        conn.execute("UPDATE users SET hidden_at = now() WHERE username = 'cleo'")
    assert not told()
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = NULL WHERE username = 'cleo'")
    assert told() and offered(client, bob, drawing_id)
