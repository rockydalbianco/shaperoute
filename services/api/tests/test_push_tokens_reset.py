"""A new password, and Apple or Google proving an unconfirmed address, end
the sessions of before (TASK-567 part B2): the push tokens of the phones of
those sessions end with them, in the same transaction, so nobody who held
the account before is notified for it."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_accounts import PASSWORD, bearer, sign_up
from test_sign_in_providers import (
    EMAIL,
    NEW,
    accounts,
    body,
    client,
    database,
    network,
    providers,
    ticks,
    wall,
)

from shaperoute_api.account_email import AccountEmails, AccountLinks
from shaperoute_api.accounts import Accounts
from shaperoute_api.away_email import SENDER
from shaperoute_api.db import Database
from shaperoute_api.resend_email import Resend
from shaperoute_api.strava_client import Call, Reply

# The fixtures of test_sign_in_providers, used here by name.
__all__ = ["accounts", "client", "database", "network", "providers", "ticks", "wall"]

NEW_PASSWORD = "a brand new password"
WHEN = datetime(2026, 12, 5, 12, 0, tzinfo=UTC)


def phone(client: TestClient, database: Database, token: str, name: str) -> None:
    """The push token of the phone signed in with `token`."""
    me = client.get("/me", headers=bearer(token)).json()
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO push_tokens (token, user_id, platform, updated_at)"
            " SELECT %s, id, 'ios', %s FROM users WHERE public_id = %s",
            (f"ExponentPushToken[{name}]", WHEN, me["public_id"]),
        )


def push_tokens(database: Database) -> list[str]:
    with database.connect() as conn:
        rows = conn.execute("SELECT token FROM push_tokens ORDER BY token").fetchall()
    return [str(row["token"]) for row in rows]


def sessions(database: Database) -> int:
    with database.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM sessions").fetchone()
    assert row is not None
    return int(row["n"])


def two_phones(client: TestClient, database: Database) -> dict[str, Any]:
    """An account signed in on two phones, each with its push token."""
    old = sign_up(client).json()
    other = client.post("/session", json={"email": EMAIL, "password": PASSWORD})
    phone(client, database, old["token"], "one")
    phone(client, database, other.json()["token"], "two")
    assert push_tokens(database) == ["ExponentPushToken[one]", "ExponentPushToken[two]"]
    return dict(old)


def account_row(database: Database) -> dict[str, Any]:
    """The account as the link of a new password reads it."""
    with database.connect() as conn:
        row = conn.execute(
            "SELECT id, email, password_hash FROM users WHERE email = %s", (EMAIL,)
        ).fetchone()
    assert row is not None
    return dict(row)


def emails(accounts: Accounts) -> AccountEmails:
    def sent(call: Call) -> Reply:
        return Reply(200, {}, b'{"id": "e"}')

    return AccountEmails(
        accounts,
        Resend("re_key", SENDER, send=sent),
        AccountLinks(b"s" * 32, "https://api.example.app"),
        later=lambda job: job(),
    )


def no_deleting_push_tokens(database: Database) -> None:
    """A DELETE of push_tokens fails: what was done with it must go back."""
    with database.connect() as conn:
        conn.execute(
            "CREATE FUNCTION no_delete() RETURNS trigger LANGUAGE plpgsql AS"
            " $$ BEGIN RAISE EXCEPTION 'no delete in this test'; END $$"
        )
        conn.execute(
            "CREATE TRIGGER no_delete BEFORE DELETE ON push_tokens"
            " FOR EACH ROW EXECUTE FUNCTION no_delete()"
        )


# --- A new password ---


def test_a_new_password_takes_every_push_token_away(
    client: TestClient, database: Database, accounts: Accounts
) -> None:
    two_phones(client, database)
    assert emails(accounts).reset(account_row(database), NEW_PASSWORD)
    assert push_tokens(database) == []
    assert sessions(database) == 0


def test_a_new_password_that_does_not_go_leaves_them(
    client: TestClient, database: Database, accounts: Accounts
) -> None:
    two_phones(client, database)
    read = account_row(database)
    # The password changed since the link was read: the reset does not go.
    with database.connect() as conn:
        conn.execute(
            "UPDATE users SET password_hash = 'changed' WHERE id = %s", (read["id"],)
        )
    assert not emails(accounts).reset(read, NEW_PASSWORD)
    assert len(push_tokens(database)) == 2
    assert sessions(database) == 2


def test_the_tokens_go_in_the_transaction_of_the_sessions_on_a_reset(
    client: TestClient, database: Database, accounts: Accounts
) -> None:
    two_phones(client, database)
    read = account_row(database)
    no_deleting_push_tokens(database)
    with pytest.raises(psycopg.Error, match="no delete in this test"):
        emails(accounts).reset(read, NEW_PASSWORD)
    # The sessions, and the password, as before: one transaction went back.
    assert sessions(database) == 2
    assert account_row(database)["password_hash"] == read["password_hash"]
    assert len(push_tokens(database)) == 2


# --- Apple or Google ---


def test_linking_an_unconfirmed_address_takes_every_push_token_away(
    client: TestClient, database: Database
) -> None:
    two_phones(client, database)
    answer = client.post("/session/google", json=body("google", **NEW))
    assert answer.status_code == 200
    assert push_tokens(database) == []
    assert sessions(database) == 1


@pytest.mark.parametrize("provider", ["apple", "google"])
def test_linking_a_confirmed_address_leaves_them(
    client: TestClient, database: Database, provider: str
) -> None:
    two_phones(client, database)
    with database.connect() as conn:
        conn.execute("UPDATE users SET email_confirmed = true")
    answer = client.post(f"/session/{provider}", json=body(provider))
    assert answer.status_code == 200
    assert len(push_tokens(database)) == 2
    assert sessions(database) == 3


def test_the_tokens_go_in_the_transaction_of_the_sessions_on_linking(
    client: TestClient, database: Database
) -> None:
    two_phones(client, database)
    no_deleting_push_tokens(database)
    with pytest.raises(psycopg.Error, match="no delete in this test"):
        client.post("/session/google", json=body("google", **NEW))
    assert sessions(database) == 2
    with database.connect() as conn:
        row = conn.execute("SELECT email_confirmed FROM users").fetchone()
        identities = conn.execute(
            "SELECT count(*) AS n FROM user_identities"
        ).fetchone()
    assert row is not None and row["email_confirmed"] is False
    assert identities is not None and identities["n"] == 0
    assert len(push_tokens(database)) == 2
