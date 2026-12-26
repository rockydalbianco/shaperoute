"""The emails of the safety check-in (TASK-597 part A2, ADR-0463): the
letters, «… added you», the link «Don't send me these emails» and its page.
No network, no real clock: Resend is a fake, the clock the tests' own."""

from __future__ import annotations

import base64
import json
import logging
from datetime import UTC, datetime, timedelta
from html import unescape
from typing import Any
from uuid import UUID

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from test_drawings import WallClock, database, wall  # noqa: F401
from test_push import FakeExpo
from test_safety_checkins import (
    ANNA,
    ANSWER_WITHIN,
    BACK_BY,
    HOME,
    MINUTE,
    RESEND_AFTER,
    START,
    Flaky,
    added,
    app,  # noqa: F401
    at,
    at_the_start,  # noqa: F401  (the clock at START, as there)
    checkins_of,
    expo,  # noqa: F401
    mailer,  # noqa: F401
    out,
    person,
    token_hash_of,
    turn,
    walking,
)

from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.push import Pusher
from shaperoute_api.resend_email import Resend
from shaperoute_api.safety_checkins import (
    ALERT_PURPOSE,
    MAX_OK_TRIES,
    NEW_ADDRESSES_PER_DAY,
    OK_RETRY_AFTER,
    SafetyLetter,
    alert_token,
    email_hash,
    email_key,
)
from shaperoute_api.safety_email import (
    ACCEPT_LINK_LIFE,
    ACCEPT_PATH,
    NOTICES_PER_ADDRESS,
    PAGE_HEADERS,
    PAGE_VIEWS_PER_MINUTE,
    STOP_PATH,
    STOP_PURPOSE,
    WORDS,
    SafetyAcceptLinks,
    SafetyEmails,
    SafetyStopLinks,
    install_safety_email,
)
from shaperoute_api.strava_client import Call, Reply

SECRET = b"s" * 64
BASE = "https://api.example.test"
SENDER = "MuW <hello@example.test>"
BOB = "bob.contact@example.com"
# A contact id for the «added you» emails sent without the API.
CONTACT = str(UUID(int=1))


class Outbox:
    """Resend, faked: every email asked; `refuse` says how many to refuse
    first."""

    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.keys: list[str | None] = []
        # Every email asked, taken or not, with its key.
        self.asked: list[tuple[str | None, dict[str, Any]]] = []
        self.refuse = 0

    def __call__(self, call: Call) -> Reply:
        self.asked.append(
            (dict(call.headers).get("Idempotency-Key"), json.loads(call.body or b""))
        )
        if self.refuse > 0:
            self.refuse -= 1
            return Reply(500, {}, b'{"name": "internal_server_error"}')
        self.sent.append(json.loads(call.body or b""))
        self.keys.append(dict(call.headers).get("Idempotency-Key"))
        return Reply(200, {}, b'{"id": "e"}')

    def to(self, address: str) -> list[dict[str, Any]]:
        return [m for m in self.sent if m["to"] == [address]]


def emails_of(db: Database, clock: WallClock, outbox: Outbox) -> SafetyEmails:
    return SafetyEmails(
        db,
        Resend("re_key", SENDER, send=outbox),
        SafetyStopLinks(SECRET, BASE),
        SafetyAcceptLinks(SECRET, BASE),
        now=clock,
        run=lambda task: task(),
    )


def letter(**changes: Any) -> SafetyLetter:
    base: dict[str, Any] = {
        "kind": "alert",
        "share_id": UUID(int=7),
        "owner_id": 1,
        "username": "ada",
        "activity": "running",
        "language": "it",
        "reason": "late",
        "time": "18:00",
        "url": "https://getmuw.app/live/#c.TOKEN",
        "emails": (ANNA,),
        "last": "17:52",
    }
    return SafetyLetter(**{**base, **changes})


def server_log(caplog: pytest.LogCaptureFixture) -> str:
    """What the server's own modules logged: the test client logs the URLs
    it asks (the access log of the server drops query strings)."""
    return "\n".join(
        r.getMessage() for r in caplog.records if r.name.startswith("shaperoute_api")
    )


# --- The letters ---


