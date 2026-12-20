"""A day of skiing's rating and après-ski, shared by the skier's choice,
and the evenings' leaderboard (TASK-549 part G, ADR-0433, migration 0103).

PUT /me/activities/{key}/ski-notes shares them on a day of skiing, DELETE
forgets them; GET /me/ski-evenings-board sums them, as a resort's
leaderboard does (test_ski_resort_board.py): only the published days the
asker may open, of the asker and of whom it follows, never across a block.

Four members: «me» (1) follows «friend» (2) and «blocked» (4); «stranger»
(3) is not followed.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_personal_bests import (
    FIXTURES,
    database,  # noqa: F401  (the fixture of the bests' tests)
    five_k,
    published,
    saved,
    signed_up,
)
from test_ski_resort_mine import resort_client

from shaperoute_api.db import Database
from shaperoute_api.ski_day_notes import (
    MAX_ROWS,
    NOTHING_SHARED,
    SkiDayNotesBody,
    SkiEveningsBoardBody,
    evenings_rows,
    install_ski_day_notes,
)

SEASON = {"from": "2026-11-01", "to": "2027-04-30"}
ME, FRIEND, STRANGER = 1, 2, 3


def _row(
    user_id: int, name: str, rating: int | None, apres: bool | None
) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "public_id": f"00000000-0000-4000-8000-{user_id:012x}",
        "username": name,
        "ski_rating": rating,
        "ski_apres": apres,
    }


def test_one_row_a_person_the_most_evenings_first_ties_share_the_rank() -> None:
    rows = [
        _row(ME, "me", 4, True),
        _row(ME, "me", None, False),
        _row(FRIEND, "friend", 5, True),
        _row(FRIEND, "friend", 3, True),
        _row(STRANGER, "anna", 4, True),
        _row(4, "zed", None, False),
    ]
    board = evenings_rows(rows, ME)
    assert [(r.user.username, r.rank, r.evenings) for r in board] == [
        ("friend", 1, 2),
        ("anna", 2, 1),
        ("me", 2, 1),
        ("zed", 4, 0),
    ]
    assert [(r.average_rating, r.rated_days) for r in board] == [
        (4.0, 2),
        (4.0, 1),
        (4.0, 1),
        (None, 0),
    ]
    assert [r.me for r in board] == [False, False, True, False]


def test_the_same_evenings_the_higher_average_first() -> None:
    board = evenings_rows(
        [_row(ME, "me", 3, True), _row(FRIEND, "friend", 5, True)], ME
    )
    assert [(r.user.username, r.rank) for r in board] == [("friend", 1), ("me", 2)]


def test_at_most_max_rows() -> None:
    rows = [_row(n, f"p{n:03}", 3, True) for n in range(1, MAX_ROWS + 10)]
    assert len(evenings_rows(rows, 1)) == MAX_ROWS


def test_the_notes_never_both_null_never_the_drinks() -> None:
    assert SkiDayNotesBody(rating=5).apres is None
    with pytest.raises(ValueError, match=NOTHING_SHARED.split(":")[0]):
        SkiDayNotesBody()
    with pytest.raises(ValueError):
        SkiDayNotesBody(rating=6)
    with pytest.raises(ValueError):
        SkiDayNotesBody.model_validate({"rating": 4, "drinks": 2})


def _id_of(database: Database, n: int) -> int:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT id FROM users WHERE username = %s", (f"runner_{n}",)
        ).fetchone()
    assert row is not None
    return int(row["id"])


def _follows(database: Database, follower: int, followed: int) -> None:  # noqa: F811
    now = datetime.now(UTC)
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO follows (follower_id, followed_id, status, asked_at,"
            " accepted_at) VALUES (%s, %s, 'accepted', %s, %s)",
            (_id_of(database, follower), _id_of(database, followed), now, now),
        )


def _stored(database: Database, key: str) -> tuple[Any, Any]:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT ski_rating, ski_apres FROM runs WHERE key = %s", (key,)
        ).fetchone()
    assert row is not None
    return row["ski_rating"], row["ski_apres"]


def _day(
    client: TestClient,
    headers: dict[str, str],
    key: str,
    visibility: str | None,
    notes: dict[str, Any] | None,
) -> None:
    """A day of skiing, published for `visibility` (None: not at all), with
    its notes shared (None: not shared)."""
    saved(client, headers, key, five_k(30, day=1, activity="skiing"))
    if visibility is not None:
        published(client, headers, key, visibility)
    if notes is not None:
        answer = client.put(
            f"/me/activities/{key}/ski-notes", json=notes, headers=headers
        )
        assert answer.status_code == 200, answer.text


@pytest.fixture
def client(database: Database, tmp_path: Path) -> TestClient:  # noqa: F811
    client = resort_client(database, tmp_path)
    install_ski_day_notes(client.app)  # type: ignore[arg-type]
    return client


def test_shared_written_whole_then_forgotten(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    key = "a1b2c3d4e5f60718"
    _day(client, me, key, None, {"rating": 4, "apres": True})
    assert _stored(database, key) == (4, True)
    again = client.put(
        f"/me/activities/{key}/ski-notes", json={"rating": 2}, headers=me
    )
    assert again.json() == {"rating": 2, "apres": None}
    assert _stored(database, key) == (2, None)
    gone = client.delete(f"/me/activities/{key}/ski-notes", headers=me)
    assert gone.status_code == 204
    assert _stored(database, key) == (None, None)
    # Forgetting twice is no error.
    again_gone = client.delete(f"/me/activities/{key}/ski-notes", headers=me)
    assert again_gone.status_code == 204


def test_only_ones_own_day_of_skiing(
    client: TestClient,
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    saved(client, me, "a1b2c3d4e5f60718", five_k(30, day=1, activity="skiing"))
    saved(client, me, "a1b2c3d4e5f60719", five_k(30, day=2))
    notes = {"rating": 5, "apres": False}
    path = "/me/activities/{}/ski-notes"
    assert client.put(path.format("a1b2c3d4e5f60718"), json=notes).status_code == 401
    theirs = client.put(path.format("a1b2c3d4e5f60718"), json=notes, headers=other)
    assert theirs.status_code == 404
    running = client.put(path.format("a1b2c3d4e5f60719"), json=notes, headers=me)
    assert running.status_code == 422
    empty = client.put(path.format("a1b2c3d4e5f60718"), json={}, headers=me)
    assert empty.status_code == 422
    drinks = client.put(
        path.format("a1b2c3d4e5f60718"), json={"drinks": 3, "apres": True}, headers=me
    )
    assert drinks.status_code == 422
    assert client.delete(path.format("a1b2c3d4e5f60719"), headers=me).status_code == 422
    assert (
        client.delete(path.format("a1b2c3d4e5f60718"), headers=other).status_code == 404
    )


def test_the_board_only_what_one_already_sees(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, friend, stranger = (signed_up(client, n) for n in (1, 2, 3))
    blocked = signed_up(client, 4)
    _follows(database, 1, 2)
    _follows(database, 1, 4)
    _day(client, me, "a1b2c3d4e5f60718", "everyone", {"rating": 4, "apres": True})
    # Not published: does not count, not even for its owner.
    _day(client, me, "a1b2c3d4e5f60719", None, {"rating": 1, "apres": True})
    # Published, not shared: does not count.
    _day(client, me, "a1b2c3d4e5f6071a", "everyone", None)
    _day(client, friend, "b2c3d4e5f6071829", "followers", {"rating": 5, "apres": True})
    _day(client, friend, "b2c3d4e5f607182b", "followers", {"apres": True})
    # Only its owner sees it: not on the board.
    _day(client, friend, "b2c3d4e5f607182a", "only_me", {"rating": 1, "apres": True})
    # For everyone, but not followed.
    _day(client, stranger, "c3d4e5f60718293a", "everyone", {"rating": 5, "apres": True})
    # Followed, then blocked by «me».
    _day(client, blocked, "d4e5f60718293a4b", "everyone", {"rating": 5, "apres": True})
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO blocks (blocker_id, blocked_id, created_at)"
            " VALUES (%s, %s, %s)",
            (_id_of(database, 1), _id_of(database, 4), datetime.now(UTC)),
        )
    answer = client.get("/me/ski-evenings-board", params=SEASON, headers=me)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert (body["from"], body["to"]) == ("2026-11-01", "2027-04-30")
    rows = [
        (r["user"]["username"], r["evenings"], r["average_rating"], r["rated_days"])
        for r in body["rows"]
    ]
    assert rows == [("runner_2", 2, 5.0, 1), ("runner_1", 1, 4.0, 1)]
    assert [r["me"] for r in body["rows"]] == [False, True]
    assert set(body["rows"][0]["user"]) == {"public_id", "username"}
    # The friend, who follows nobody, sees only its own days.
    theirs = client.get("/me/ski-evenings-board", params=SEASON, headers=friend)
    assert [r["user"]["username"] for r in theirs.json()["rows"]] == ["runner_2"]


def test_the_board_needs_an_account_and_the_days(client: TestClient) -> None:
    me = signed_up(client, 1)
    assert client.get("/me/ski-evenings-board", params=SEASON).status_code == 401
    assert client.get("/me/ski-evenings-board", headers=me).status_code == 422
    backwards = {"from": "2027-04-30", "to": "2026-11-01"}
    answer = client.get("/me/ski-evenings-board", params=backwards, headers=me)
    assert answer.status_code == 422
    empty = client.get("/me/ski-evenings-board", params=SEASON, headers=me)
    assert empty.json()["rows"] == []


def test_the_examples_are_the_bodies() -> None:
    notes = json.loads((FIXTURES / "ski-day-notes.json").read_text("utf-8"))
    assert SkiDayNotesBody.model_validate(notes).model_dump(mode="json") == notes
    board = json.loads((FIXTURES / "ski-evenings-board.json").read_text("utf-8"))
    body = SkiEveningsBoardBody.model_validate(
        {**board, "from_day": board["from"], "to_day": board["to"]}
    )
    assert body.model_dump(mode="json", by_alias=True) == board
