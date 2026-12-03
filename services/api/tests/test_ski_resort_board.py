"""The season's leaderboard of a resort among whom one follows (TASK-549
part B, ADR-0433): GET /ski-resorts/{id}/board counts only the days whose
published post the asker may open, of the asker and of whom it follows, and
never across a block.

Four members: «me» (1) follows «friend» (2) and «blocked» (4); «stranger»
(3) is not followed. The days are at Test Valley (aaa1) of the sample.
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
from test_ski_day_parts import DESCENT, LIFT
from test_ski_resort_mine import at_resort, resort_client
from test_ski_season import FASTER

from shaperoute_api.db import Database
from shaperoute_api.ski_resort_board import (
    MAX_ROWS,
    SkiResortBoardBody,
    board_rows,
)

SEASON = {"from": "2026-11-01", "to": "2027-04-30"}
ME, FRIEND, STRANGER = 1, 2, 3


def _row(user_id: int, name: str, parts: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "public_id": f"00000000-0000-4000-8000-{user_id:012x}",
        "username": name,
        "stats": {"ski_parts": parts},
    }


def test_one_row_a_person_the_most_metres_first_ties_share_the_rank() -> None:
    rows = [
        _row(ME, "me", [LIFT, DESCENT]),
        _row(FRIEND, "friend", [LIFT, FASTER]),
        _row(FRIEND, "friend", [LIFT, DESCENT]),
        _row(STRANGER, "anna", [DESCENT]),
    ]
    board = board_rows(rows, ME)
    assert [(r.user.username, r.rank, r.days) for r in board] == [
        ("friend", 1, 2),
        ("anna", 2, 1),
        ("me", 2, 1),
    ]
    assert board[0].vertical_m == 698.5
    assert [r.me for r in board] == [False, False, True]


def test_at_most_max_rows() -> None:
    rows = [_row(n, f"p{n:03}", [DESCENT]) for n in range(1, MAX_ROWS + 10)]
    assert len(board_rows(rows, 1)) == MAX_ROWS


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


def _day(
    client: TestClient,
    database: Database,  # noqa: F811
    headers: dict[str, str],
    key: str,
    visibility: str | None,
    parts: list[dict[str, Any]],
) -> None:
    """A day at Test Valley, published for `visibility` (None: not at all)."""
    saved(client, headers, key, five_k(30, day=1, activity="skiing"))
    at_resort(database, key, "aaa1", parts)
    if visibility is not None:
        published(client, headers, key, visibility)


@pytest.fixture
def client(database: Database, tmp_path: Path) -> TestClient:  # noqa: F811
    return resort_client(database, tmp_path)


def test_only_what_one_already_sees_of_oneself_and_of_whom_one_follows(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, friend, stranger = (signed_up(client, n) for n in (1, 2, 3))
    blocked = signed_up(client, 4)
    _follows(database, 1, 2)
    _follows(database, 1, 4)
    _day(client, database, me, "a1b2c3d4e5f60718", "everyone", [LIFT, DESCENT])
    # Not published: does not count, not even for its owner.
    _day(client, database, me, "a1b2c3d4e5f60719", None, [LIFT, FASTER])
    _day(client, database, friend, "b2c3d4e5f6071829", "followers", [LIFT, FASTER])
    # Only its owner sees it: not on the board.
    _day(client, database, friend, "b2c3d4e5f607182a", "only_me", [LIFT, DESCENT])
    # For everyone, but not followed.
    _day(client, database, stranger, "c3d4e5f60718293a", "everyone", [LIFT, FASTER])
    # Followed, then blocked by «me».
    _day(client, database, blocked, "d4e5f60718293a4b", "everyone", [LIFT, FASTER])
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO blocks (blocker_id, blocked_id, created_at)"
            " VALUES (%s, %s, %s)",
            (_id_of(database, 1), _id_of(database, 4), datetime.now(UTC)),
        )
    answer = client.get("/ski-resorts/aaa1/board", params=SEASON, headers=me)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert (body["resort_id"], body["from"]) == ("aaa1", "2026-11-01")
    rows = [(r["user"]["username"], r["days"], r["vertical_m"]) for r in body["rows"]]
    assert rows == [("runner_1", 1, 398.5), ("runner_2", 1, 300.0)]
    assert [r["me"] for r in body["rows"]] == [True, False]
    assert set(body["rows"][0]["user"]) == {"public_id", "username"}
    # The friend, who follows nobody, sees only its own followers-only day.
    theirs = client.get("/ski-resorts/aaa1/board", params=SEASON, headers=friend)
    assert [r["user"]["username"] for r in theirs.json()["rows"]] == ["runner_2"]


def test_the_board_needs_an_account_a_resort_and_the_days(
    client: TestClient,
) -> None:
    me = signed_up(client, 1)
    assert client.get("/ski-resorts/aaa1/board", params=SEASON).status_code == 401
    missing = client.get("/ski-resorts/nope/board", params=SEASON, headers=me)
    assert missing.status_code == 404
    assert client.get("/ski-resorts/aaa1/board", headers=me).status_code == 422
    empty = client.get("/ski-resorts/bbb2/board", params=SEASON, headers=me)
    assert empty.json()["rows"] == []


def test_the_example_is_the_body() -> None:
    example = json.loads((FIXTURES / "ski-resort-board.json").read_text("utf-8"))
    body = SkiResortBoardBody.model_validate(
        {**example, "from_day": example["from"], "to_day": example["to"]}
    )
    assert body.model_dump(mode="json", by_alias=True) == example
