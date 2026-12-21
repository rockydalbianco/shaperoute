"""«Public gallery» in a real PostgreSQL (TASK-596 part A, ADR-0462): the
switch, off from the start and turned on only with «I'm 18 or older»; a
drawing taken out by its owner; which drawings the gallery shows
(GALLERY_SQL): «Everyone», with a drawn route, not hidden, a shape of the
catalogue or a word, a photo or a hand drawing let in; how a drawing stands
told to its owner and to nobody else; the bodies of the drawings unchanged;
nothing left after DELETE /me."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    OTHER_EMAIL,
    WallClock,
    api,
    database,  # noqa: F401  (the fixtures of the drawings' tests)
    drawn,
    run,
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_messages import _load

from shaperoute_api.db import Database
from shaperoute_api.drawings import WITH_RUN_SQL, DrawingBody
from shaperoute_api.gallery import (
    ADULT_NEEDED,
    CATALOG_SQL,
    GALLERY_SQL,
    DrawingGalleryBody,
    GalleryBody,
)

Headers = dict[str, str]


@pytest.fixture
def client(database: Database, wall: WallClock) -> TestClient:  # noqa: F811
    made = api(database, wall)
    _databases[id(made)] = database
    return made


# The database behind each test's client, for posted().
_databases: dict[int, Database] = {}


def bob_of(client: TestClient) -> Headers:
    return signed_up(client, email=OTHER_EMAIL, username="bob_runs")


_runs = iter(range(1, 1000))


def posted(client: TestClient, who: Headers, **changes: Any) -> str:
    """A new run of `who` saved and published for everyone: its drawing's
    id. `visibility` and the run's own fields (shape, word, points) by
    name; each run a day before the one before (a run after the test's
    clock is refused), under its own key."""
    visibility = changes.pop("visibility", "everyone")
    n = next(_runs)
    key = f"gallery{n:08d}"
    saved(client, who, key=key, days_later=-n, **changes)
    drawing_id = str(drawn(client, who, key=key, visibility=visibility)["id"])
    uploaded_at_its_end(_databases[id(client)], drawing_id)
    return drawing_id


def uploaded_at_its_end(db: Database, drawing_id: str) -> None:
    """The server saved the run when it ended, as a phone does (the API
    writes the test's wall clock)."""
    with db.connect() as conn:
        conn.execute(
            "UPDATE runs r SET created_at = r.started_at + make_interval(secs =>"
            " greatest(r.duration_s, coalesce(ST_M(ST_EndPoint(r.track)), 0)))"
            " FROM drawings d WHERE d.id = %s AND r.id = d.run_id",
            (drawing_id,),
        )


def turn(client: TestClient, who: Headers, on: bool, adult: bool = True) -> Any:
    answer = client.put(
        "/me/gallery", json={"gallery": on, "adult": adult}, headers=who
    )
    assert answer.status_code == 200, answer.text
    return answer.json()


def keep(client: TestClient, who: Headers, drawing_id: str, in_gallery: bool) -> Any:
    return client.put(
        f"/drawings/{drawing_id}/gallery", json={"in_gallery": in_gallery}, headers=who
    )


def state(client: TestClient, owner: Headers, drawing_id: str) -> Any:
    answer = client.get(f"/drawings/{drawing_id}/gallery", headers=owner)
    assert answer.status_code == 200, answer.text
    return answer.json()["gallery"]


def shown(db: Database, now: datetime | None = None) -> list[str]:
    """The ids the gallery would show at `now` (the tests' wall clock)."""
    with db.connect() as conn:
        rows = conn.execute(
            f"SELECT d.id FROM {WITH_RUN_SQL} WHERE {GALLERY_SQL} ORDER BY d.id",
            {"now": now or WallClock()()},
        ).fetchall()
    return [str(row["id"]) for row in rows]


def reviewed(db: Database, drawing_id: str, review: str | None) -> None:
    with db.connect() as conn:
        conn.execute(
            "UPDATE drawings SET gallery_review = %s WHERE id = %s",
            (review, drawing_id),
        )


# --- The contract ---


def test_the_examples_are_the_bodies() -> None:
    assert GalleryBody.model_validate(_load("gallery-switch.json")).gallery is True
    kept = DrawingGalleryBody.model_validate(_load("drawing-gallery.json"))
    assert kept.gallery == "out"
    # The drawings themselves are told nothing new: no app of before, no
    # list and no other member learns how a drawing stands.
    assert "gallery" not in DrawingBody.model_fields


# --- The switch ---


def test_off_from_the_start_and_on_only_at_18_or_older(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    assert client.get("/me/gallery", headers=me).json() == {"gallery": False}
    refused = client.put("/me/gallery", json={"gallery": True}, headers=me)
    assert refused.status_code == 422
    assert refused.json()["error"]["message"] == ADULT_NEEDED
    refused = client.put(
        "/me/gallery", json={"gallery": True, "adult": False}, headers=me
    )
    assert refused.status_code == 422
    assert client.get("/me/gallery", headers=me).json() == {"gallery": False}
    assert turn(client, me, True) == {"gallery": True}
    with database.connect() as conn:
        first = conn.execute("SELECT gallery_since FROM users").fetchone()
    assert first is not None and first["gallery_since"] is not None
    # Turned on again, it keeps when it was first turned on.
    assert turn(client, me, True) == {"gallery": True}
    with database.connect() as conn:
        again = conn.execute("SELECT gallery_since FROM users").fetchone()
    assert again == first
    # Off forgets it; off needs no confirmation.
    assert turn(client, me, False, adult=False) == {"gallery": False}
    with database.connect() as conn:
        off = conn.execute("SELECT gallery_since FROM users").fetchone()
    assert off is not None and off["gallery_since"] is None


def test_the_switch_is_its_owner_s_and_takes_two_things(client: TestClient) -> None:
    me = signed_up(client)
    assert client.get("/me/gallery").status_code == 401
    assert client.put("/me/gallery", json={"gallery": False}).status_code == 401
    for wrong in ({}, {"gallery": "maybe"}, {"gallery": True, "adult": True, "x": 1}):
        refused = client.put("/me/gallery", json=wrong, headers=me)
        assert refused.status_code == 422, wrong
    assert client.get("/me/gallery", headers=me).json() == {"gallery": False}


# --- Which drawings ---


def test_a_shape_of_the_catalogue_enters_with_the_switch(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    drawing_id = posted(client, me)
    assert shown(database) == []
    turn(client, me, True)
    assert shown(database) == [drawing_id]
    turn(client, me, False, adult=False)
    assert shown(database) == []


def test_only_everyone_not_hidden_and_with_a_drawn_route(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    for visibility in ("followers", "only_me"):
        posted(client, me, visibility=visibility)
        assert shown(database) == [], visibility
    drawing_id = posted(client, me)
    assert shown(database) == [drawing_id]
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = now()")
    assert shown(database) == []
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = NULL")
        conn.execute("UPDATE users SET hidden_at = now()")
    assert shown(database) == []
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = NULL")
    # A run that followed no drawn route is no GPS art.
    free = posted(client, me, points=None, similarity=None, shape=None)
    assert shown(database) == [drawing_id]
    assert state(client, me, free) is None


def test_a_word_or_a_picture_waits_to_be_looked_at(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    word = posted(client, me, shape=None, word="HI")
    assert shown(database) == []
    assert state(client, me, word) == "waiting"
    reviewed(database, word, "waiting")
    assert state(client, me, word) == "waiting"
    reviewed(database, word, "kept_out")
    assert shown(database) == [] and state(client, me, word) == "kept_out"
    reviewed(database, word, "shown")
    assert shown(database) == [word] and state(client, me, word) == "in"
    # A photo or a hand drawing: a route with neither a shape nor a word.
    with database.connect() as conn:
        conn.execute("DELETE FROM drawings")
        conn.execute("DELETE FROM runs")
    picture = posted(client, me, shape=None)
    assert shown(database) == [] and state(client, me, picture) == "waiting"


@pytest.mark.parametrize(
    "shape",
    [
        # Free text sent by hand as `shape`: never a section of its own.
        "Call 0461 123456 Mario",
        # Empty, with a word: passes IS NOT NULL, still a word.
        "",
        # Named like a section, or not ASCII.
        "words",
        "cœur",
    ],
)
def test_only_a_shape_of_the_catalogue_enters_unlooked_at(
    client: TestClient, database: Database, shape: str  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    drawing_id = posted(client, me, word="HI")
    with database.connect() as conn:
        conn.execute("UPDATE runs SET shape = %s", (shape,))
    assert shown(database) == []
    assert state(client, me, drawing_id) == "waiting"
    reviewed(database, drawing_id, "shown")
    assert shown(database) == [drawing_id]
    assert CATALOG_SQL.startswith("r.shape IN ('")
    assert "'star'" in CATALOG_SQL and "words" not in CATALOG_SQL


def test_the_review_is_checked(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    drawing_id = posted(client, me)
    with pytest.raises(Exception, match="drawings_gallery_review_check"):
        reviewed(database, drawing_id, "maybe")


def ended(db: Database, drawing_id: str, ago: timedelta, **run: Any) -> None:
    """The drawing's run made to end `ago` before the wall clock: its first
    point moved, the whole time (pauses included) kept. `run` sets other
    columns of the run first (duration_s)."""
    with db.connect() as conn:
        for column, value in run.items():
            conn.execute(
                f"UPDATE runs r SET {column} = %s FROM drawings d"
                " WHERE d.id = %s AND r.id = d.run_id",
                (value, drawing_id),
            )
        conn.execute(
            "UPDATE runs r SET started_at = %(end)s - make_interval(secs =>"
            " greatest(r.duration_s, coalesce(ST_M(ST_EndPoint(r.track)), 0))),"
            " created_at = %(end)s"
            " FROM drawings d WHERE d.id = %(id)s AND r.id = d.run_id",
            {"end": WallClock()() - ago, "id": drawing_id},
        )


def test_a_drawing_enters_24_hours_after_its_activity(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    drawing_id = posted(client, me)
    ended(database, drawing_id, timedelta(hours=23, minutes=59))
    # Let in, not yet shown: its owner is told it will be.
    assert shown(database) == [] and state(client, me, drawing_id) == "soon"
    ended(database, drawing_id, timedelta(hours=24))
    assert shown(database) == [drawing_id] and state(client, me, drawing_id) == "in"
    # A word let in waits the same.
    word = posted(client, me, shape=None, word="HI")
    reviewed(database, word, "shown")
    ended(database, word, timedelta(hours=1))
    assert word not in shown(database) and state(client, me, word) == "soon"
    # The rule follows the clock it is given.
    later = WallClock()() + timedelta(hours=23)
    assert sorted(shown(database, later)) == sorted([drawing_id, word])


def test_an_activity_without_a_time_or_still_to_end_never_enters(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    no_time = posted(client, me)
    ended(database, no_time, timedelta(days=3), duration_s=0)
    future = posted(client, me)
    ended(database, future, -timedelta(hours=1))
    assert shown(database) == []
    assert state(client, me, future) == "soon"
    # Never «soon» for ever: one without a time is just not in the gallery.
    assert state(client, me, no_time) is None


def test_a_shape_kept_out_after_a_report_leaves_the_gallery(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    drawing_id = posted(client, me)
    assert shown(database) == [drawing_id]
    reviewed(database, drawing_id, "kept_out")
    assert shown(database) == [] and state(client, me, drawing_id) == "kept_out"
    # Its owner cannot let it back: «Show in gallery» is only the owner's out.
    assert keep(client, me, drawing_id, True).json() == {"gallery": "kept_out"}
    assert shown(database) == []


# --- The owner's drawing ---


def test_the_owner_takes_a_drawing_out_and_back(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    drawing_id = posted(client, me)
    turn(client, me, True)
    assert state(client, me, drawing_id) == "in"
    out = keep(client, me, drawing_id, False)
    assert out.status_code == 200, out.text
    assert out.json() == {"gallery": "out"}
    assert shown(database) == []
    assert state(client, me, drawing_id) == "out"
    # The switch off and on again does not bring it back.
    turn(client, me, False, adult=False)
    assert state(client, me, drawing_id) is None
    turn(client, me, True)
    assert state(client, me, drawing_id) == "out"
    assert keep(client, me, drawing_id, True).json() == {"gallery": "in"}
    assert shown(database) == [drawing_id]


def test_only_the_owner_keeps_or_is_told(client: TestClient) -> None:
    me, bob = signed_up(client), bob_of(client)
    drawing_id = posted(client, me)
    turn(client, me, True)
    for answer in (
        client.get(f"/drawings/{drawing_id}/gallery", headers=bob),
        keep(client, bob, drawing_id, False),
        keep(client, me, "not-an-id", False),
        keep(client, me, "00000000-0000-0000-0000-000000000000", False),
        client.get("/drawings/not-an-id/gallery", headers=me),
    ):
        assert answer.status_code == 404
        assert answer.json()["error"]["message"] == "No drawing with this id."
    assert state(client, me, drawing_id) == "in"
    refused = client.put(
        f"/drawings/{drawing_id}/gallery", json={"in_gallery": "maybe"}, headers=me
    )
    assert refused.status_code == 422
    assert (
        client.put(
            f"/drawings/{drawing_id}/gallery", json={"in_gallery": False}
        ).status_code
        == 401
    )
    assert client.get(f"/drawings/{drawing_id}/gallery").status_code == 401
    # Bob sees the drawing as before, with nothing about the gallery.
    seen = client.get(f"/drawings/{drawing_id}", headers=bob).json()
    assert "gallery" not in seen


def test_nothing_is_left_after_deleting_the_account(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    posted(client, me)
    turn(client, me, True)
    assert len(shown(database)) == 1
    assert client.delete("/me", headers=me).status_code == 204
    assert shown(database) == []
    with database.connect() as conn:
        assert conn.execute("SELECT count(*) AS n FROM drawings").fetchone() == {"n": 0}
        assert conn.execute("SELECT count(*) AS n FROM users").fetchone() == {"n": 0}


def test_the_example_run_draws_a_shape() -> None:
    # The tests above rest on it: a star of the catalogue with its route.
    body = run()
    assert body["shape"] == "star" and body["points"]


def test_a_drawing_sent_late_waits_24_hours_from_its_arrival(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    late = posted(client, me)
    # Ended three days ago by the phone's clock, but the server got it an
    # hour ago: the phone's clock is not ours.
    ended(database, late, timedelta(days=3))
    with database.connect() as conn:
        conn.execute(
            "UPDATE runs r SET created_at = %s FROM drawings d"
            " WHERE d.id = %s AND r.id = d.run_id",
            (WallClock()() - timedelta(hours=1), late),
        )
    assert shown(database) == [] and state(client, me, late) == "soon"
    now = WallClock()()
    assert shown(database, now + timedelta(hours=22, minutes=59)) == []
    assert shown(database, now + timedelta(hours=23)) == [late]
