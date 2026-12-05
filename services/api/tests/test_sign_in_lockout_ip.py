"""Wrong passwords counted per email and client (TASK-567 part C2): whoever
knows an address no longer keeps its owner out from another machine, and
many machines together still stop at a ceiling per email."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient
from route_engine.network import FileSource

from shaperoute_api.accounts import (
    FAILED_WINDOW_S,
    MAX_FAILED_PER_EMAIL,
    MAX_FAILED_SIGN_INS,
    Accounts,
    FailedSignIns,
)
from shaperoute_api.app import create_app
from shaperoute_api.db import Database

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
PASSWORD = "correct horse battery"
FAST_HASHER = PasswordHasher(time_cost=1, memory_cost=1024, parallelism=1)
EMAIL = "runner@example.com"


class Clock:
    def __init__(self) -> None:
        self.t = 0.0

    def __call__(self) -> float:
        return self.t


def _fail(failed: FailedSignIns, times: int, client: str | None) -> None:
    for _ in range(times):
        assert failed.wait_s(EMAIL, client) == 0
        failed.failed(EMAIL, client)


def test_one_client_is_held_up_and_another_is_not() -> None:
    clock = Clock()
    failed = FailedSignIns(clock=clock)
    _fail(failed, MAX_FAILED_SIGN_INS, "10.0.0.1")
    clock.t = 60
    assert failed.wait_s(EMAIL, "10.0.0.1") == FAILED_WINDOW_S - 60
    assert failed.wait_s(EMAIL, "10.0.0.2") == 0
    clock.t = FAILED_WINDOW_S
    assert failed.wait_s(EMAIL, "10.0.0.1") == 0


def test_many_clients_stop_at_the_ceiling_of_the_email() -> None:
    clock = Clock()
    failed = FailedSignIns(clock=clock)
    clients = MAX_FAILED_PER_EMAIL // (MAX_FAILED_SIGN_INS - 1)
    for n in range(clients):
        clock.t = n
        _fail(failed, MAX_FAILED_SIGN_INS - 1, f"10.0.1.{n}")
    remaining = MAX_FAILED_PER_EMAIL - clients * (MAX_FAILED_SIGN_INS - 1)
    _fail(failed, remaining, "10.0.2.1")
    assert failed.wait_s(EMAIL, "10.0.9.9") == FAILED_WINDOW_S - clock.t
    # Another email is not held up.
    assert failed.wait_s("other@example.com", "10.0.9.9") == 0
    clock.t += FAILED_WINDOW_S
    assert failed.wait_s(EMAIL, "10.0.9.9") == 0


def test_the_right_password_starts_its_client_and_the_email_again() -> None:
    failed = FailedSignIns(clock=Clock())
    _fail(failed, MAX_FAILED_SIGN_INS - 1, "10.0.0.1")
    _fail(failed, MAX_FAILED_SIGN_INS, "10.0.0.2")
    failed.succeeded(EMAIL, "10.0.0.1")
    # The other client's count stays; the email's starts again.
    assert failed.wait_s(EMAIL, "10.0.0.2") > 0
    _fail(failed, MAX_FAILED_SIGN_INS, "10.0.0.1")


def test_wrong_passwords_of_a_session_hold_up_every_client() -> None:
    failed = FailedSignIns(clock=Clock())
    _fail(failed, MAX_FAILED_SIGN_INS - 1, "10.0.0.1")
    # Signed in, «Change email» (contact.py): its own count...
    assert failed.wait_s(EMAIL) == 0
    _fail(failed, MAX_FAILED_SIGN_INS, None)
    # ...that holds up signing in from anywhere.
    assert failed.wait_s(EMAIL, "10.0.0.9") > 0


def test_a_reset_of_the_password_starts_every_count_of_the_email() -> None:
    failed = FailedSignIns(clock=Clock())
    _fail(failed, MAX_FAILED_SIGN_INS, "10.0.0.1")
    _fail(failed, MAX_FAILED_SIGN_INS, None)
    failed.succeeded(EMAIL)
    assert failed.wait_s(EMAIL, "10.0.0.1") == 0
    assert failed.wait_s(EMAIL) == 0


@pytest.fixture
def accounts(database_url: str) -> Accounts:
    database = Database(database_url)
    database.migrate()
    return Accounts(database, hasher=FAST_HASHER, failed=FailedSignIns(clock=Clock()))


def _code(answer: Any) -> str:
    return str(answer.json()["error"]["code"])


def test_post_session_counts_the_address_of_the_request(accounts: Accounts) -> None:
    app = create_app(FileSource(Path("unused.graphml")), accounts=accounts)
    guesser = TestClient(app, client=("203.0.113.7", 50000))
    owner = TestClient(app, client=("198.51.100.4", 50000))
    body = json.loads((FIXTURES / "sign-up-request.json").read_text(encoding="utf-8"))
    assert owner.post("/accounts", json=body).status_code == 201
    right = {"email": body["email"], "password": body["password"]}
    wrong = {**right, "password": "wrong one"}
    for _ in range(MAX_FAILED_SIGN_INS):
        assert _code(guesser.post("/session", json=wrong)) == "wrong_credentials"
    refused = guesser.post("/session", json=right)
    assert (refused.status_code, _code(refused)) == (429, "too_many_requests")
    assert owner.post("/session", json=right).status_code == 200
