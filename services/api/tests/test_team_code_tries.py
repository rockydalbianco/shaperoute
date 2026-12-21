"""Wrong invite codes counted per account (TASK-567 part C3): after
MAX_WRONG_CODES in an hour an account waits, even with a right code; other
accounts do not."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_push import FAST_HASHER, signed_up

from shaperoute_api.accounts import Accounts
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.game_teams import (
    MAX_WRONG_CODES,
    WRONG_CODES_WINDOW_S,
    WrongCodes,
)

NOW = datetime(2026, 12, 5, 12, 0, tzinfo=UTC)


class Clock:
    def __init__(self) -> None:
        self.t = 0.0

    def __call__(self) -> float:
        return self.t


def test_an_account_waits_after_too_many_wrong_codes() -> None:
    clock = Clock()
    wrong = WrongCodes(clock=clock)
    for n in range(MAX_WRONG_CODES):
        clock.t = n
        assert wrong.wait_s(7) == 0
        wrong.wrong(7)
    assert wrong.wait_s(7) == WRONG_CODES_WINDOW_S - clock.t
    assert wrong.wait_s(8) == 0
    # The first wrong code leaves the window: one more try.
    clock.t = WRONG_CODES_WINDOW_S
    assert wrong.wait_s(7) == 0
    wrong.wrong(7)
    assert wrong.wait_s(7) > 0
    clock.t = 2 * WRONG_CODES_WINDOW_S
    assert wrong.wait_s(7) == 0


@pytest.fixture
def client(migrated_database_url: str) -> TestClient:
    database = Database(migrated_database_url)
    database.migrate()
    accounts = Accounts(database, now=lambda: NOW, hasher=FAST_HASHER)
    return TestClient(create_app(FileSource(Path("unused.graphml")), accounts=accounts))


def _join(client: TestClient, me: dict[str, str], code: str) -> tuple[int, str]:
    answer = client.post("/game/teams/join", json={"code": code}, headers=me)
    error = answer.json().get("error") if answer.status_code >= 400 else None
    return answer.status_code, (error or {}).get("code", "")


def test_join_refuses_an_account_that_guessed_too_much(client: TestClient) -> None:
    owner = signed_up(client, "owner")
    guesser = signed_up(client, "guesser")
    friend = signed_up(client, "friend")
    answer = client.post("/game/teams", json={"name": "Sunday runners"}, headers=owner)
    code = answer.json()["code"]
    wrong = "BBBBBB" if code == "AAAAAA" else "AAAAAA"
    # Not a code at all guesses nothing: not counted.
    assert _join(client, guesser, "?")[0] == 404
    for _ in range(MAX_WRONG_CODES):
        assert _join(client, guesser, wrong) == (404, "http_error")
    refused = client.post("/game/teams/join", json={"code": code}, headers=guesser)
    assert (refused.status_code, refused.json()["error"]["code"]) == (
        429,
        "too_many_requests",
    )
    assert int(refused.headers["Retry-After"]) > 0
    # Another account is not held up.
    assert _join(client, friend, code)[0] == 200