def test_the_warning_says_why_where_and_what_to_do(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    emails_of(database, wall, outbox).warn(letter())
    [email] = outbox.to(ANNA)
    assert email["subject"] == "Controlla come sta ada"
    text = email["text"]
    assert (
        "ada doveva rientrare entro le 18:00 e non ha ancora chiuso l'attività"
        " (Corsa)." in text
    )
    assert (
        "Guarda l'ultima posizione (alle 17:52): https://getmuw.app/live/#c.TOKEN"
        in text
    )
    assert "Prova a chiamare ada. Se pensi che sia in pericolo, chiama il 112." in text
    assert f"Non mandarmi più queste email: {BASE}{STOP_PATH}?t=" in text
    assert email["headers"]["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"
    assert "Corsa" in email["html"]


def test_still_and_an_unknown_sport_and_the_all_clear(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    emails.warn(letter(reason="still", language="en", time="17:40"))
    emails.warn(letter(activity="something_new", language="en", share_id=UUID(int=8)))
    emails.warn(letter(kind="ok", language="en", time="18:15", url=None))
    still, unknown, ok = outbox.to(ANNA)
    assert (
        "ada's phone hasn't moved, or sent a signal, since 17:40, and ada didn't"
        " answer «Are you OK?»." in still["text"]
    )
    assert "ended their activity yet." in unknown["text"]
    assert "(" not in unknown["text"].split("\n")[0]
    assert ok["subject"] == "ada is OK"
    assert ok["text"].startswith("ada is OK: they answered «I'm OK» at 18:15.")


def test_every_language_has_every_line() -> None:
    for words in WORDS.values():
        for line in vars(words).values():
            assert line.strip()
        assert "{sport}" in words.late
        assert "{last}" in words.link


def test_a_letter_asked_twice_has_the_same_key(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    emails.warn(letter(emails=(ANNA, BOB)))
    emails.warn(letter(emails=(ANNA, BOB)))
    first, second, third, fourth = outbox.keys
    assert first == third and second == fourth and first != second
    # No address in the key.
    assert first is not None and "@" not in first


def test_a_refused_letter_is_left_out_of_those_taken(
    database: Database, wall: WallClock, caplog: pytest.LogCaptureFixture  # noqa: F811
) -> None:
    outbox = Outbox()
    outbox.refuse = 1
    with caplog.at_level(logging.DEBUG):
        taken = emails_of(database, wall, outbox).warn(letter(emails=(ANNA, BOB)))
    # The other address got it all the same.
    assert taken == (BOB,)
    assert len(outbox.to(BOB)) == 1
    assert "@" not in server_log(caplog)
    assert email_hash(ANNA).hex() not in server_log(caplog)


def test_an_address_stopped_is_not_written_to(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    emails.stop(email_hash(ANNA))
    emails.warn(letter(emails=(ANNA, BOB)))
    assert outbox.to(ANNA) == []
    assert len(outbox.to(BOB)) == 1


# --- «… added you» ---


def owner(app: TestClient, database: Database, name: str = "ada") -> int:  # noqa: F811
    person(app, name)
    with database.connect() as conn:
        row = conn.execute(
            "SELECT id FROM users WHERE username = %s", (name,)
        ).fetchone()
    assert row is not None
    return int(row["id"])


def test_added_says_who_and_that_no_app_is_needed(
    app: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    # The day's slots of an account are taken by SafetyCheckins.add
    # (test_safety_checkins.py): here, the email itself.
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    emails.added(owner(app, database), ANNA, CONTACT)
    [email] = outbox.to(ANNA)
    assert email["subject"] == "ada added you as a safety contact on MuW"
    assert "You don't need the app." in email["text"]


def test_one_address_added_by_many_gets_few(
    app: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    for n in range(NOTICES_PER_ADDRESS + 3):
        emails.added(owner(app, database, f"user{n}"), BOB, CONTACT)
    assert len(outbox.to(BOB)) == NOTICES_PER_ADDRESS


def test_an_address_stopped_gets_no_added_you(
    app: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    emails.stop(email_hash(BOB))
    emails.added(owner(app, database), BOB, CONTACT)
    assert outbox.sent == []


# --- The link and its page ---


def test_a_stop_link_is_of_its_address_and_no_other() -> None:
    links = SafetyStopLinks(SECRET, BASE)
    token = links.token(ANNA)
    assert token == links.token(ANNA.upper())
    assert links.hash_of(token) == email_hash(ANNA)
    assert links.hash_of(token.swapcase()) is None
    assert links.hash_of(token[:-1] + ("A" if token[-1] != "A" else "B")) is None
    bob = links.token(BOB)
    assert links.hash_of(bob[:43] + token[43:]) is None
    assert links.hash_of(token[:43] + bob[43:]) is None
    assert links.hash_of("") is None
    assert links.hash_of("x" * 200) is None
    assert SafetyStopLinks(b"t" * 64, BASE).hash_of(token) is None
    # Whoever sees the link cannot check a guessed address against it.
    url = links.url(ANNA, "en")
    hashed = email_hash(ANNA)
    assert ANNA not in url
    assert hashed.hex() not in url
    assert base64.urlsafe_b64encode(hashed).decode().rstrip("=")[:20] not in url


def test_the_two_links_never_stand_for_each_other() -> None:
    assert ALERT_PURPOSE != STOP_PURPOSE
    share, at = UUID(int=9), datetime(2026, 12, 8, 17, 5, tzinfo=UTC)
    token = alert_token(SECRET, share, at)
    assert token == alert_token(SECRET, share, at)
    assert token != alert_token(SECRET, share, at + timedelta(seconds=1))
    assert token != alert_token(b"t" * 64, share, at)
    assert len(token) == 22
    links = SafetyStopLinks(SECRET, BASE)
    assert links.hash_of(token) is None


def page_app(db: Database, clock: WallClock, outbox: Outbox) -> TestClient:
    web = FastAPI()
    install_safety_email(web, emails_of(db, clock, outbox))
    return TestClient(web)


def stops(database: Database) -> int:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM email_stops").fetchone()
    assert row is not None
    return int(row["n"])


def test_the_page_asks_and_only_the_button_stops(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    client = page_app(database, wall, Outbox())
    links = SafetyStopLinks(SECRET, BASE)
    token = links.token(ANNA)
    asked = client.get(STOP_PATH, params={"t": token, "l": "it"})
    assert asked.status_code == 200
    assert "Non mandare più a questo indirizzo" in asked.text
    assert asked.headers["cache-control"] == "no-store"
    assert asked.headers["referrer-policy"] == "no-referrer"
    assert asked.headers["x-robots-tag"] == "noindex"
    assert asked.headers["x-content-type-options"] == "nosniff"
    assert asked.headers["content-security-policy"] == (
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self';"
        " frame-ancestors 'none'; base-uri 'none'"
    )
    assert '<meta name="robots" content="noindex">' in asked.text
    assert "@" not in asked.text
    assert email_hash(ANNA).hex()[:16] not in asked.text
    assert "http" not in asked.text.replace(f"{STOP_PATH}?t=", "")
    # Opening it changed nothing.
    assert stops(database) == 0
    done = client.post(STOP_PATH, params={"t": token, "l": "it"})
    assert done.status_code == 200
    assert stops(database) == 1
    # Again, and for an address MuW never wrote to: the same answer.
    again = client.post(STOP_PATH, params={"t": token, "l": "it"})
    never = client.post(STOP_PATH, params={"t": links.token(BOB), "l": "it"})
    assert again.text == done.text == never.text
    assert again.status_code == never.status_code == 200


def test_a_token_not_ours_is_refused_and_logged_without_it(
    database: Database, wall: WallClock, caplog: pytest.LogCaptureFixture  # noqa: F811
) -> None:
    client = page_app(database, wall, Outbox())
    fake = SafetyStopLinks(b"t" * 64, BASE).token(ANNA)
    with caplog.at_level(logging.DEBUG):
        for answer in (
            client.get(STOP_PATH, params={"t": fake}),
            client.post(STOP_PATH, params={"t": fake}),
            client.post(STOP_PATH, params={"t": "x"}),
        ):
            assert answer.status_code == 404
            assert "This link does not work." in answer.text
    assert stops(database) == 0
    assert email_hash(ANNA).hex() not in server_log(caplog)


# --- With the check-ins ---


def test_the_round_writes_to_the_contacts_with_one_link_on_every_try(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    state = app.app.state  # type: ignore[attr-defined]
    state.safety_mailer = emails
    state.safety_link_secret = emails.secret
    # bob's push does not leave the first time: the warning is tried again.
    state.pusher = Pusher(
        database, Expo(send=Flaky(expo)), run=lambda task: task(), later=lambda *_: None
    )
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    # Resend refuses the first letter too.
    outbox.refuse = 1
    turn(app, database, wall)
    first = token_hash_of(database, live)
    # The phone moves on: the letter tried again is the same all the same.
    wall.t += RESEND_AFTER
    at(app, ada, live, wall, HOME)
    assert turn(app, database, wall) == 1
    assert token_hash_of(database, live) == first
    tries = [(key, m) for key, m in outbox.asked if "Controlla" in m["subject"]]
    assert len(tries) == 2
    assert tries[0] == tries[1]
    [letter_sent] = [m for m in outbox.to(ANNA) if "Controlla" in m["subject"]]
    url = letter_sent["text"].split("(alle ")[1].split(": ", 1)[1].split("\n")[0]
    token = url.rsplit("#c.", 1)[1]
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["alert"] is not None
    # Sent: not again.
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 0
    assert len([m for m in outbox.to(ANNA) if "Controlla" in m["subject"]]) == 1


def test_a_contact_added_by_address_gets_the_added_you(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    outbox = Outbox()
    app.app.state.safety_mailer = emails_of(database, wall, outbox)  # type: ignore[attr-defined]
    ada = person(app, "ada")
    assert added(app, ada, email=ANNA).status_code == 201
    assert added(app, ada, email=ANNA).status_code == 200
    assert len(outbox.to(ANNA)) == 1


def test_is_ok_leaves_from_the_round_and_is_tried_again(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # G3 of the review of #2265: «… is OK» is the round's, kept in the
    # database (ok_mailed_at), not in a thread's memory.
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    state = app.app.state  # type: ignore[attr-defined]
    state.safety_mailer = emails
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    before = len(outbox.asked)
    answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert answer.status_code == 200
    # «I'm OK» answered without a letter: the round sends it.
    assert len(outbox.asked) == before
    outbox.refuse = 1
    wall.t += MINUTE
    turn(app, database, wall)
    # A refused try waits OK_RETRY_AFTER (delta review of #2302, 1).
    wall.t += MINUTE
    turn(app, database, wall)
    assert len([m for _, m in outbox.asked[before:] if "sta bene" in m["subject"]]) == 1
    wall.t += OK_RETRY_AFTER
    turn(app, database, wall)
    oks = [m for _, m in outbox.asked[before:] if m["subject"] == "ada sta bene"]
    assert len(oks) == 2
    assert len([m for m in outbox.to(ANNA) if m["subject"] == "ada sta bene"]) == 1
    assert oks[0] == oks[1]
    # Left: not again.
    wall.t += MINUTE
    turn(app, database, wall)
    assert len([m for _, m in outbox.asked if m["subject"] == "ada sta bene"]) == 2


def test_added_never_raises_even_with_its_pool_closed(
    database: Database, wall: WallClock, caplog: pytest.LogCaptureFixture  # noqa: F811
) -> None:
    # G6: a submit to a pool already shut down is logged, not raised.
    emails = emails_of(database, wall, Outbox())

    def closed(_: Any) -> None:
        raise RuntimeError("cannot schedule new futures after shutdown")

    emails.run = closed
    with caplog.at_level(logging.ERROR):
        emails.added(1, ANNA, CONTACT)
    assert "could not be queued" in server_log(caplog)
    assert "@" not in server_log(caplog)


def test_a_stop_token_has_one_spelling_only() -> None:
    # G4: the base64 of a token has spellings that decode to the same
    # bytes (the last character's unused bits); only ours is taken.
    links = SafetyStopLinks(SECRET, BASE)
    token = links.token(ANNA)
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    others = [token[:-1] + c for c in alphabet if c != token[-1]]
    same_bytes = [
        t
        for t in others
        if base64.urlsafe_b64decode(t + "==") == base64.urlsafe_b64decode(token + "==")
    ]
    assert same_bytes
    for other in same_bytes:
        assert links.hash_of(other) is None
    assert links.hash_of(token) == email_hash(ANNA)


def test_one_mailbox_is_one_address_for_the_stops() -> None:
    # G1: «+tags» reach the same mailbox.
    assert email_hash("anna+1@example.com") == email_hash("Anna@Example.com")
    assert email_hash("anna+a+b@example.com") == email_hash("anna@example.com")
    assert email_hash("anna.b@example.com") != email_hash("anna@example.com")
    # At Gmail the dots mean nothing, and googlemail is Gmail: for the key
    # only (decided on the user's delegation, ADR-0463).
    assert email_hash("anna.b.rossi@gmail.com") == email_hash("annabrossi@gmail.com")
    assert email_hash("Anna.B+x@googlemail.com") == email_hash("annab@gmail.com")
    assert email_key("Anna.B+x@googlemail.com") == "annab@gmail.com"


def test_one_mailbox_is_written_to_once(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    outbox = Outbox()
    taken = emails_of(database, wall, outbox).warn(
        letter(emails=(ANNA, ANNA.replace("@", "+run@")))
    )
    assert taken == (ANNA,)
    assert len(outbox.sent) == 1


def test_the_page_answers_too_many_on_its_own(
    database: Database, wall: WallClock  # noqa: F811
) -> None:
    client = page_app(database, wall, Outbox())
    token = SafetyStopLinks(SECRET, BASE).token(ANNA)
    answers = [
        client.get(STOP_PATH, params={"t": token})
        for _ in range(PAGE_VIEWS_PER_MINUTE + 1)
    ]
    assert {a.status_code for a in answers[:PAGE_VIEWS_PER_MINUTE]} == {200}
    last = answers[-1]
    assert last.status_code == 429
    assert "Too many requests" in last.text
    assert int(last.headers["retry-after"]) > 0


def test_is_ok_goes_to_whoever_the_warning_reached(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Review of #2302 (2): one address refused for good does not keep the
    # others from hearing «… is OK».
    outbox = Outbox()
    state = app.app.state  # type: ignore[attr-defined]
    state.safety_mailer = emails_of(database, wall, outbox)
    ada, _, live = out(app, wall)
    zoe = "zoe.verdi@example.com"
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO safety_contacts (owner_id, email, created_at, accepted_at)"
            " SELECT id, %s, %s, %s FROM users WHERE username = 'ada'",
            (zoe, START, START),
        )
        conn.execute(
            "INSERT INTO safety_checkin_contacts (share_id, n, email)"
            " VALUES (%s, 3, %s)",
            (live, zoe),
        )

    real = outbox.__call__
    zoe_asked: list[str] = []

    def never_zoe(call: Any) -> Any:
        if zoe.encode() in (call.body or b""):
            zoe_asked.append("Controlla" if b"Controlla" in (call.body or b"") else "")
            return Reply(422, {}, b'{"name": "validation_error"}')
        return real(call)

    outbox_send = never_zoe
    state.safety_mailer.resend = Resend("re_key", SENDER, send=outbox_send)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert len([m for m in outbox.to(ANNA) if "Controlla" in m["subject"]]) == 1
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    wall.t += MINUTE
    turn(app, database, wall)
    assert len([m for m in outbox.to(ANNA) if m["subject"] == "ada sta bene"]) == 1
    # zoe was tried, and refused: never told, so no «sta bene» either.
    assert "Controlla" in zoe_asked
    assert outbox.to(zoe) == []


def test_is_ok_gives_up_after_its_tries(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Review of #2302 (3): a cap on the tries of «… is OK».
    outbox = Outbox()
    state = app.app.state  # type: ignore[attr-defined]
    state.safety_mailer = emails_of(database, wall, outbox)
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    outbox.refuse = 1000
    with caplog.at_level(logging.WARNING):
        for _ in range(MAX_OK_TRIES + 2):
            wall.t += OK_RETRY_AFTER
            turn(app, database, wall)
    oks = [m for _, m in outbox.asked if m["subject"] == "ada sta bene"]
    assert len(oks) == MAX_OK_TRIES
    assert "did not leave after" in server_log(caplog)
    assert "@" not in server_log(caplog)


# --- Accepting (part A4) ---


def contact_row(database: Database, address: str) -> Any:  # noqa: F811
    with database.connect() as conn:
        return conn.execute(
            "SELECT id, accepted_at FROM safety_contacts WHERE email = %s", (address,)
        ).fetchone()


def accept_url(email: dict[str, Any]) -> str:
    [link] = [word for word in email["text"].split() if ACCEPT_PATH in word]
    return link.split(BASE, 1)[1]


def test_the_added_you_email_has_its_accept_link(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    outbox = Outbox()
    app.app.state.safety_mailer = emails_of(database, wall, outbox)  # type: ignore[attr-defined]
    ada = person(app, "ada")
    assert added(app, ada, email=ANNA).status_code == 201
    [email] = outbox.to(ANNA)
    assert "Until you accept, MuW won't warn you about ada." in email["text"]
    assert ACCEPT_PATH in email["text"]
    # The link names no address.
    assert ANNA not in accept_url(email)


def test_an_address_removed_and_added_again_gets_the_new_link(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Review of #2361 (b): one Idempotency-Key per contact row, so Resend
    # sends the new row's link and does not answer for the old one.
    outbox = Outbox()
    app.app.state.safety_mailer = emails_of(database, wall, outbox)  # type: ignore[attr-defined]
    ada = person(app, "ada")
    first = added(app, ada, email=ANNA).json()
    gone = app.delete(f"/me/safety-contacts/{first['id']}", headers=ada)
    assert gone.status_code == 204
    wall.t += MINUTE
    second = added(app, ada, email=ANNA).json()
    assert second["id"] != first["id"]
    old, new = outbox.to(ANNA)
    keys = [key for key, email in outbox.asked if email["to"] == [ANNA]]
    assert len(set(keys)) == 2
    web = accept_app(database, wall, outbox)
    assert web.post(accept_url(old)).status_code == 404
    assert web.post(accept_url(new)).status_code == 200
    [saved] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert saved["state"] == "ok"


def test_an_invite_goes_again_with_a_link_that_works(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    outbox = Outbox()
    app.app.state.safety_mailer = emails_of(database, wall, outbox)  # type: ignore[attr-defined]
    ada = person(app, "ada")
    contact = added(app, ada, email=ANNA).json()
    again = f"/me/safety-contacts/{contact['id']}/invite"
    # The first link is too old: the invite makes a new one.
    wall.t += ACCEPT_LINK_LIFE
    assert app.post(again, headers=ada).status_code == 204
    old, new = outbox.to(ANNA)
    assert old["subject"] == new["subject"]
    web = accept_app(database, wall, outbox)
    assert web.post(accept_url(old)).status_code == 404
    # Written to NOTICES_PER_ADDRESS times: the owner is told it did not go.
    assert NOTICES_PER_ADDRESS == 2
    wall.t += MINUTE
    assert app.post(again, headers=ada).status_code == 429
    assert len(outbox.to(ANNA)) == 2
    # Nobody else's to send; accepted, nothing to send.
    bob = person(app, "bob")
    assert app.post(again, headers=bob).status_code == 404
    assert web.post(accept_url(new)).status_code == 200
    assert app.post(again, headers=ada).status_code == 422


def test_an_invite_that_did_not_leave_says_so(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    contact = added(app, ada, email=ANNA).json()
    again = f"/me/safety-contacts/{contact['id']}/invite"
    outbox = Outbox()
    app.app.state.safety_mailer = emails_of(database, wall, outbox)  # type: ignore[attr-defined]
    # What did not leave costs neither a letter of the address's day nor a
    # slot of ada's: as many tries as it takes.
    outbox.refuse = tries = NEW_ADDRESSES_PER_DAY + 1
    for _ in range(tries):
        assert app.post(again, headers=ada).status_code == 502
        wall.t += MINUTE
    assert outbox.to(ANNA) == []
    for _ in range(NOTICES_PER_ADDRESS):
        assert app.post(again, headers=ada).status_code == 204
        wall.t += MINUTE
    assert app.post(again, headers=ada).status_code == 429
    assert len(outbox.to(ANNA)) == NOTICES_PER_ADDRESS
    # An address that stopped these emails is not written to.
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO email_stops (email_hash, stopped_at) VALUES (%s, %s)",
            (email_hash(ANNA), START),
        )
    assert app.post(again, headers=ada).status_code == 422


def accept_app(
    database: Database, wall: WallClock, outbox: Outbox  # noqa: F811
) -> TestClient:
    web = FastAPI()
    install_safety_email(web, emails_of(database, wall, outbox))
    return TestClient(web)


def test_the_accept_page_asks_and_only_the_button_accepts(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    outbox = Outbox()
    app.app.state.safety_mailer = emails_of(database, wall, outbox)  # type: ignore[attr-defined]
    ada = person(app, "ada")
    added(app, ada, email=ANNA)
    url = accept_url(outbox.to(ANNA)[0])
    web = accept_app(database, wall, outbox)
    asked = web.get(url)
    assert asked.status_code == 200
    assert "Be a safety contact for ada?" in asked.text
    for name, value in PAGE_HEADERS.items():
        assert asked.headers[name.lower()] == value
    assert "@" not in asked.text
    # Opening it accepted nothing.
    assert contact_row(database, ANNA)["accepted_at"] is None
    done = web.post(url)
    assert done.status_code == 200
    assert "Done: MuW will warn you if ada isn't back in time." in unescape(done.text)
    first = contact_row(database, ANNA)["accepted_at"]
    assert first is not None
    # Again: the same, nothing changes.
    wall.t += MINUTE
    assert web.post(url).status_code == 200
    assert contact_row(database, ANNA)["accepted_at"] == first
    [saved] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert saved["state"] == "ok"


def test_an_old_a_false_or_a_stopped_accept_link_does_nothing(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    outbox = Outbox()
    emails = emails_of(database, wall, outbox)
    app.app.state.safety_mailer = emails  # type: ignore[attr-defined]
    ada = person(app, "ada")
    added(app, ada, email=ANNA)
    added(app, ada, email=BOB)
    web = accept_app(database, wall, outbox)
    anna_url = accept_url(outbox.to(ANNA)[0])
    bob_url = accept_url(outbox.to(BOB)[0])
    # Another secret, or one character off: not ours.
    fake = SafetyAcceptLinks(b"t" * 64, BASE).token(
        contact_row(database, ANNA)["id"], wall.t
    )
    assert web.post(f"{ACCEPT_PATH}?t={fake}").status_code == 404
    tampered = anna_url[:-6] + ("A" if anna_url[-6] != "A" else "B") + anna_url[-5:]
    assert web.post(tampered).status_code == 404
    # An address that stopped the emails is not brought back.
    emails.stop(email_hash(BOB))
    assert web.post(bob_url).status_code == 404
    assert contact_row(database, BOB)["accepted_at"] is None
    # After ACCEPT_LINK_LIFE, nothing.
    wall.t += ACCEPT_LINK_LIFE + MINUTE
    assert web.get(anna_url).status_code == 404
    assert web.post(anna_url).status_code == 404
    assert contact_row(database, ANNA)["accepted_at"] is None


def test_a_warning_letter_is_tried_again_only_where_it_did_not_leave(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,  # noqa: F811
) -> None:
    # Delta review of #2302 (2, 5): told_at as soon as Resend takes one.
    outbox = Outbox()
    state = app.app.state  # type: ignore[attr-defined]
    state.safety_mailer = emails_of(database, wall, outbox)
    ada, _, live = out(app, wall)
    zoe = "zoe.verdi@example.com"
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO safety_contacts (owner_id, email, created_at, accepted_at)"
            " SELECT id, %s, %s, %s FROM users WHERE username = 'ada'",
            (zoe, START, START),
        )
        conn.execute(
            "INSERT INTO safety_checkin_contacts (share_id, n, email)"
            " VALUES (%s, 3, %s)",
            (live, zoe),
        )
    real = outbox.__call__
    refused: list[int] = []

    def zoe_once(call: Any) -> Any:
        if zoe.encode() in (call.body or b"") and not refused:
            refused.append(1)
            return Reply(500, {}, b'{"name": "internal_server_error"}')
        return real(call)

    state.safety_mailer.resend = Resend("re_key", SENDER, send=zoe_once)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    wall.t += RESEND_AFTER
    turn(app, database, wall)
    warned_anna = [
        m for _, m in outbox.asked if m["to"] == [ANNA] and "Controlla" in m["subject"]
    ]
    warned_zoe = [m for m in outbox.to(zoe) if "Controlla" in m["subject"]]
    assert len(warned_anna) == 1
    assert len(warned_zoe) == 1


def test_two_processes_send_one_all_clear(
    app: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    outbox = Outbox()
    state = app.app.state  # type: ignore[attr-defined]
    state.safety_mailer = emails_of(database, wall, outbox)
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    with database.connect() as conn:
        row = conn.execute(
            "SELECT c.share_id, c.back_by, c.utc_offset_min, c.language, c.state,"
            " c.reason, c.quiet_from, c.still_since, c.asked_at, c.alerted_at,"
            " c.ok_at, c.ok_by, c.ok_tries, s.user_id, s.activity"
            " FROM safety_checkins c JOIN live_shares s ON s.id = c.share_id"
            " WHERE c.share_id = %s",
            (live,),
        ).fetchone()
    first = checkins_of(app, database, wall)._mail_ok(row, wall.t)
    second = checkins_of(app, database, wall)._mail_ok(row, wall.t)
    assert (first, second) == (True, False)
    assert len([m for _, m in outbox.asked if m["subject"] == "ada sta bene"]) == 1
