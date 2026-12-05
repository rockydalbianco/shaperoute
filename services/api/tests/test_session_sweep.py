"""Expired sessions are deleted, once a day, on a new session (TASK-573
part B, ADR-0450).

Before, an expired session's row went only when its token came back: a
phone reinstalled or lost left it forever."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient
from test_accounts import (  # noqa: F401 (fixtures)
    PASSWORD,
    WallClock,
    accounts,
    bearer,
    client,
    code,
    database,
    sign_up,
    ticks,
    wall,
)

from shaperoute_api.accounts import (
    SESSION_DAYS,
    SWEEP_EVERY,
    USE_WRITTEN_EVERY,
    Accounts,
    open_session,
)
from shaperoute_api.db import Database

# Just past the last instant a session last used now still opens.
EXPIRED = timedelta(days=SESSION_DAYS) + USE_WRITTEN_EVERY + timedelta(seconds=1)


def sessions(database: Database) -> int:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM sessions").fetchone()
    assert row is not None
    return int(row["n"])


def sign_in(client: TestClient) -> str:  # noqa: F811
    answer = client.post(
        "/session", json={"email": "runner@example.com", "password": PASSWORD}
    )
    assert answer.status_code == 200, answer.text
    return str(answer.json()["token"])


def test_a_new_session_deletes_the_expired_ones_and_keeps_the_others(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    old = sign_up(client).json()["token"]
    wall.t += timedelta(days=2)
    recent = sign_in(client)
    # Two days later, the first is expired and the second one day short.
    wall.t += EXPIRED - timedelta(days=1)
    assert sessions(database) == 2
    new = sign_up(client, email="bea@example.com", username="bea_7").json()["token"]
    assert sessions(database) == 2
    # The swept token is unknown now: the app reads both codes the same.
    assert code(client.get("/me", headers=bearer(old))) == "not_signed_in"
    assert client.get("/me", headers=bearer(recent)).status_code == 200
    assert client.get("/me", headers=bearer(new)).status_code == 200


def test_the_bound_is_the_one_that_signs_in(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    """A session swept is one current_user would refuse, and only that."""
    kept = sign_up(client).json()["token"]
    wall.t += EXPIRED - timedelta(seconds=2)
    sign_up(client, email="bea@example.com", username="bea_7")
    assert client.get("/me", headers=bearer(kept)).status_code == 200


def test_the_sweep_runs_at_most_once_a_day(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    accounts: Accounts,  # noqa: F811
) -> None:
    old = sign_up(client).json()["token"]
    assert accounts.sweep.swept_at == wall.t
    wall.t += EXPIRED
    # Last swept a minute short of a day ago: this session sweeps nothing.
    accounts.sweep.swept_at = wall.t - SWEEP_EVERY + timedelta(minutes=1)
    sign_in(client)
    assert sessions(database) == 2
    # A minute later it is a day: the next one sweeps the expired one.
    wall.t += timedelta(minutes=1)
    sign_in(client)
    assert accounts.sweep.swept_at == wall.t
    assert sessions(database) == 2
    assert code(client.get("/me", headers=bearer(old))) == "not_signed_in"


def test_a_session_without_a_sweep_sweeps_nothing(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    """open_session alone (the sign-ins with Apple and Google, for now)."""
    with database.connect() as conn:
        user = conn.execute(
            "INSERT INTO users"
            " (email, username, password_hash, confirmed_16_at, created_at)"
            " VALUES ('ada@example.com', 'ada_1', 'x', %s, %s) RETURNING id",
            (wall.t, wall.t),
        ).fetchone()
        assert user is not None
        open_session(conn, user["id"], wall.t - EXPIRED)
        open_session(conn, user["id"], wall.t)
    assert sessions(database) == 2
