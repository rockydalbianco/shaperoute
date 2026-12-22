"""A private message that carries only a pointer, reported (TASK-592 part E4,
docs/API.md «Invite to an outing»), in a real PostgreSQL with Resend faked:
an invitation to an outing and a live. The email and the page of its link say
what was sent; «Hide» on an invitation hides its outing too, «Undo» shows
both again, and an outing hidden on its own stays hidden."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_run_invites import card, feed, invited, user
from test_group_runs import HOUR, MILAN, Headers, WallClock, follows, public_id, rows
from test_push import FAST_HASHER
from test_report_email import (
    FakeResend,
    hide_url,
    press,
    setup_with,
    token_of,
    undo_url,
)

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.report_email import (
    LINK_PATH,
    ReportEmails,
    install_report_email,
)


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


@pytest.fixture
def resend() -> FakeResend:
    return FakeResend()


@pytest.fixture
def client(database: Database, resend: FakeResend) -> TestClient:
    wall = WallClock()
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=wall, hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    install_report_email(
        app,
        ReportEmails(database, setup_with(resend), now=wall, run=lambda job: job()),
    )
    return TestClient(app)


def reported(client: TestClient, who: Headers, kind: str, target: Any) -> None:
    body = {"kind": kind, "id": str(target), "reason": "spam"}
    answer = client.post("/reports", json=body, headers=who)
    assert answer.status_code == 204, answer.text


def the_message(database: Database) -> Any:
    ((message_id,),) = (
        tuple(row.values()) for row in rows(database, "SELECT id FROM messages")
    )
    return message_id


def seen(client: TestClient, who: Headers, outing_id: str) -> bool:
    """The outing, the same from its page and from the Feed's row."""
    whole = client.get(f"/group-runs/{outing_id}", headers=who).status_code == 200
    assert (outing_id in feed(client, who, MILAN)) == whole
    return whole


def test_an_invitation_reported_is_hidden_with_its_outing(
    client: TestClient, database: Database, resend: FakeResend
) -> None:
    ada, bob, fan = (user(client, n) for n in ("ada", "bob", "fan"))
    follows(client, bob, ada)
    follows(client, fan, ada)
    outing = invited(client, ada, bob, description="Bring <b>water</b>")
    reported(client, bob, "message", the_message(database))
    email = resend.emails()[-1]
    said = (
        f"With an invitation to the outing {outing['id']}",
        "Title: Sunday walk by the lake",
        "Destination: Around Lake Levico",
        "Notes: Bring <b>water</b>",
        "Hiding hides the outing too, from everyone but its organiser.",
    )
    for words in said:
        assert words in email["text"], words
    url = hide_url(resend)
    page = client.get(LINK_PATH, params={"t": token_of(url)})
    assert page.status_code == 200
    assert "Title: Sunday walk by the lake" in page.text
    assert "&lt;b&gt;water" in page.text and "<b>water" not in page.text
    assert ">Hide</button>" in page.text

    hidden = press(client, url)
    assert not seen(client, bob, outing["id"])
    assert not seen(client, fan, outing["id"])
    assert seen(client, ada, outing["id"])
    messages = f"/conversations/{public_id(client, ada)}/messages"
    assert client.get(messages, headers=bob).json()["messages"] == []

    press(client, undo_url(hidden))
    assert seen(client, bob, outing["id"]) and seen(client, fan, outing["id"])
    assert card(client, bob, ada)["id"] == outing["id"]


def test_an_outing_hidden_on_its_own_stays_hidden(
    client: TestClient, database: Database, resend: FakeResend
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    reported(client, bob, "group_run", outing["id"])
    of_the_outing = hide_url(resend)
    reported(client, bob, "message", the_message(database))
    of_the_message = hide_url(resend)
    press(client, of_the_outing)
    client.app.state.report_emails.now.t += HOUR  # type: ignore[attr-defined]
    page = press(client, of_the_message)
    press(client, undo_url(page))
    assert not seen(client, bob, outing["id"])


def test_an_invitation_to_an_outing_no_longer_there(
    client: TestClient, database: Database, resend: FakeResend
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)
    with database.connect() as conn:
        conn.execute("DELETE FROM group_runs")
    reported(client, bob, "message", the_message(database))
    text = resend.emails()[-1]["text"]
    assert f"With an outing attached ({outing['id']}), deleted since." in text
    page = client.get(LINK_PATH, params={"t": token_of(hide_url(resend))})
    assert page.status_code == 200
    assert "Hidden" in press(client, hide_url(resend))


def test_a_live_reported_has_its_page(
    client: TestClient, database: Database, resend: FakeResend
) -> None:
    """The page answered 500 before: a live has no drawing to show."""
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    share = client.post(
        "/me/live-shares", json={"activity": "running", "link": False}, headers=ada
    ).json()["id"]
    sent = client.post(
        f"/me/live-shares/{share}/send",
        json={"to": [public_id(client, bob)]},
        headers=ada,
    )
    assert sent.is_success, sent.text
    reported(client, bob, "message", the_message(database))
    assert f"With a live attached ({share})" in resend.emails()[-1]["text"]
    url = hide_url(resend)
    page = client.get(LINK_PATH, params={"t": token_of(url)})
    assert page.status_code == 200
    assert ">Hide</button>" in page.text
    press(client, url)
    messages = f"/conversations/{public_id(client, ada)}/messages"
    assert client.get(messages, headers=bob).json()["messages"] == []
