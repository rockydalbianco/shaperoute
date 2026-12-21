"""POST /me/push-token/forget (TASK-567 part C1): the token taken back from
the body, never from the path, so that no access log writes it; the DELETE
of before still answers for the apps that use it."""

from __future__ import annotations

from fastapi.testclient import TestClient
from test_push import (
    PHONE,
    TABLET,
    client,
    clock,
    database,
    expo,
    later,
    pusher,
    put_token,
    signed_up,
    tokens,
)

from shaperoute_api.db import Database

# The fixtures of test_push, used here by name.
__all__ = ["client", "clock", "database", "expo", "later", "pusher"]

FORGET = "/me/push-token/forget"


def test_the_token_in_the_body_is_taken_back_by_its_account_only(
    client: TestClient, database: Database
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    put_token(client, ada, PHONE)
    put_token(client, ada, TABLET)
    # Another account cannot take Ada's phone away.
    assert client.post(FORGET, json={"token": PHONE}, headers=bob).status_code == 204
    assert len(tokens(database)) == 2
    assert client.post(FORGET, json={"token": PHONE}, headers=ada).status_code == 204
    assert [row[0] for row in tokens(database)] == [TABLET]
    # Done already: the same answer.
    assert client.post(FORGET, json={"token": PHONE}, headers=ada).status_code == 204


def test_without_a_session_or_with_a_body_that_is_not_one(
    client: TestClient,
) -> None:
    ada = signed_up(client, "ada")
    assert client.post(FORGET, json={"token": PHONE}).status_code == 401
    for body in ({"token": "not a token"}, {}, {"token": PHONE, "more": 1}):
        answer = client.post(FORGET, json=body, headers=ada)
        assert answer.status_code == 422, body


def test_the_delete_of_before_still_takes_it_back(
    client: TestClient, database: Database
) -> None:
    ada = signed_up(client, "ada")
    put_token(client, ada, PHONE)
    assert client.delete(f"/me/push-token/{PHONE}", headers=ada).status_code == 204
    assert tokens(database) == []
