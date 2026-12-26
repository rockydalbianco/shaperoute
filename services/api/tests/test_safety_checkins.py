"""The safety check-in (TASK-597 part A1, ADR-0463), in a real PostgreSQL:
the contacts an account keeps, the check-in armed on a live share, the
round that asks «Are you OK?» and then warns, and the contacts' page."""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    api,
    code,
    database,  # noqa: F401  (the fixtures of the drawings' tests)
    public_id,
    signed_up,
    wall,  # noqa: F401
)
from test_message_lives import card
from test_push import Clock, FakeExpo, push_on, put_token

from shaperoute_api import live_shares, safety_checkins
from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.live_shares import (
    CHECKIN_GRACE,
    LIVE_PAGE,
    CheckinOpenBody,
    LiveShares,
)
from shaperoute_api.notification_list import NotificationList
from shaperoute_api.push import RECEIPT_DELAY_S, Pusher
from shaperoute_api.safety_checkins import (
    ALERT_LINK_LIFE,
    ANSWER_WITHIN,
    MAX_ADDS_PER_HOUR,
    MAX_ALERT_TRIES,
    MAX_ALONE_TELLS,
    MAX_ASK_TRIES,
    MAX_INVITES_PER_HOUR,
    MAX_SAVED_CONTACTS,
    MAX_WARNINGS_PER_ADDRESS,
    NEW_ADDRESSES_PER_DAY,
    NO_MAP_ACTIVITIES,
    NO_STILL_ACTIVITIES,
    OK_RETRY_AFTER,
    RESEND_AFTER,
    STILL_AFTER,
    InviteOutcome,
    SafetyCheckinBody,
    SafetyCheckinRequestBody,
    SafetyCheckins,
    SafetyContactRequestBody,
    SafetyContactsBody,
    SafetyLetter,
    SafetyLiveViewBody,
    SafetyRequestsBody,
    clock_text,
    email_hash,
    still_since,
)
from shaperoute_api.sports import SPORTS_BY_ACTIVITY

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
Headers = dict[str, str]
Point = tuple[float, float]
START = datetime(2026, 12, 8, 15, 0, tzinfo=UTC)
MINUTE = timedelta(minutes=1)
BACK_BY = START + timedelta(hours=2)
HOME: Point = (46.0670, 11.1210)
# 0.002° of latitude is about 220 m.
STEP = 0.002
ANNA = "anna.rossi@example.com"


def fixture(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


class Mailer:
    """The mailer of part A2, faked: what it was asked to send."""

    def __init__(self) -> None:
        self.saved: list[tuple[int, str]] = []
        self.letters: list[SafetyLetter] = []

    def added(self, owner_id: int, email: str, contact_id: str) -> None:
        self.saved.append((owner_id, email))

    def invite(self, owner_id: int, email: str, contact_id: str) -> InviteOutcome:
        self.saved.append((owner_id, email))
        return "sent"

    def warn(
        self, letter: SafetyLetter, on_taken: Callable[[str], None] | None = None
    ) -> tuple[str, ...]:
        self.letters.append(letter)
        for address in letter.emails:
            if on_taken is not None:
                on_taken(address)
        return letter.emails


@pytest.fixture(autouse=True)
def at_the_start(wall: WallClock) -> None:  # noqa: F811
    wall.t = START


@pytest.fixture
def expo() -> FakeExpo:
    return FakeExpo()


@pytest.fixture
def mailer() -> Mailer:
    return Mailer()


@pytest.fixture
def app(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
    monkeypatch: pytest.MonkeyPatch,
) -> TestClient:
    # A walk sends a point a minute, on a test's clock: past the API's
    # limit of POSTs a minute on the real one.
    monkeypatch.setenv("SHAPEROUTE_RATE_LIMIT", "0")
    monkeypatch.setattr(safety_checkins, "SWITCHED_ON", True)
    client = api(database, wall)
    state = client.app.state  # type: ignore[attr-defined]
    state.pusher = Pusher(
        database, Expo(send=expo), run=lambda task: task(), later=lambda *_: None
    )
    state.safety_mailer = mailer
    state.test_expo = expo
    return client


def turn(app: TestClient, database: Database, wall: WallClock) -> int:  # noqa: F811
    """One round, as the thread runs it."""
    state = app.app.state  # type: ignore[attr-defined]
    return SafetyCheckins(
        database,
        wall,
        pusher=lambda: state.pusher,
        mailer=lambda: state.safety_mailer,
        link_secret=lambda: getattr(state, "safety_link_secret", None),
    ).round()


def person(app: TestClient, name: str) -> Headers:
    return signed_up(app, email=f"{name}@example.com", username=name)


def phone(app: TestClient, who: Headers, name: str, language: str = "en") -> None:
    push_on(app, who)
    put_token(app, who, f"ExponentPushToken[{name}]", language=language)


def told(expo: FakeExpo, name: str, requests: bool = False) -> list[dict[str, Any]]:
    """The pushes to `name`; the «… asks you to be a safety contact» ones
    (part A4) only with `requests`: the other tests count what follows."""
    return [
        m
        for m in expo.sent
        if m["to"] == f"ExponentPushToken[{name}]"
        and (requests or m["data"]["kind"] != "safety_request")
    ]


def follow(app: TestClient, follower: Headers, followed: Headers) -> None:
    asked = app.post(f"/users/{public_id(app, followed)}/follow", headers=follower)
    assert asked.is_success, asked.text
    accept = f"/me/follow-requests/{public_id(app, follower)}/accept"
    app.post(accept, headers=followed)


def added(app: TestClient, who: Headers, **body: Any) -> Any:
    return app.post("/me/safety-contacts", json=body, headers=who)


def share(app: TestClient, who: Headers, **changes: Any) -> str:
    body = {**fixture("live-share-request.json"), **changes}
    answer = app.post("/me/live-shares", json=body, headers=who)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def share_after(app: TestClient, who: Headers) -> str:
    """A new share, its owner having stopped the one a check-in is open on,
    if any: a new one never does it alone (part A5)."""
    body = fixture("live-share-request.json")
    answer = app.post("/me/live-shares", json=body, headers=who)
    if answer.status_code == 409:
        before = answer.json()["error"]["share_id"]
        assert app.delete(f"/me/live-shares/{before}", headers=who).is_success
        return share(app, who)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def at(
    app: TestClient,
    who: Headers,
    live: str,
    wall: WallClock,  # noqa: F811
    where: Point,
    state: str = "live",
) -> None:
    body = {
        "points": [{"lat": where[0], "lon": where[1], "at": wall.t.isoformat()}],
        "stats": {"distance_m": 2200, "duration_s": 600},
        "state": state,
    }
    answer = app.post(f"/me/live-shares/{live}/updates", json=body, headers=who)
    assert answer.status_code == 200, answer.text


def accept_all(app: TestClient) -> None:
    """Every contact saved so far says yes (part A4): the tests of arming
    and warning start from contacts who accepted."""
    db = app.app.state.accounts.database  # type: ignore[attr-defined]
    with db.connect() as conn:
        conn.execute(
            "UPDATE safety_contacts SET accepted_at = coalesce(accepted_at, %s)"
            " WHERE declined_at IS NULL",
            (START,),
        )


def arm_put(app: TestClient, url: str, **kwargs: Any) -> Any:
    accept_all(app)
    return app.put(url, **kwargs)


def armed(app: TestClient, who: Headers, live: str, contacts: list[str]) -> Any:
    body = {
        "back_by": BACK_BY.isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": contacts,
    }
    return arm_put(app, f"/me/live-shares/{live}/checkin", json=body, headers=who)


def checkin(app: TestClient, who: Headers, live: str) -> dict[str, Any]:
    answer = app.get(f"/me/live-shares/{live}/checkin", headers=who)
    assert answer.status_code == 200, answer.text
    body: dict[str, Any] = answer.json()
    return body


def out(app: TestClient, wall: WallClock) -> tuple[Headers, Headers, str]:  # noqa: F811
    """ada goes out with bob (followed and following, with a phone) and anna
    (by email) as contacts, and a check-in back by BACK_BY."""
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    follow(app, bob, ada)
    phone(app, ada, "ada", "it")
    phone(app, bob, "bob", "it")
    by_person = added(app, ada, public_id=public_id(app, bob)).json()["id"]
    by_email = added(app, ada, email=ANNA).json()["id"]
    # bob says yes in the app; anna's «Accept» is accept_all's (armed).
    [request] = app.get("/me/safety-requests", headers=bob).json()["requests"]
    accepted = app.post(f"/me/safety-requests/{request['id']}/accept", headers=bob)
    assert accepted.status_code == 204
    # bob's «ada asks you» push is the past: the tests count what follows.
    expo: FakeExpo = app.app.state.test_expo  # type: ignore[attr-defined]
    expo.sent[:] = [m for m in expo.sent if m["data"]["kind"] != "safety_request"]
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    answer = armed(app, ada, live, [by_person, by_email])
    assert answer.status_code == 200, answer.text
    return ada, bob, live


def walking(
    app: TestClient,
    who: Headers,
    live: str,
    wall: WallClock,  # noqa: F811
    until: datetime,
) -> None:
    """A point a minute, each STEP further north, up to `until`."""
    n = 0
    while wall.t < until:
        wall.t += MINUTE
        n += 1
        at(app, who, live, wall, (HOME[0] + n * STEP, HOME[1]))


def alert_token(letters: list[SafetyLetter]) -> str:
    [letter] = [x for x in letters if x.kind == "alert"]
    assert letter.url is not None
    return letter.url.rsplit("#c.", 1)[1]


# --- The examples of the contract ---


def test_the_examples_are_of_the_contract() -> None:
    SafetyContactRequestBody.model_validate(fixture("safety-contact-request.json"))
    SafetyContactsBody.model_validate(fixture("safety-contacts.json"))
    SafetyCheckinRequestBody.model_validate(fixture("safety-checkin-request.json"))
    SafetyCheckinBody.model_validate(fixture("safety-checkin.json"))
    SafetyLiveViewBody.model_validate(fixture("safety-live-view.json"))
    SafetyRequestsBody.model_validate(fixture("safety-requests.json"))
    example = fixture("safety-checkin-open.json")
    assert CheckinOpenBody.model_validate(example).model_dump() == example


def test_a_contact_is_a_person_or_an_address_not_both() -> None:
    with pytest.raises(ValueError):
        SafetyContactRequestBody.model_validate({})
    with pytest.raises(ValueError):
        SafetyContactRequestBody.model_validate(
            {"email": ANNA, "public_id": "7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a"}
        )
    body = SafetyContactRequestBody.model_validate({"email": "  Anna@Example.COM "})
    assert body.email == "anna@example.com"


# --- Since when the phone stands still ---


def point(lat: float, minute: int) -> dict[str, Any]:
    return {"lat": lat, "lon": HOME[1], "at": START + minute * MINUTE}


def test_the_stillness_starts_at_the_first_point_of_the_last_stretch() -> None:
    newest_first = [
        point(HOME[0] + 0.0001, 30),
        point(HOME[0], 25),
        point(HOME[0] + 0.01, 10),
    ]
    # 0.0001° is 11 m: still; 0.01° is 1.1 km: it moved.
    assert still_since(newest_first, START) == START + 25 * MINUTE
    assert still_since([], START) == START
    assert still_since(newest_first[:2], START) == START + 25 * MINUTE


def test_the_times_are_in_the_phone_s_hours() -> None:
    assert clock_text(datetime(2026, 12, 8, 17, 30, tzinfo=UTC), 60) == "18:30"
    assert clock_text(datetime(2026, 12, 8, 23, 50, tzinfo=UTC), 120) == "01:50"
    assert clock_text(datetime(2026, 12, 8, 3, 5, tzinfo=UTC), -300) == "22:05"


# --- The contacts ---


def test_an_address_is_saved_once_listed_and_removed(
    app: TestClient, mailer: Mailer
) -> None:
    ada = person(app, "ada")
    first = added(app, ada, email=ANNA)
    assert first.status_code == 201, first.text
    again = added(app, ada, email=ANNA.upper())
    assert again.status_code == 200
    assert again.json() == first.json()
    # The one email to the address goes once (part A2 sends it).
    assert [email for _, email in mailer.saved] == [ANNA]
    listed = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert listed == [first.json()]
    gone = app.delete(f"/me/safety-contacts/{first.json()['id']}", headers=ada)
    assert gone.status_code == 204
    assert (
        app.delete(f"/me/safety-contacts/{first.json()['id']}", headers=ada).status_code
        == 404
    )
    assert app.get("/me/safety-contacts", headers=ada).json() == {"contacts": []}


def test_only_one_s_own_people_are_contacts(app: TestClient) -> None:
    ada, bob, cleo = person(app, "ada"), person(app, "bob"), person(app, "cleo")
    stranger = added(app, ada, public_id=public_id(app, cleo))
    assert stranger.status_code == 404
    myself = added(app, ada, public_id=public_id(app, ada))
    assert myself.status_code == 404
    # A follower only is not one of ada's people: one ada follows is.
    follow(app, bob, ada)
    assert added(app, ada, public_id=public_id(app, bob)).status_code == 404
    follow(app, ada, bob)
    found = added(app, ada, public_id=public_id(app, bob))
    assert found.status_code == 201, found.text
    assert found.json()["person"]["username"] == "bob"
    assert found.json()["email"] is None
    # Across a block, nobody, even one followed before.
    follow(app, ada, cleo)
    answer = app.put(f"/users/{public_id(app, ada)}/block", headers=cleo)
    assert answer.status_code == 204
    assert added(app, ada, public_id=public_id(app, cleo)).status_code == 404


def test_an_address_that_stopped_these_emails_is_refused(
    app: TestClient,
    database: Database,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO email_stops (email_hash, stopped_at) VALUES (%s, %s)",
            (email_hash(ANNA), START),
        )
    answer = added(app, ada, email=ANNA)
    assert answer.status_code == 422
    assert code(answer) == "invalid_request"


def test_adding_contacts_is_limited_per_account(app: TestClient) -> None:
    # The 422 of a stopped address says so: not tried address after address.
    ada = person(app, "ada")
    codes = [
        added(app, ada, email=ANNA).status_code for _ in range(MAX_ADDS_PER_HOUR + 1)
    ]
    assert codes[-1] == 429
    assert 429 not in codes[:MAX_ADDS_PER_HOUR]


def ten_addresses(app: TestClient, ada: Headers, wall: WallClock) -> None:  # noqa: F811
    """MAX_SAVED_CONTACTS addresses, over the days NEW_ADDRESSES_PER_DAY
    allows."""
    for n in range(MAX_SAVED_CONTACTS):
        if n and n % NEW_ADDRESSES_PER_DAY == 0:
            wall.t += timedelta(days=1, minutes=1)
        answer = added(app, ada, email=f"friend{n}@example.com")
        assert answer.status_code == 201, answer.text


def test_at_most_ten_contacts(app: TestClient, wall: WallClock) -> None:  # noqa: F811
    ada = person(app, "ada")
    ten_addresses(app, ada, wall)
    answer = added(app, ada, email="one.more@example.com")
    assert answer.status_code == 422


def stop(database: Database, address: str) -> None:  # noqa: F811
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO email_stops (email_hash, stopped_at) VALUES (%s, %s)",
            (email_hash(address), START),
        )


def test_without_room_a_stopped_address_says_only_there_is_no_room(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    ten_addresses(app, ada, wall)
    stop(database, "stopped@example.com")
    stopped = added(app, ada, email="stopped@example.com")
    other = added(app, ada, email="other@example.com")
    assert stopped.status_code == other.status_code == 422
    assert stopped.json() == other.json()


def test_each_new_address_costs_a_slot_of_the_day_stopped_or_not(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    stop(database, "stopped@example.com")
    assert added(app, ada, email="stopped@example.com").status_code == 422
    for n in range(NEW_ADDRESSES_PER_DAY - 1):
        assert added(app, ada, email=f"friend{n}@example.com").status_code == 201
    late = added(app, ada, email="late@example.com")
    assert late.status_code == 429
    assert code(late) == "too_many_requests"
    # The stopped address again: still a slot, still no answer.
    assert added(app, ada, email="stopped@example.com").status_code == 429
    # One already saved costs nothing.
    assert added(app, ada, email="friend0@example.com").status_code == 200
    wall.t += timedelta(days=1, minutes=1)
    assert added(app, ada, email="late@example.com").status_code == 201


# --- Arming ---


def test_a_check_in_needs_a_share_with_a_map_and_a_time_in_its_life(
    app: TestClient,
) -> None:
    ada = person(app, "ada")
    phone(app, ada, "ada", "it")
    contact = added(app, ada, email=ANNA).json()["id"]
    pool = share(app, ada, activity="swimming", pool_length_m=25)
    assert armed(app, ada, pool, [contact]).status_code == 422
    gym = share(app, ada, activity="gym")
    assert armed(app, ada, gym, [contact]).status_code == 422
    live = share(app, ada)
    late = {
        "back_by": (START - MINUTE).isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact],
    }
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=late, headers=ada)
    assert answer.status_code == 422
    too_far = {**late, "back_by": (START + timedelta(hours=25)).isoformat()}
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=too_far, headers=ada)
    assert answer.status_code == 422
    unknown = armed(app, ada, live, ["5a1e2b3c-4d5e-4f60-8a7b-9c0d1e2f3a4b"])
    assert unknown.status_code == 404
    answer = armed(app, ada, live, [contact])
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert body["state"] == "armed"
    assert body["contacts"] == [
        {"id": "1", "person": None, "email": ANNA, "state": "ok", "told": False}
    ]


def test_only_the_owner_arms_and_reads_its_check_in(app: TestClient) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    live = share(app, ada)
    contact = added(app, bob, email=ANNA).json()["id"]
    assert armed(app, bob, live, [contact]).status_code == 404
    assert app.get(f"/me/live-shares/{live}/checkin", headers=bob).status_code == 404
    assert app.get(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 404


# --- The round ---


def test_moving_before_the_back_by_time_nobody_is_told(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, START + timedelta(minutes=90))
    assert turn(app, database, wall) == 0
    assert checkin(app, ada, live)["state"] == "armed"
    assert expo.sent == []
    assert mailer.letters == []


def test_late_it_asks_then_warns_each_contact_once(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, bob, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    assert turn(app, database, wall) == 1
    state = checkin(app, ada, live)
    assert state["state"] == "asking"
    assert state["reason"] == "late"
    [asked] = told(expo, "ada")
    assert asked["body"] == (
        "Tutto ok? Sono passate le 18:00, l'ora di rientro."
        " Se non rispondi entro 5 minuti avvisiamo i tuoi contatti."
    )
    assert asked["data"] == {"kind": "safety_check", "share_id": live}
    # Its buttons: the category the app declared. No other has any.
    assert asked["categoryId"] == "safety_check"
    assert told(expo, "bob") == []
    # Before ANSWER_WITHIN, nothing more.
    wall.t += ANSWER_WITHIN - MINUTE
    assert turn(app, database, wall) == 0
    wall.t += MINUTE
    assert turn(app, database, wall) == 1
    assert checkin(app, ada, live)["state"] == "alerted"
    [warned] = told(expo, "bob")
    assert warned["body"] == (
        "Controlla come sta ada: ada doveva rientrare entro le 18:00"
        " e non ha ancora chiuso l'attività."
    )
    assert warned["data"] == {"kind": "safety_alert", "share_id": live}
    assert "categoryId" not in warned
    [letter] = mailer.letters
    assert letter.kind == "alert"
    assert letter.emails == (ANNA,)
    assert letter.language == "it"
    assert letter.reason == "late"
    assert letter.time == "18:00"
    assert letter.url is not None
    assert letter.url.startswith("https://getmuw.app/live/#c.")
    # bob may now open the share in the app.
    seen = app.get(f"/live-shares/{live}", headers=bob)
    assert seen.status_code == 200, seen.text
    # Later rounds warn nobody again.
    wall.t += 10 * MINUTE
    assert turn(app, database, wall) == 0
    assert len(told(expo, "bob")) == 1
    assert len(mailer.letters) == 1


def test_still_for_twenty_minutes_it_asks(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, START + 10 * MINUTE)
    stopped_at = wall.t
    # The phone stays where it is, and keeps speaking.
    here = (HOME[0] + 10 * STEP, HOME[1])
    while wall.t < stopped_at + STILL_AFTER - MINUTE:
        wall.t += MINUTE
        at(app, ada, live, wall, here)
    assert turn(app, database, wall) == 0
    wall.t += MINUTE
    at(app, ada, live, wall, here)
    assert turn(app, database, wall) == 1
    state = checkin(app, ada, live)
    assert state["state"] == "asking"
    assert state["reason"] == "still"
    [asked] = told(expo, "ada")
    assert asked["body"].startswith("Tutto ok? Non ti muovi da 20 minuti.")


def test_a_silent_phone_is_still_too(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, bob, live = out(app, wall)
    walking(app, ada, live, wall, START + 10 * MINUTE)
    silent_from = wall.t
    wall.t = silent_from + STILL_AFTER
    assert turn(app, database, wall) == 1
    wall.t += ANSWER_WITHIN
    assert turn(app, database, wall) == 1
    [warned] = told(expo, "bob")
    assert warned["body"] == (
        "Controlla come sta ada: il telefono di ada è fermo, o non manda"
        " segnale, dalle 16:10, e ada non ha risposto a «Tutto ok?»."
    )
    [letter] = mailer.letters
    assert letter.reason == "still"
    assert letter.time == clock_text(silent_from, 60)


def test_i_m_ok_before_the_warning_warns_nobody(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    assert turn(app, database, wall) == 1
    answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert body["state"] == "armed"
    assert body["reason"] is None
    # Late: thirty minutes more from now.
    assert datetime.fromisoformat(body["back_by"]) == wall.t + timedelta(minutes=30)
    walking(app, ada, live, wall, wall.t + ANSWER_WITHIN + MINUTE)
    assert turn(app, database, wall) == 0
    assert told(expo, "bob") == []
    assert mailer.letters == []


def test_plus_thirty_minutes_moves_the_back_by_time(
    app: TestClient, wall: WallClock  # noqa: F811
) -> None:
    ada, _, live = out(app, wall)
    answer = app.post(
        f"/me/live-shares/{live}/checkin/ok", json={"extend_min": 30}, headers=ada
    )
    assert answer.status_code == 200
    assert datetime.fromisoformat(answer.json()["back_by"]) == BACK_BY + timedelta(
        minutes=30
    )


def test_i_m_ok_after_the_warning_tells_the_contacts(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    wall.t += 10 * MINUTE
    answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert answer.json()["state"] == "ok"
    ok = told(expo, "bob")[-1]
    assert ok["body"] == "ada sta bene: ha risposto «Sto bene» alle 18:15."
    assert ok["data"] == {"kind": "safety_ok", "share_id": live}
    # The letter is the round's.
    assert [letter.kind for letter in mailer.letters] == ["alert"]
    turn(app, database, wall)
    assert [letter.kind for letter in mailer.letters] == ["alert", "ok"]
    # The page says so.
    token = alert_token(mailer.letters)
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["alert"]["ok_at"] is not None
    # Twice, told once.
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert len([m for m in told(expo, "bob") if m["data"]["kind"] == "safety_ok"]) == 1


def test_arrived_or_the_end_of_the_share_ends_it(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    assert checkin(app, ada, live)["state"] == "ended"
    wall.t = BACK_BY + STILL_AFTER
    assert turn(app, database, wall) == 0
    assert expo.sent == []
    # Another share, finished before its time.
    _, _, other = out_again(app, ada, wall)
    at(app, ada, other, wall, HOME, state="finished")
    assert turn(app, database, wall) == 1
    assert checkin(app, ada, other)["state"] == "ended"
    assert expo.sent == []


def out_again(
    app: TestClient,
    ada: Headers,
    wall: WallClock,  # noqa: F811
) -> tuple[Headers, None, str]:
    [contact, *_] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    body = {
        "back_by": (wall.t + timedelta(hours=1)).isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert answer.status_code == 200, answer.text
    return ada, None, live


def test_a_contact_blocked_since_or_an_address_stopped_is_not_warned(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, bob, live = out(app, wall)
    assert (
        app.put(f"/users/{public_id(app, ada)}/block", headers=bob).status_code == 204
    )
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO email_stops (email_hash, stopped_at) VALUES (%s, %s)",
            (email_hash(ANNA), START),
        )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    assert turn(app, database, wall) == 1
    assert told(expo, "bob") == []
    assert mailer.letters == []


def test_without_a_mailer_the_people_are_still_warned(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    # The emails turned off after anna was saved.
    app.app.state.safety_mailer = None  # type: ignore[attr-defined]
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    assert turn(app, database, wall) == 1
    assert len(told(expo, "bob")) == 1
    # anna was not: tried again, and bob's phone rings once.
    assert told_flags(app, ada, live) == [True, False]
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert len(told(expo, "bob")) == 1


def test_part_a1_sends_no_email(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # The app as it is built has no mailer: only part A2 sets one, behind
    # "safety" in SHAPEROUTE_EMAIL_ROUNDS. Until then no letter leaves.
    built = api(database, wall)
    assert built.app.state.safety_mailer is None  # type: ignore[attr-defined]


def test_a_check_in_warned_cannot_be_armed_again(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    [contact, *_] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    body = {
        "back_by": (wall.t + timedelta(hours=1)).isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert answer.status_code == 409


# --- The contacts' page ---


def test_the_contacts_page_shows_the_share_and_why_and_no_more(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    token = alert_token(mailer.letters)
    answer = app.get("/live/checkin", params={"t": token})
    assert answer.status_code == 200, answer.text
    assert answer.headers["access-control-allow-origin"] == "https://getmuw.app"
    assert answer.headers["cache-control"] == "no-store"
    body = answer.json()
    assert body["live"]["status"] == "live"
    assert body["live"]["points"]
    assert body["alert"]["username"] == "ada"
    assert body["alert"]["reason"] == "late"
    # No contact, no address.
    assert "@" not in answer.text
    assert "bob" not in answer.text
    # As GET /live shows it, the token of the warning opens nothing else.
    assert app.get("/live", params={"t": token}).json()["status"] == "expired"
    unknown = app.get("/live/checkin", params={"t": "A" * 22}).json()
    assert unknown["live"]["status"] == "expired"
    assert unknown["alert"] is None
    assert app.get("/live/checkin", params={"t": "bad"}).json()["alert"] is None
    # ALERT_LINK_LIFE after the warning (part A3b: only the contacts keep
    # it), nothing.
    wall.t += ALERT_LINK_LIFE
    assert app.get("/live/checkin", params={"t": token}).json()["alert"] is None


def test_the_contacts_page_needs_no_key(app: TestClient) -> None:
    from shaperoute_api.access import OPEN_PATHS

    assert "/live/checkin" in OPEN_PATHS


# --- What the safety read of #2231 found (F1–F9) ---


def warned(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> tuple[Headers, Headers, str]:
    """out(), late, asked, and the contacts warned."""
    ada, bob, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    assert turn(app, database, wall) == 1
    return ada, bob, live


def share_row(database: Database, live: str) -> dict[str, Any]:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT expires_at, (SELECT count(*) FROM live_share_recipients r"
            " WHERE r.share_id = s.id) AS recipients"
            " FROM live_shares s WHERE id = %s",
            (live,),
        ).fetchone()
    assert row is not None
    return dict(row)


def test_i_m_ok_closes_the_contacts_link(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, bob, live = out(app, wall)
    before = share_row(database, live)["expires_at"]
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    warned_row = share_row(database, live)
    # Part A3b: the warning leaves the share's end alone.
    assert warned_row["expires_at"] == before
    assert warned_row["recipients"] == 1
    token = alert_token(mailer.letters)
    assert app.get("/live/checkin", params={"t": token}).json()["live"]["points"]
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    # The page: why and when, no position.
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["alert"]["ok_at"] is not None
    assert page["alert"]["ok_by"] == "ok"
    assert page["live"]["points"] == []
    assert page["live"]["status"] == "stopped"
    # The share ends when it would have, and bob no longer has it.
    after = share_row(database, live)
    assert after["expires_at"] == before
    assert after["recipients"] == 0


def test_i_ve_arrived_after_a_warning_closes_the_link_too(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    before = share_row(database, live)["expires_at"]
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    token = alert_token(mailer.letters)
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["live"]["points"] == []
    assert page["alert"]["ok_by"] == "arrived"
    after = share_row(database, live)
    assert after["expires_at"] == before
    assert after["recipients"] == 0


def test_a_share_ended_after_a_warning_shows_no_more_position(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, _, live = warned(app, database, wall)
    token = alert_token(mailer.letters)
    before = share_row(database, live)
    # Finished, no «I'm OK»: the round closes the link.
    wall.t += MINUTE
    at(app, ada, live, wall, HOME, state="finished")
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["live"] == {**page["live"], "status": "finished", "points": []}
    assert page["live"]["finished_at"] is not None
    assert page["alert"]["ok_at"] is None
    assert turn(app, database, wall) == 1
    assert checkin(app, ada, live)["state"] == "ended"
    after = share_row(database, live)
    assert after["expires_at"] < before["expires_at"]
    assert after["recipients"] == 0
    # Stopped: only a status.
    assert app.delete(f"/me/live-shares/{live}", headers=ada).status_code == 204
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["alert"] is None
    assert page["live"]["points"] == []


def test_a_warned_check_in_cannot_be_armed_again_after_i_ve_arrived(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, _, live = warned(app, database, wall)
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    [contact, *_] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    body = {
        "back_by": (wall.t + timedelta(hours=1)).isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert answer.status_code == 409


def stale_row(database: Database, live: str) -> Any:  # noqa: F811
    """The row as the round reads it, before what happens next."""
    with database.connect() as conn:
        return conn.execute(
            "SELECT c.share_id, c.back_by, c.utc_offset_min, c.language, c.state,"
            " c.reason, c.quiet_from, c.still_since, c.asked_at, c.alerted_at,"
            " c.ok_at, c.alert_sent_at, c.updated_at, s.user_id, s.activity,"
            " s.created_at, s.expires_at, s.finished_at, s.stopped_at, s.paused"
            " FROM safety_checkins c JOIN live_shares s ON s.id = c.share_id"
            " WHERE c.share_id = %s",
            (live,),
        ).fetchone()


def checkins_of(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> SafetyCheckins:
    state = app.app.state  # type: ignore[attr-defined]
    return SafetyCheckins(
        database,
        wall,
        pusher=lambda: state.pusher,
        mailer=lambda: state.safety_mailer,
        link_secret=lambda: getattr(state, "safety_link_secret", None),
    )


def test_no_warning_for_a_share_stopped_since_the_round_read_it(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    row = stale_row(database, live)
    assert row["state"] == "asking"
    assert app.delete(f"/me/live-shares/{live}", headers=ada).status_code == 204
    checkins_of(app, database, wall)._alert(row, wall.t)
    assert told(expo, "bob") == []
    assert mailer.letters == []
    with database.connect() as conn:
        state = conn.execute(
            "SELECT state, alerted_at FROM safety_checkins WHERE share_id = %s",
            (live,),
        ).fetchone()
    assert state is not None
    assert state["alerted_at"] is None


def test_no_are_you_ok_with_the_old_time_after_plus_thirty(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY - MINUTE)
    row = stale_row(database, live)
    answer = app.post(
        f"/me/live-shares/{live}/checkin/ok", json={"extend_min": 30}, headers=ada
    )
    assert answer.status_code == 200, answer.text
    wall.t = BACK_BY
    assert checkins_of(app, database, wall)._ask(row, wall.t) is False
    assert told(expo, "ada") == []
    assert checkin(app, ada, live)["state"] == "armed"


def test_the_contacts_list_shows_nobody_kept_apart(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = out(app, wall)
    assert (
        app.put(f"/users/{public_id(app, ada)}/block", headers=bob).status_code == 204
    )
    contacts = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert [c["email"] for c in contacts] == [ANNA]
    assert "bob" not in str(checkin(app, ada, live))
    assert [c["email"] for c in checkin(app, ada, live)["contacts"]] == [ANNA]


class Flaky:
    """Expo that does not answer the first warning, as on a network error."""

    def __init__(self, expo: FakeExpo) -> None:
        self.expo = expo
        self.failed = False

    def __call__(self, call: Any) -> Any:
        if b"safety_alert" in (call.body or b"") and not self.failed:
            self.failed = True
            raise OSError("no network")
        return self.expo(call)


def test_a_warning_that_did_not_leave_is_sent_again(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = out(app, wall)
    state.pusher = Pusher(
        database,
        Expo(send=Flaky(expo)),
        run=lambda task: task(),
        later=lambda *_: None,
    )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    assert [m["data"]["kind"] for m in told(expo, "bob")] == []
    # Not yet: the first try may still be under way.
    wall.t += MINUTE
    assert turn(app, database, wall) == 0
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert [m["data"]["kind"] for m in told(expo, "bob")] == ["safety_alert"]
    # The letter left the first time: not again.
    assert [letter.kind for letter in mailer.letters] == ["alert"]
    # Sent: not again.
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 0
    assert len(told(expo, "bob")) == 1


def test_a_chat_that_failed_is_written_again_and_a_push_sent_once(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[str] = []
    real = safety_checkins.LiveShares.send

    def send(self: Any, *args: Any, **kwargs: Any) -> Any:
        calls.append("chat")
        if len(calls) == 1:
            raise RuntimeError("the chat failed")
        return real(self, *args, **kwargs)

    monkeypatch.setattr(safety_checkins.LiveShares, "send", send)
    ada, _, live = warned(app, database, wall)
    assert len(told(expo, "bob")) == 1
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert calls == ["chat", "chat"]
    # bob's push had left: not again.
    assert len(told(expo, "bob")) == 1
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 0


def test_i_m_ok_while_the_chat_is_written_takes_the_share_back(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob, live = out(app, wall)
    real = safety_checkins.LiveShares.send

    def send(self: Any, *args: Any, **kwargs: Any) -> Any:
        # «I'm OK» lands just as the warning's chat is written.
        answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
        assert answer.json()["state"] == "ok"
        return real(self, *args, **kwargs)

    monkeypatch.setattr(safety_checkins.LiveShares, "send", send)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    # bob does not keep the share, and the last word is «ada is OK».
    assert share_row(database, live)["recipients"] == 0
    assert [m["data"]["kind"] for m in told(expo, "bob")] == ["safety_ok"]


def test_i_m_ok_between_two_contacts_stops_the_warning(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    cleo = person(app, "cleo")
    for other in (bob, cleo):
        follow(app, ada, other)
        follow(app, other, ada)
    phone(app, ada, "ada", "it")
    phone(app, bob, "bob", "it")
    phone(app, cleo, "cleo", "it")
    contacts = [
        added(app, ada, public_id=public_id(app, bob)).json()["id"],
        added(app, ada, public_id=public_id(app, cleo)).json()["id"],
        added(app, ada, email=ANNA).json()["id"],
    ]
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    assert armed(app, ada, live, contacts).status_code == 200
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    real = pusher.deliver

    def deliver(event: Any, **kwargs: Any) -> bool:
        left: bool = real(event, **kwargs)
        if event.kind == "safety_alert" and event.recipient_id is not None:
            # Expo was slow for bob: «I'm OK» came before cleo's turn.
            answer = app.post(
                f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada
            )
            assert answer.status_code == 200, answer.text
        return left

    monkeypatch.setattr(pusher, "deliver", deliver)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert [m["data"]["kind"] for m in told(expo, "bob")] == [
        "safety_alert",
        "safety_ok",
    ]
    assert "safety_alert" not in [m["data"]["kind"] for m in told(expo, "cleo")]
    assert "alert" not in [letter.kind for letter in mailer.letters]
    assert share_row(database, live)["recipients"] == 0


def test_i_m_ok_after_the_push_sends_no_letter(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # One contact in the app, one by address: «I'm OK» right after bob's
    # push, before the letter (the re-read before the letter).
    ada, _, live = out(app, wall)
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    real = pusher.deliver

    def deliver(event: Any, **kwargs: Any) -> bool:
        left: bool = real(event, **kwargs)
        if event.kind == "safety_alert":
            answer = app.post(
                f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada
            )
            assert answer.status_code == 200, answer.text
        return left

    monkeypatch.setattr(pusher, "deliver", deliver)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert "alert" not in [letter.kind for letter in mailer.letters]
    assert [m["data"]["kind"] for m in told(expo, "bob")] == [
        "safety_alert",
        "safety_ok",
    ]


def test_a_share_ended_between_two_contacts_stops_the_warning(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    cleo = person(app, "cleo")
    for other in (bob, cleo):
        follow(app, ada, other)
        follow(app, other, ada)
    phone(app, ada, "ada", "it")
    phone(app, bob, "bob", "it")
    phone(app, cleo, "cleo", "it")
    contacts = [
        added(app, ada, public_id=public_id(app, bob)).json()["id"],
        added(app, ada, public_id=public_id(app, cleo)).json()["id"],
        added(app, ada, email=ANNA).json()["id"],
    ]
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    assert armed(app, ada, live, contacts).status_code == 200
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    real = pusher.deliver

    def deliver(event: Any, **kwargs: Any) -> bool:
        left: bool = real(event, **kwargs)
        if event.kind == "safety_alert":
            # The share stopped while Expo was slow for bob.
            assert app.delete(f"/me/live-shares/{live}", headers=ada).status_code == 204
        return left

    monkeypatch.setattr(pusher, "deliver", deliver)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert [m["data"]["kind"] for m in told(expo, "bob")] == ["safety_alert"]
    assert told(expo, "cleo") == []
    assert mailer.letters == []
    # The next round closes it.
    assert turn(app, database, wall) == 1
    assert checkin(app, ada, live)["state"] == "ended"


def token_hash_of(database: Database, live: str) -> bytes:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT alert_token_hash FROM safety_checkins WHERE share_id = %s",
            (live,),
        ).fetchone()
    assert row is not None
    return bytes(row["alert_token_hash"])


def test_once_the_letter_left_its_link_keeps_working(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = out(app, wall)
    state.pusher = Pusher(
        database,
        Expo(send=Flaky(expo)),
        run=lambda task: task(),
        later=lambda *_: None,
    )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    # bob's push did not leave, the letter did.
    token = alert_token(mailer.letters)
    before = token_hash_of(database, live)
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert [m["data"]["kind"] for m in told(expo, "bob")] == ["safety_alert"]
    assert token_hash_of(database, live) == before
    page = app.get("/live/checkin", params={"t": token}).json()
    assert page["alert"] is not None
    assert page["live"]["points"]


def ours(caplog: pytest.LogCaptureFixture, level: str) -> list[logging.LogRecord]:
    """The records of the check-ins' own logger: another module's round may
    log in the same test (a data copy's round after its pool closed)."""
    return [
        r
        for r in caplog.records
        if r.name == "shaperoute_api.safety_checkins" and r.levelname == level
    ]


def test_a_warning_that_never_leaves_is_logged_at_the_last_try(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    caplog: pytest.LogCaptureFixture,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = out(app, wall)

    def nobody(call: Any) -> Any:
        if b"safety_alert" in (call.body or b""):
            raise OSError("no network")
        return expo(call)

    state.pusher = Pusher(
        database, Expo(send=nobody), run=lambda task: task(), later=lambda *_: None
    )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    with caplog.at_level("ERROR", logger="shaperoute_api.safety_checkins"):
        turn(app, database, wall)
        for _ in range(MAX_ALERT_TRIES - 1):
            assert not ours(caplog, "ERROR")
            wall.t += RESEND_AFTER
            assert turn(app, database, wall) == 1
        errors = ours(caplog, "ERROR")
        assert [r.getMessage() for r in errors] == [
            f"safety check-ins: a warning did not leave after {MAX_ALERT_TRIES} tries"
            f" (share {live})"
        ]
        # No more tries.
        wall.t += RESEND_AFTER
        assert turn(app, database, wall) == 0


def test_switched_off_nothing_is_there(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Off until the user says yes (tasks/TASK-597.md, questions for part C).
    assert safety_checkins.SWITCHED_ON is False
    client = api(database, wall)
    ada = person(client, "ada")
    assert client.get("/me/safety-contacts", headers=ada).status_code == 404
    body = {"back_by": BACK_BY.isoformat(), "utc_offset_min": 60}
    answer = client.put("/me/live-shares/x/checkin", json=body, headers=ada)
    assert answer.status_code in (404, 405)
    page = client.get("/live/checkin", params={"t": "A" * 22})
    assert page.status_code == 200
    assert page.json() == {
        "live": {**page.json()["live"], "status": "expired", "points": []},
        "alert": None,
    }
    assert page.headers["cache-control"] == "no-store"
    assert not hasattr(client.app.state, "safety_round")  # type: ignore[attr-defined]


def test_arming_is_limited_per_account(
    app: TestClient,
    wall: WallClock,  # noqa: F811
) -> None:
    ada, _, live = out(app, wall)
    [contact, *_] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    body = {
        "back_by": BACK_BY.isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    codes = [
        arm_put(
            app, f"/me/live-shares/{live}/checkin", json=body, headers=ada
        ).status_code
        for _ in range(12)
    ]
    assert 429 in codes


# --- Before the switch goes on (part A3) ---


def expires_of(database: Database, live: str) -> datetime:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT expires_at FROM live_shares WHERE id = %s", (live,)
        ).fetchone()
    assert row is not None
    expires: datetime = row["expires_at"]
    return expires


def test_arming_needs_the_owner_s_notifications(
    app: TestClient,
    database: Database,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    contact = added(app, ada, email=ANNA).json()["id"]
    live = share(app, ada)
    # No phone with push: «Are you OK?» could not be asked.
    answer = armed(app, ada, live, [contact])
    assert answer.status_code == 422
    assert "notifications" in answer.json()["error"]["message"]
    phone(app, ada, "ada", "it")
    assert armed(app, ada, live, [contact]).status_code == 200
    with database.connect() as conn:
        conn.execute("UPDATE users SET notify_push = false WHERE username = 'ada'")
    assert armed(app, ada, live, [contact]).status_code == 422


def test_are_you_ok_that_did_not_leave_is_asked_again_then_all_the_same(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    # The phone's token went away after arming.
    with database.connect() as conn:
        conn.execute(
            "DELETE FROM push_tokens WHERE user_id ="
            " (SELECT id FROM users WHERE username = 'ada')"
        )
    walking(app, ada, live, wall, BACK_BY)
    for _ in range(MAX_ASK_TRIES - 1):
        turn(app, database, wall)
        assert checkin(app, ada, live)["state"] == "armed"
        wall.t += MINUTE
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "asking"
    asked = checkin(app, ada, live)["asked_at"]
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    assert len(told(expo, "bob")) == 1
    assert asked is not None


def test_a_court_sport_is_never_still(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada = person(app, "ada")
    phone(app, ada, "ada", "it")
    contact = added(app, ada, email=ANNA).json()["id"]
    live = share(app, ada, activity="tennis")
    at(app, ada, live, wall, HOME)
    assert armed(app, ada, live, [contact]).status_code == 200
    # On the court, within a few metres, for half an hour.
    while wall.t < START + STILL_AFTER + 10 * MINUTE:
        wall.t += MINUTE
        at(app, ada, live, wall, HOME)
        turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "armed"
    assert told(expo, "ada") == []


def test_the_court_sports_are_in_the_registry() -> None:
    assert NO_STILL_ACTIVITIES <= set(SPORTS_BY_ACTIVITY)
    assert {"gym", "stretching", "yoga"} <= NO_MAP_ACTIVITIES


def test_the_back_by_time_leaves_room_before_the_end(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    phone(app, ada, "ada", "it")
    contact = added(app, ada, email=ANNA).json()["id"]
    live = share(app, ada)
    end = expires_of(database, live)
    body = {"utc_offset_min": 60, "language": "it", "contacts": [contact]}
    tight = {**body, "back_by": (end - 5 * MINUTE).isoformat()}
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=tight, headers=ada)
    assert answer.status_code == 422
    room = {**body, "back_by": (end - 10 * MINUTE).isoformat()}
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=room, headers=ada)
    assert answer.status_code == 200, answer.text


def test_a_share_that_expired_past_the_time_still_warns(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY)
    # The rounds stalled until the share had expired.
    with database.connect() as conn:
        conn.execute(
            "UPDATE live_shares SET expires_at = %s WHERE id = %s",
            (BACK_BY + MINUTE, live),
        )
    wall.t = BACK_BY + 2 * MINUTE
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "asking"
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    assert len(told(expo, "bob")) == 1
    # Part A3b: still expired for everyone; bob, warned, sees it.
    assert expires_of(database, live) == BACK_BY + MINUTE
    assert sees_points(app, bob, live)
    # Review of #2398 (B1): the warning is all sent, its chat skipped.
    assert warning_sent(database, live)


def test_no_address_while_the_emails_are_off(app: TestClient) -> None:
    app.app.state.safety_mailer = None  # type: ignore[attr-defined]
    ada = person(app, "ada")
    answer = added(app, ada, email=ANNA)
    assert answer.status_code == 422
    assert app.get("/me/safety-contacts", headers=ada).json() == {"contacts": []}


def test_only_plain_addresses(app: TestClient) -> None:
    ada = person(app, "ada")
    for wrong in ("annà@example.com", "anna@exämple.com", "anna@example"):
        assert added(app, ada, email=wrong).status_code == 422
    assert added(app, ada, email="Anna.Rossi+run@Example.com").status_code == 201


def test_a_contact_that_stopped_shows_it_and_cannot_be_chosen(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(app, "ada")
    phone(app, ada, "ada", "it")
    contact = added(app, ada, email=ANNA).json()["id"]
    # Stopped later, from another «+tag» of the same mailbox.
    stop(database, ANNA.replace("@", "+news@"))
    [saved] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert saved["state"] == "stopped"
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    answer = armed(app, ada, live, [contact])
    assert answer.status_code == 422
    assert "choose another" in answer.json()["error"]["message"]
    # And a «+tag» of it is the same contact, still stopped.
    again = added(app, ada, email=ANNA.replace("@", "+2@"))
    assert again.status_code == 200
    assert again.json()["id"] == contact
    assert again.json()["state"] == "stopped"


def test_two_processes_send_a_warning_once(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = out(app, wall)
    state.pusher = Pusher(
        database, Expo(send=Flaky(expo)), run=lambda task: task(), later=lambda *_: None
    )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    seen = stale_row(database, live)["updated_at"]
    wall.t += RESEND_AFTER
    # One process takes the try; the other, with what it read, gets none.
    first = checkins_of(app, database, wall)._send_alert(UUID(live), wall.t, seen)
    second = checkins_of(app, database, wall)._send_alert(UUID(live), wall.t, seen)
    assert (first, second) == (True, False)
    assert len(told(expo, "bob")) == 1


def test_the_letter_keeps_the_last_point_of_the_warning(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = out(app, wall)
    state.pusher = Pusher(
        database, Expo(send=Flaky(expo)), run=lambda task: task(), later=lambda *_: None
    )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)

    def kept() -> Any:
        with database.connect() as conn:
            row = conn.execute(
                "SELECT alert_last_at, alerted_at FROM safety_checkins"
                " WHERE share_id = %s",
                (live,),
            ).fetchone()
        assert row is not None
        return row

    first = kept()
    # A phone back online sends older points, before the warning.
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO live_share_points (share_id, lat, lon, at)"
            " VALUES (%s, %s, %s, %s)",
            (live, HOME[0], HOME[1], first["alerted_at"] - timedelta(seconds=5)),
        )
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kept()["alert_last_at"] == first["alert_last_at"]


def test_all_clear_after_the_round_ended_a_warned_check_in(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = warned(app, database, wall)
    wall.t += MINUTE
    at(app, ada, live, wall, HOME, state="finished")
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "ended"
    # «I'm OK» a minute later: the contacts are told all the same.
    wall.t += MINUTE
    assert (
        app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada).status_code
        == 200
    )
    assert [m["data"]["kind"] for m in told(expo, "bob")] == [
        "safety_alert",
        "safety_ok",
    ]
    turn(app, database, wall)
    assert [letter.kind for letter in mailer.letters] == ["alert", "ok"]
    # Once.
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    turn(app, database, wall)
    assert [letter.kind for letter in mailer.letters] == ["alert", "ok"]


def test_a_hidden_contact_is_neither_listed_nor_warned(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = out(app, wall)
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = %s WHERE username = 'bob'", (START,))
    people = [c for c in app.get("/me/safety-contacts", headers=ada).json()["contacts"]]
    assert all(c["person"] is None for c in people)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert told(expo, "bob") == []


def test_the_warning_leaves_the_share_s_end_alone(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Part A3b (the user's answer 6 of 2026-12-12): the 24 hours are the
    # contacts' only, the share ends for everyone else when it would have.
    ada, _, live = out(app, wall)
    before = expires_of(database, live)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    assert expires_of(database, live) == before


def test_one_mailbox_is_one_contact(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Review of #2302 (1): anna@… and anna+run@… are one contact, and a
    # check-in writes to one mailbox once even if it was saved twice.
    ada = person(app, "ada")
    phone(app, ada, "ada", "it")
    first = added(app, ada, email=ANNA)
    again = added(app, ada, email=ANNA.replace("@", "+run@"))
    assert first.status_code == 201
    assert again.status_code == 200
    assert again.json()["id"] == first.json()["id"]
    gmail = added(app, ada, email="anna.rossi@gmail.com")
    assert added(app, ada, email="annarossi@googlemail.com").json()["id"] == (
        gmail.json()["id"]
    )
    # Two rows of one mailbox, as saved before this part.
    with database.connect() as conn:
        twin = conn.execute(
            "INSERT INTO safety_contacts (owner_id, email, created_at)"
            " SELECT id, %s, now() FROM users WHERE username = 'ada' RETURNING id",
            (ANNA.replace("@", "+old@"),),
        ).fetchone()
    assert twin is not None
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    answer = armed(app, ada, live, [first.json()["id"], str(twin["id"])])
    assert answer.status_code == 200, answer.text
    assert [c["email"] for c in answer.json()["contacts"]] == [ANNA]


# --- A contact accepts once (part A4) ---


def requests_of(app: TestClient, who: Headers) -> list[dict[str, Any]]:
    answer = app.get("/me/safety-requests", headers=who)
    assert answer.status_code == 200, answer.text
    found: list[dict[str, Any]] = answer.json()["requests"]
    return found


def test_a_person_is_asked_and_can_be_chosen_only_after_saying_yes(
    app: TestClient,
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    phone(app, ada, "ada", "it")
    phone(app, bob, "bob", "it")
    contact = added(app, ada, public_id=public_id(app, bob)).json()
    assert contact["state"] == "pending"
    [asked] = told(expo, "bob", requests=True)
    assert asked["data"] == {"kind": "safety_request"}
    assert asked["body"] == "ada ti chiede di fare da contatto di sicurezza"
    [request] = requests_of(app, bob)
    assert request["person"]["username"] == "ada"
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    body = {
        "back_by": BACK_BY.isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    pending = app.put(f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert pending.status_code == 422
    assert "not accepted" in pending.json()["error"]["message"]
    url = f"/me/safety-requests/{request['id']}/accept"
    assert app.post(url, headers=bob).status_code == 204
    assert app.post(url, headers=bob).status_code == 204
    assert requests_of(app, bob) == []
    [saved] = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert saved["state"] == "ok"
    answer = app.put(f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert answer.status_code == 200, answer.text
    # Nobody else answers for bob.
    assert app.post(url.replace("accept", "decline"), headers=ada).status_code == 404


def test_a_declined_person_reads_as_waiting(
    app: TestClient,
    expo: FakeExpo,
) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    phone(app, ada, "ada", "it")
    phone(app, bob, "bob", "it")
    contact = added(app, ada, public_id=public_id(app, bob)).json()
    [request] = requests_of(app, bob)
    decline = f"/me/safety-requests/{request['id']}/decline"
    assert app.post(decline, headers=bob).status_code == 204
    # Answered: no accepting it after.
    accept = decline.replace("decline", "accept")
    assert app.post(accept, headers=bob).status_code == 404
    # Nothing tells ada (condition 3 of the go for A4): bob reads as one who
    # has not answered, in the list and when chosen (part A5).
    assert told(expo, "ada") == []
    listed = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    assert listed == [contact]
    live = share(app, ada)
    body = {
        "back_by": BACK_BY.isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    chosen = app.put(f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert chosen.status_code == 422
    assert "not accepted" in chosen.json()["error"]["message"]
    # Asking again asks nobody: the same contact, still waiting to ada.
    again = added(app, ada, public_id=public_id(app, bob))
    assert again.status_code == 200
    assert again.json()["id"] == contact["id"]
    assert again.json()["state"] == "pending"
    assert len(told(expo, "bob", requests=True)) == 1
    assert requests_of(app, bob) == []
    # Removed, it is gone for ada as any other, once; added again, it is new
    # and waiting; bob is not asked again.
    url = f"/me/safety-contacts/{contact['id']}"
    assert app.delete(url, headers=ada).status_code == 204
    assert app.delete(url, headers=ada).status_code == 404
    assert app.get("/me/safety-contacts", headers=ada).json() == {"contacts": []}
    back = added(app, ada, public_id=public_id(app, bob))
    assert back.status_code == 201
    assert back.json()["state"] == "pending"
    # A new id, as anybody removed and added again gets.
    assert back.json()["id"] != contact["id"]
    assert app.get("/me/safety-contacts", headers=ada).json()["contacts"] == [
        back.json()
    ]
    assert len(told(expo, "bob", requests=True)) == 1
    assert requests_of(app, bob) == []


def test_a_no_cannot_be_told_from_a_wait(app: TestClient) -> None:
    """The same steps with who declined and who never answered: the same
    answers, but the id and the person."""
    ada, bob, eve = (person(app, name) for name in ("ada", "bob", "eve"))
    for other in (bob, eve):
        follow(app, ada, other)

    def steps(other: dict[str, str], declines: bool) -> list[Any]:
        seen: list[Any] = []
        ids: list[str] = []

        def add() -> None:
            answer = added(app, ada, public_id=public_id(app, other))
            body = answer.json()
            ids.append(body["id"])
            seen.append((answer.status_code, body["state"], sorted(body)))

        add()
        if declines:
            [request] = requests_of(app, other)
            path = f"/me/safety-requests/{request['id']}/decline"
            assert app.post(path, headers=other).status_code == 204
        add()
        for _ in range(2):
            url = f"/me/safety-contacts/{ids[-1]}"
            seen.append(app.delete(url, headers=ada).status_code)
            seen.append(app.get("/me/safety-contacts", headers=ada).json())
            add()
        # Which of the ids are the same is part of what ada sees.
        seen.append([ids.index(i) for i in ids])
        url = f"/me/safety-contacts/{ids[-1]}"
        seen.append(app.delete(url, headers=ada).status_code)
        return seen

    assert steps(bob, declines=True) == steps(eve, declines=False)


def test_the_answer_to_ada_does_not_wait_for_the_request(
    app: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The bell and the push of a request go after the answer: who declined
    has none, and the time would tell."""
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    phone(app, bob, "bob", "it")
    later: list[Any] = []
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    monkeypatch.setattr(pusher, "run", later.append)
    assert added(app, ada, public_id=public_id(app, bob)).status_code == 201
    assert len(later) == 1


def test_only_who_declined_can_be_kept_unseen(
    app: TestClient, database: Database  # noqa: F811
) -> None:
    """What makes going back to the code before part A5 safe (0140)."""
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    assert added(app, ada, public_id=public_id(app, bob)).status_code == 201
    with pytest.raises(psycopg.errors.CheckViolation), database.connect() as conn:
        conn.execute("UPDATE safety_contacts SET removed_at = created_at")


def test_a_pending_contact_is_never_warned(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    # Whatever a check-in's copy says: only a contact who said yes.
    with database.connect() as conn:
        conn.execute("UPDATE safety_contacts SET accepted_at = NULL")
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert [m for m in told(expo, "bob") if m["data"]["kind"] == "safety_alert"] == []
    assert all(letter.emails == () for letter in mailer.letters)


def told_elsewhere(
    app: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    """Another check-in of ada's that already warned anna."""
    ada = app.app.state.ada  # type: ignore[attr-defined]
    [contact] = [
        c
        for c in app.get("/me/safety-contacts", headers=ada).json()["contacts"]
        if c["email"] == ANNA
    ]
    other = share_after(app, ada)
    at(app, ada, other, wall, HOME)
    assert armed(app, ada, other, [contact["id"]]).status_code == 200
    with database.connect() as conn:
        conn.execute(
            "UPDATE safety_checkin_contacts SET told_at = %s"
            " WHERE share_id = %s AND email = %s",
            (wall.t, other, ANNA),
        )


def late_with_all(
    app: TestClient,
    ada: Headers,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> str:
    """A new share of ada's with all her contacts, late and warned."""
    live = share_after(app, ada)
    at(app, ada, live, wall, HOME)
    contacts = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    body = {
        "back_by": (wall.t + 30 * MINUTE).isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [c["id"] for c in contacts],
    }
    answer = arm_put(app, f"/me/live-shares/{live}/checkin", json=body, headers=ada)
    assert answer.status_code == 200, answer.text
    walking(app, ada, live, wall, wall.t + 30 * MINUTE)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    return live


def test_three_warnings_a_day_per_mailbox_and_the_all_clear_still_goes(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, _ = out(app, wall)
    app.app.state.ada = ada  # type: ignore[attr-defined]
    for _ in range(MAX_WARNINGS_PER_ADDRESS - 1):
        told_elsewhere(app, database, wall)
    # The one before is stopped first (share_after): out()'s too.
    live = late_with_all(app, ada, database, wall)
    # The third of the day: anna is written to.
    [alert] = [letter for letter in mailer.letters if letter.kind == "alert"]
    assert alert.emails == (ANNA,)
    # «I'm OK»: «… is OK» goes to her though the day's warnings are used.
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    turn(app, database, wall)
    assert [letter.emails for letter in mailer.letters if letter.kind == "ok"] == [
        (ANNA,)
    ]
    # A fourth warning that day: not to her; bob still.
    late_with_all(app, ada, database, wall)
    alerts = [letter for letter in mailer.letters if letter.kind == "alert"]
    assert len(alerts) == 1
    assert (
        len([m for m in told(expo, "bob") if m["data"]["kind"] == "safety_alert"]) == 2
    )


def test_i_ve_arrived_after_a_warning_has_its_own_text(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = warned(app, database, wall)
    wall.t += 10 * MINUTE
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    last = told(expo, "bob")[-1]
    assert last["body"] == "ada è al sicuro: ha chiuso l'attività alle 18:15."
    turn(app, database, wall)
    [ok] = [letter for letter in mailer.letters if letter.kind == "ok"]
    assert ok.arrived is True


def test_the_warning_and_the_all_clear_are_in_the_contact_s_bell(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # The app fixture's own pusher: the bell listens to it as install does.
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    pusher.listeners.append(NotificationList(database, wall).record)
    ada, bob, live = warned(app, database, wall)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    rows = app.get("/notifications", headers=bob).json()["notifications"]
    kinds = [row["kind"] for row in rows]
    assert "safety_alert" in kinds and "safety_ok" in kinds
    assert "safety_request" in kinds
    [alert] = [row for row in rows if row["kind"] == "safety_alert"]
    assert alert["opens"] == {"kind": "safety_alert", "share_id": live}
    # In the language of bob's account (the bell's), not of his phone.
    assert alert["text"].startswith("Check on ada:")


def test_removing_and_adding_again_rings_once(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # Review of #2361 (a): the push's key is the pair's, not the row's.
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    pusher.listeners.append(NotificationList(database, wall).record)
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    phone(app, bob, "bob", "it")
    for _ in range(4):
        contact = added(app, ada, public_id=public_id(app, bob)).json()
        gone = app.delete(f"/me/safety-contacts/{contact['id']}", headers=ada)
        assert gone.status_code == 204
    contact = added(app, ada, public_id=public_id(app, bob)).json()
    assert len(told(expo, "bob", requests=True)) == 1
    rows = app.get("/notifications", headers=bob).json()["notifications"]
    assert [row["kind"] for row in rows].count("safety_request") == 1
    # The request bob sees is the last row's: his yes counts.
    [request] = requests_of(app, bob)
    assert request["id"] == contact["id"]


def test_who_was_warned_still_hears_i_m_ok_after_being_removed(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # Review of #2361 (4): as the email, never held back.
    ada, bob, live = warned(app, database, wall)
    [contact] = [
        c
        for c in app.get("/me/safety-contacts", headers=ada).json()["contacts"]
        if c.get("email") is None
    ]
    gone = app.delete(f"/me/safety-contacts/{contact['id']}", headers=ada)
    assert gone.status_code == 204
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    kinds = [m["data"]["kind"] for m in told(expo, "bob")]
    assert kinds == ["safety_alert", "safety_ok"]


# --- The contacts' window (part A3b) ---


def expire_soon(
    database: Database,  # noqa: F811
    live: str,
    wall: WallClock,  # noqa: F811
) -> datetime:
    """The share's own end a minute from now, as if made a day before: what
    LINK_LIFE does."""
    end = wall.t + MINUTE
    with database.connect() as conn:
        conn.execute(
            "UPDATE live_shares SET expires_at = %s WHERE id = %s", (end, live)
        )
    return end


def sees_points(app: TestClient, who: Headers, live: str) -> bool:
    """Whether `who` sees where the share is, in the app."""
    answer = app.get(f"/live-shares/{live}", headers=who)
    if answer.status_code == 404:
        return False
    assert answer.status_code == 200, answer.text
    return bool(answer.json()["points"])


def points_kept(database: Database, live: str) -> int:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT count(*) AS n FROM live_share_points WHERE share_id = %s",
            (live,),
        ).fetchone()
    assert row is not None
    return int(row["n"])


def sweep(database: Database, wall: WallClock) -> int:  # noqa: F811
    return LiveShares(database, wall).sweep()


def alerted_at(app: TestClient, ada: Headers, live: str) -> datetime:
    return datetime.fromisoformat(checkin(app, ada, live)["alerted_at"])


def for_followers_and_sent(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    ada: Headers,
    live: str,
) -> tuple[Headers, Headers, str]:
    """cleo follows ada from before the share, which is for the followers;
    dan got it in the chat; the public link: its token."""
    cleo, dan = person(app, "cleo"), person(app, "dan")
    follow(app, cleo, ada)
    follow(app, dan, ada)
    follow(app, ada, dan)
    with database.connect() as conn:
        # Begun after cleo's follow (TASK-592's choice 16).
        conn.execute(
            "UPDATE live_shares SET created_at = %s WHERE id = %s", (wall.t, live)
        )
    feed = {"audience_feed": "followers"}
    changed = app.patch(f"/me/live-shares/{live}", json=feed, headers=ada)
    assert changed.status_code == 200, changed.text
    sent = app.post(
        f"/me/live-shares/{live}/send",
        json={"to": [public_id(app, dan)]},
        headers=ada,
    )
    assert sent.status_code == 200, sent.text
    url = app.post(f"/me/live-shares/{live}/link", headers=ada).json()["url"]
    return cleo, dan, url[len(LIVE_PAGE) :]


def test_after_its_end_only_the_warned_contacts_see_the_share(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, bob, live = out(app, wall)
    cleo, dan, public = for_followers_and_sent(app, database, wall, ada, live)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    # Before the share's end, as always: everyone it is for sees it.
    for who in (bob, cleo, dan):
        assert sees_points(app, who, live)
    assert app.get("/live", params={"t": public}).json()["points"]
    wall.t = expire_soon(database, live, wall) + MINUTE
    # After it: the public link, a follower, one it was sent to in the chat
    # see nothing.
    page = app.get("/live", params={"t": public}).json()
    assert page["status"] == "expired" and page["points"] == []
    for who in (cleo, dan):
        assert not sees_points(app, who, live)
    # bob, warned, and the contacts' link still do; the round ends neither
    # the check-in nor the sweep the points.
    assert sees_points(app, bob, live)
    token = alert_token(mailer.letters)
    assert app.get("/live/checkin", params={"t": token}).json()["live"]["points"]
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    sweep(database, wall)
    assert points_kept(database, live) > 0
    assert sees_points(app, bob, live)
    # The window's end: nobody, and no point left after the sweep.
    wall.t = alerted_at(app, ada, live) + ALERT_LINK_LIFE
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "ended"
    for who in (bob, cleo, dan):
        assert not sees_points(app, who, live)
    assert app.get("/live/checkin", params={"t": token}).json()["alert"] is None
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_a_contact_removed_or_not_warned_does_not_keep_the_share(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = out(app, wall)
    # eve: a contact of ada's who said yes, not chosen this time, and given
    # the share in the chat.
    eve = person(app, "eve")
    follow(app, eve, ada)
    follow(app, ada, eve)
    added(app, ada, public_id=public_id(app, eve))
    accept_all(app)
    sent = app.post(
        f"/me/live-shares/{live}/send",
        json={"to": [public_id(app, eve)]},
        headers=ada,
    )
    assert sent.status_code == 200, sent.text
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert not sees_points(app, eve, live)
    assert sees_points(app, bob, live)
    # bob removed from ada's contacts: no more.
    contacts = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    [mine] = [c for c in contacts if c["person"] and c["person"]["username"] == "bob"]
    assert app.delete(f"/me/safety-contacts/{mine['id']}", headers=ada).status_code
    assert not sees_points(app, bob, live)


def test_i_m_ok_after_the_share_s_end_closes_the_window(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, bob, live = warned(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert sees_points(app, bob, live)
    sweep(database, wall)
    assert points_kept(database, live) > 0
    ok = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert ok.status_code == 200, ok.text
    assert not sees_points(app, bob, live)
    # The phone stops at once.
    assert sent_after_the_end(app, ada, live, wall).status_code == 410
    token = alert_token(mailer.letters)
    assert app.get("/live/checkin", params={"t": token}).json()["live"]["points"] == []
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_the_live_map_keeps_to_the_share_s_end(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = out(app, wall)
    cleo, _, _ = for_followers_and_sent(app, database, wall, ada, live)
    chose = app.put("/me/live-map", json={"audience": "followers"}, headers=ada)
    assert chose.status_code == 200, chose.text
    assert app.put(f"/me/live-shares/{live}/map", headers=ada).status_code == 204
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    end = expire_soon(database, live, wall)
    at(app, ada, live, wall, HOME)
    world = {"south": -80, "west": -170, "north": 80, "east": 170}
    seen = app.get("/live-map", params=world, headers=cleo).json()["dots"]
    assert seen
    wall.t = end + MINUTE
    for who in (cleo, bob):
        answer = app.get("/live-map", params=world, headers=who)
        assert answer.status_code == 200, answer.text
        assert answer.json()["dots"] == []


# --- Review of #2398 (B1, N1, N4) ---


def warning_sent(database: Database, live: str) -> bool:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT alert_chat_at, alert_sent_at FROM safety_checkins"
            " WHERE share_id = %s",
            (live,),
        ).fetchone()
    assert row is not None
    # All sent; an expired share goes in no chat, so none written.
    return row["alert_chat_at"] is None and row["alert_sent_at"] is not None


def sent_after_the_end(
    app: TestClient,
    ada: Headers,
    live: str,
    wall: WallClock,  # noqa: F811
) -> Any:
    """A point from ada's phone now, far from HOME."""
    body = {
        "points": [{"lat": HOME[0] + 0.05, "lon": HOME[1], "at": wall.t.isoformat()}],
        "stats": {"distance_m": 9000, "duration_s": 9000},
        "state": "live",
    }
    return app.post(f"/me/live-shares/{live}/updates", json=body, headers=ada)


def test_a_chat_that_failed_before_the_share_s_end_is_not_needed_after(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def send(self: Any, *args: Any, **kwargs: Any) -> Any:
        raise RuntimeError("the chat failed")

    monkeypatch.setattr(safety_checkins.LiveShares, "send", send)
    ada, _, live = warned(app, database, wall)
    assert not warning_sent(database, live)
    wall.t = expire_soon(database, live, wall) + MINUTE
    wall.t += RESEND_AFTER
    turn(app, database, wall)
    assert warning_sent(database, live)
    assert checkin(app, ada, live)["state"] == "alerted"


def test_after_the_share_s_end_the_phone_goes_on_for_the_contacts(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # The user's choice of 2026-12-22 (A): a position that moves.
    ada, bob, live = out(app, wall)
    cleo, dan, public = for_followers_and_sent(app, database, wall, ada, live)
    chose = app.put("/me/live-map", json={"audience": "followers"}, headers=ada)
    assert chose.status_code == 200, chose.text
    assert app.put(f"/me/live-shares/{live}/map", headers=ada).status_code == 204
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    answer = sent_after_the_end(app, ada, live, wall)
    assert answer.status_code == 200, answer.text
    # «live»: the phone keeps sending.
    assert answer.json()["status"] == "live"
    seen = app.get(f"/live-shares/{live}", headers=bob).json()
    assert seen["points"][-1][:2] == [HOME[0] + 0.05, HOME[1]]
    # Only the warned contacts: not a follower, one it was sent to in the
    # chat, the public link, the Live map, though the point is fresh.
    for who in (cleo, dan):
        assert not sees_points(app, who, live)
    page = app.get("/live", params={"t": public}).json()
    assert page["status"] == "expired" and page["points"] == []
    world = {"south": -80, "west": -170, "north": 80, "east": 170}
    for who in (cleo, bob):
        dots = app.get("/live-map", params=world, headers=who)
        assert dots.status_code == 200, dots.text
        assert dots.json()["dots"] == []
    # The window's end: 410, as for any share that ended.
    wall.t = alerted_at(app, ada, live) + ALERT_LINK_LIFE
    assert sent_after_the_end(app, ada, live, wall).status_code == 410


def test_an_expired_share_without_an_open_warning_takes_no_point(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Armed, never warned: CHECKIN_GRACE past the end for the phone and the
    # sweep only (second review of #2398, 1), then expired is expired.
    ada, bob, live = out(app, wall)
    end = expire_soon(database, live, wall)
    wall.t = end + MINUTE
    answer = sent_after_the_end(app, ada, live, wall)
    assert answer.status_code == 200 and answer.json()["status"] == "live"
    sweep(database, wall)
    assert points_kept(database, live) > 0
    assert not sees_points(app, bob, live)
    assert not sees_points(app, ada, live)
    wall.t = end + CHECKIN_GRACE
    assert sent_after_the_end(app, ada, live, wall).status_code == 410
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_the_warning_right_after_the_share_s_end_has_a_position(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Second review of #2398 (1): «I'm OK» and «+30 min» stop at the share's
    # end, the round asks there and warns ANSWER_WITHIN later.
    ada, bob, live = out(app, wall)
    cleo, _, public = for_followers_and_sent(app, database, wall, ada, live)
    walking(app, ada, live, wall, BACK_BY - MINUTE)
    with database.connect() as conn:
        conn.execute(
            "UPDATE live_shares SET expires_at = %s WHERE id = %s", (BACK_BY, live)
        )
    wall.t = BACK_BY
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "asking"
    # Past the end: the phone goes on, the sweep keeps, nobody sees.
    wall.t += MINUTE
    answer = sent_after_the_end(app, ada, live, wall)
    assert answer.status_code == 200 and answer.json()["status"] == "live"
    sweep(database, wall)
    for who in (bob, cleo):
        assert not sees_points(app, who, live)
    page = app.get("/live", params={"t": public}).json()
    assert page["status"] == "expired" and page["points"] == []
    wall.t = BACK_BY + ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    sweep(database, wall)
    seen = app.get(f"/live-shares/{live}", headers=bob).json()
    assert seen["points"][-1][:2] == [HOME[0] + 0.05, HOME[1]]
    assert not sees_points(app, cleo, live)


def test_a_new_recording_ends_the_share_the_contacts_keep(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Second review of #2398 (3): not a still point for a day.
    ada, bob, live = warned(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert sees_points(app, bob, live)
    # Not by itself (part A5): ada stops it, and only then a new one starts.
    share_after(app, ada)
    assert not sees_points(app, bob, live)
    assert sent_after_the_end(app, ada, live, wall).status_code == 410
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "ended"
    assert points_kept(database, live) == 0


def test_past_the_most_points_the_oldest_go(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Second review of #2398 (7): the contacts see where the person is now.
    ada, bob, live = warned(app, database, wall)
    most = points_kept(database, live)
    monkeypatch.setattr(live_shares, "MAX_POINTS", most)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert sent_after_the_end(app, ada, live, wall).status_code == 200
    assert points_kept(database, live) == most
    seen = app.get(f"/live-shares/{live}", headers=bob).json()
    assert seen["points"][-1][:2] == [HOME[0] + 0.05, HOME[1]]
    assert seen["points"][0][:2] != list(HOME)


def test_a_contact_who_left_sees_nothing_one_without_a_push_does(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = warned(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert sees_points(app, bob, live)
    # No push of theirs left (told_at empty: no phone): theirs all the
    # same, the chat and the bell told them.
    with database.connect() as conn:
        conn.execute(
            "UPDATE safety_checkin_contacts SET told_at = NULL WHERE share_id = %s",
            (live,),
        )
    assert sees_points(app, bob, live)
    # Declined since (as a later «stop being a contact» would): nothing.
    with database.connect() as conn:
        conn.execute(
            "UPDATE safety_contacts SET declined_at = %s WHERE email IS NULL",
            (wall.t,),
        )
    assert not sees_points(app, bob, live)
    with database.connect() as conn:
        conn.execute("UPDATE safety_contacts SET declined_at = NULL")
    assert sees_points(app, bob, live)
    # A block, either way: nothing.
    blocked = app.put(f"/users/{public_id(app, ada)}/block", headers=bob)
    assert blocked.status_code == 204
    assert not sees_points(app, bob, live)


def test_finished_or_stopped_in_the_window_closes_it(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = warned(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    at(app, ada, live, wall, HOME, state="finished")
    # Unseen at once, before the round closes the window (second review, 6).
    assert not sees_points(app, bob, live)
    assert turn(app, database, wall) == 1
    assert checkin(app, ada, live)["state"] == "ended"
    assert not sees_points(app, bob, live)
    sweep(database, wall)
    assert points_kept(database, live) == 0
    # Another, stopped by its owner after its end.
    _, _, other = out_again(app, ada, wall)
    walking(app, ada, other, wall, wall.t + timedelta(hours=1))
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, other)["state"] == "alerted"
    wall.t = expire_soon(database, other, wall) + MINUTE
    assert app.delete(f"/me/live-shares/{other}", headers=ada).status_code == 204
    assert sent_after_the_end(app, ada, other, wall).status_code == 410
    turn(app, database, wall)
    assert checkin(app, ada, other)["state"] == "ended"
    assert not sees_points(app, bob, other)
    sweep(database, wall)
    assert points_kept(database, other) == 0


def test_i_ve_arrived_after_the_share_s_end_closes_the_window(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = warned(app, database, wall)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert sees_points(app, bob, live)
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    assert not sees_points(app, bob, live)
    assert sent_after_the_end(app, ada, live, wall).status_code == 410
    sweep(database, wall)
    assert points_kept(database, live) == 0


def asked_after_the_end(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> tuple[Headers, Headers, str]:
    """out(), the share ending at BACK_BY, asked there, a point after."""
    ada, bob, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY - MINUTE)
    with database.connect() as conn:
        conn.execute(
            "UPDATE live_shares SET expires_at = %s WHERE id = %s", (BACK_BY, live)
        )
    wall.t = BACK_BY
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "asking"
    wall.t += MINUTE
    assert sent_after_the_end(app, ada, live, wall).status_code == 200
    return ada, bob, live


def test_i_m_ok_after_the_share_s_end_ends_the_check_in(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # Second review of #2398: «I'm OK» is no false alarm to the contacts.
    ada, bob, live = asked_after_the_end(app, database, wall)
    ok = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert ok.status_code == 200, ok.text
    assert ok.json()["state"] == "ended"
    assert points_kept(database, live) == 0
    assert sent_after_the_end(app, ada, live, wall).status_code == 410
    for _ in range(2):
        wall.t += ANSWER_WITHIN
        turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "ended"
    assert told(expo, "bob") == []
    assert points_kept(database, live) == 0


def test_i_m_ok_while_the_warning_leaves_after_the_end(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob, live = asked_after_the_end(app, database, wall)
    real = safety_checkins.SafetyCheckins._alert

    def alert(self: Any, row: Any, now: datetime) -> bool:
        # «I'm OK» lands after the round read the check-in as asked. In
        # turn, not at once: the order is proven, not the share's lock that
        # keeps two processes apart (both take it FOR UPDATE).
        answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
        assert answer.status_code == 200, answer.text
        return bool(real(self, row, now))

    monkeypatch.setattr(safety_checkins.SafetyCheckins, "_alert", alert)
    wall.t = BACK_BY + ANSWER_WITHIN
    assert turn(app, database, wall) == 0
    assert checkin(app, ada, live)["state"] == "ended"
    assert told(expo, "bob") == []
    assert points_kept(database, live) == 0


def kinds(expo: FakeExpo, name: str) -> list[str]:
    return [m["data"]["kind"] for m in told(expo, name)]


def test_finished_in_the_grace_ends_the_check_in(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # Review of #2398's delta (A): who arrived is not asked, nor warned.
    ada, bob, live = out(app, wall)
    walking(app, ada, live, wall, BACK_BY - MINUTE)
    with database.connect() as conn:
        conn.execute(
            "UPDATE live_shares SET expires_at = %s WHERE id = %s", (BACK_BY, live)
        )
    asked = kinds(expo, "ada").count("safety_check")
    wall.t = BACK_BY + 3 * MINUTE
    at(app, ada, live, wall, HOME, state="finished")
    for _ in range(3):
        turn(app, database, wall)
        wall.t += ANSWER_WITHIN
    assert checkin(app, ada, live)["state"] == "ended"
    assert kinds(expo, "ada").count("safety_check") == asked
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    assert told(expo, "bob") == []
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_finished_after_the_question_in_the_grace_warns_nobody(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = asked_after_the_end(app, database, wall)
    at(app, ada, live, wall, HOME, state="finished")
    for _ in range(3):
        wall.t += ANSWER_WITHIN
        turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "ended"
    ok = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert ok.status_code == 200, ok.text
    assert told(expo, "bob") == []
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_i_ve_arrived_in_the_grace(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = asked_after_the_end(app, database, wall)
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).status_code == 204
    assert checkin(app, ada, live)["state"] == "ended"
    assert sent_after_the_end(app, ada, live, wall).status_code == 410
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert told(expo, "bob") == []
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_in_the_grace_the_card_the_lives_and_the_map_say_it_ended(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = out(app, wall)
    cleo, dan, _ = for_followers_and_sent(app, database, wall, ada, live)
    chose = app.put("/me/live-map", json={"audience": "followers"}, headers=ada)
    assert chose.status_code == 200, chose.text
    assert app.put(f"/me/live-shares/{live}/map", headers=ada).status_code == 204
    wall.t = expire_soon(database, live, wall) + MINUTE
    answer = sent_after_the_end(app, ada, live, wall)
    assert answer.status_code == 200 and answer.json()["status"] == "live"
    shown = card(app, dan, ada)
    assert shown["status"] == "expired"
    assert shown["distance_m"] is None and shown["updated_at"] is None
    row = app.get("/lives", headers=cleo)
    assert row.status_code == 200, row.text
    going = [i for i in row.json()["lives"] if i["share_id"] == live]
    assert all(i["state"] != "live" and i["distance_m"] is None for i in going)
    world = {"south": -80, "west": -170, "north": 80, "east": 170}
    dots = app.get("/live-map", params=world, headers=cleo)
    assert dots.status_code == 200, dots.text
    assert dots.json()["dots"] == []


def test_a_share_without_a_check_in_keeps_its_first_points(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Review of #2398's delta (G): before the end, as on main: the first
    # point hides the start on the Live map, the new ones go.
    ada = person(app, "ada")
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    wall.t += MINUTE
    at(app, ada, live, wall, (HOME[0] + STEP, HOME[1]))
    monkeypatch.setattr(live_shares, "MAX_POINTS", 2)
    wall.t += MINUTE
    assert sent_after_the_end(app, ada, live, wall).status_code == 200
    assert points_kept(database, live) == 2
    seen = app.get(f"/live-shares/{live}", headers=ada).json()
    assert seen["points"][0][:2] == list(HOME)
    assert seen["points"][-1][:2] == [HOME[0] + STEP, HOME[1]]


# --- Before the switch is on (part A5) ---


def new_share(app: TestClient, who: Headers) -> Any:
    return app.post(
        "/me/live-shares", json=fixture("live-share-request.json"), headers=who
    )


def status_of(app: TestClient, public: str) -> str:
    """What whoever has the public link reads."""
    return str(app.get("/live", params={"t": public}).json()["status"])


def contact_named(app: TestClient, ada: Headers, name: str) -> dict[str, Any]:
    listed = app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    [found] = [c for c in listed if c["person"] and c["person"]["username"] == name]
    return dict(found)


def told_flags(app: TestClient, ada: Headers, live: str) -> list[bool]:
    return [c["told"] for c in checkin(app, ada, live)["contacts"]]


def test_a_warning_that_reached_no_phone_is_not_sent(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    # Condition 1 of the switch: «sent» only if it left for somebody.
    ada, bob, live = out(app, wall)
    with database.connect() as conn:
        conn.execute(
            "DELETE FROM push_tokens WHERE user_id ="
            " (SELECT id FROM users WHERE username = 'bob')"
        )
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    # The owner reads who the warning reached: anna by email, bob not.
    assert told_flags(app, ada, live) == [False, True]
    # His phone is back: tried again, and it reaches him, once.
    phone(app, bob, "bob", "it")
    for _ in range(2):
        wall.t += RESEND_AFTER
        turn(app, database, wall)
    assert kinds(expo, "bob") == ["safety_alert"]
    assert told_flags(app, ada, live) == [True, True]
    assert len(mailer.letters) == 1


def test_a_new_share_never_closes_an_open_check_in(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # The user's choice of 2026-12-23: the app asks first.
    ada, bob, live = out(app, wall)
    refused = new_share(app, ada)
    assert refused.status_code == 409
    error = refused.json()["error"]
    assert (error["code"], error["share_id"]) == ("checkin_open", live)
    assert checkin(app, ada, live)["state"] == "armed"
    # No answer: the check-in goes on, and warns as always.
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    assert new_share(app, ada).status_code == 409
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert checkin(app, ada, live)["state"] == "alerted"
    assert new_share(app, ada).status_code == 409
    assert kinds(expo, "bob") == ["safety_alert"]
    # «Yes»: it ends, bob hears it, and the new share starts.
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).is_success
    assert kinds(expo, "bob") == ["safety_alert", "safety_ok"]
    assert new_share(app, ada).status_code == 201
    # Somebody else's check-in is nobody's business.
    assert new_share(app, bob).status_code == 201


def test_a_new_share_leaves_an_expired_one_expired(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Condition B: «stopped» would say there was a check-in.
    ada, _, live = out(app, wall)
    url = app.post(f"/me/live-shares/{live}/link", headers=ada).json()["url"]
    public = url[len(LIVE_PAGE) :]
    walking(app, ada, live, wall, BACK_BY - MINUTE)
    wall.t = expire_soon(database, live, wall) + MINUTE
    assert status_of(app, public) == "expired"
    assert new_share(app, ada).status_code == 409
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).is_success
    assert new_share(app, ada).status_code == 201
    assert status_of(app, public) == "expired"
    sweep(database, wall)
    assert points_kept(database, live) == 0


def test_a_contact_removed_after_the_warning_loses_the_share(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    # Condition 2, before the share's end too.
    ada, bob, live = warned(app, database, wall)
    assert sees_points(app, bob, live)
    contact = contact_named(app, ada, "bob")
    gone = app.delete(f"/me/safety-contacts/{contact['id']}", headers=ada)
    assert gone.status_code == 204
    assert not sees_points(app, bob, live)
    # The owner sees he will not be warned of anything more.
    assert checkin(app, ada, live)["contacts"][0]["state"] == "left"


def test_a_contact_ada_sent_the_share_herself_keeps_it(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, live = out(app, wall)
    to = {"to": [public_id(app, bob)]}
    sent = app.post(f"/me/live-shares/{live}/send", json=to, headers=ada)
    assert sent.status_code == 200, sent.text
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    contact = contact_named(app, ada, "bob")
    app.delete(f"/me/safety-contacts/{contact['id']}", headers=ada)
    # Hers to give, not the warning's to take back.
    assert sees_points(app, bob, live)


def test_who_accepted_can_stop_being_a_contact(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # The user's choice of 2026-12-25.
    ada, bob, live = warned(app, database, wall)
    answer = app.get("/me/safety-requests", headers=bob).json()
    assert answer["requests"] == []
    [mine] = answer["accepted"]
    assert mine["person"]["username"] == "ada"
    before = len(told(expo, "ada", requests=True))
    stop_url = f"/me/safety-requests/{mine['id']}/decline"
    assert app.post(stop_url, headers=bob).status_code == 204
    assert app.post(stop_url, headers=bob).status_code == 204
    # The share is gone at once; ada sees it in the list, no push.
    assert not sees_points(app, bob, live)
    assert app.get("/me/safety-requests", headers=bob).json()["accepted"] == []
    contact = contact_named(app, ada, "bob")
    assert contact["state"] == "left"
    assert len(told(expo, "ada", requests=True)) == before
    accept_url = stop_url.replace("decline", "accept")
    assert app.post(accept_url, headers=bob).status_code == 404
    # He cannot be chosen.
    assert app.delete(f"/me/live-shares/{live}/checkin", headers=ada).is_success
    other = share(app, ada)
    body = {
        "back_by": (wall.t + timedelta(hours=1)).isoformat(),
        "utc_offset_min": 60,
        "language": "it",
        "contacts": [contact["id"]],
    }
    url = f"/me/live-shares/{other}/checkin"
    refused = app.put(url, json=body, headers=ada)
    assert refused.status_code == 422
    assert "no longer" in refused.json()["error"]["message"]
    # ada may ask him again, and his phone rings the same day too; a no to
    # that is a no as any other.
    rung = len(told(expo, "bob", requests=True))
    again = added(app, ada, public_id=public_id(app, bob))
    assert again.json()["state"] == "pending"
    assert len(told(expo, "bob", requests=True)) == rung + 1
    [request] = requests_of(app, bob)
    declined = f"/me/safety-requests/{request['id']}/decline"
    assert app.post(declined, headers=bob).status_code == 204
    assert contact_named(app, ada, "bob")["state"] == "pending"
    assert added(app, ada, public_id=public_id(app, bob)).status_code == 200
    assert requests_of(app, bob) == []
    assert len(told(expo, "bob", requests=True)) == rung + 1


def test_a_chat_written_again_does_not_reach_who_left(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[int] = []
    real = safety_checkins.LiveShares.send

    def send(self: Any, user: Any, share_id: str, body: Any, **kwargs: Any) -> Any:
        calls.append(len(body.to))
        if len(calls) == 1:
            raise RuntimeError("the chat failed")
        return real(self, user, share_id, body, **kwargs)

    monkeypatch.setattr(safety_checkins.LiveShares, "send", send)
    ada, bob, live = warned(app, database, wall)
    [mine] = app.get("/me/safety-requests", headers=bob).json()["accepted"]
    app.post(f"/me/safety-requests/{mine['id']}/decline", headers=bob)
    wall.t += RESEND_AFTER
    turn(app, database, wall)
    # Nobody left to write to in the chat.
    assert calls == [1]
    assert not sees_points(app, bob, live)


def test_who_leaves_while_the_chat_is_written_does_not_keep_the_share(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob, live = out(app, wall)
    [mine] = app.get("/me/safety-requests", headers=bob).json()["accepted"]
    real = safety_checkins.LiveShares.send

    def send(self: Any, *args: Any, **kwargs: Any) -> Any:
        app.post(f"/me/safety-requests/{mine['id']}/decline", headers=bob)
        return real(self, *args, **kwargs)

    monkeypatch.setattr(safety_checkins.LiveShares, "send", send)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert not sees_points(app, bob, live)


def test_an_invite_is_for_an_address_still_waiting(
    app: TestClient,
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    by_person = added(app, ada, public_id=public_id(app, bob)).json()["id"]
    by_email = added(app, ada, email=ANNA).json()["id"]

    def invite(contact: str) -> int:
        url = f"/me/safety-contacts/{contact}/invite"
        return int(app.post(url, headers=ada).status_code)

    # A person has the request in the app.
    assert invite(by_person) == 422
    assert len(mailer.saved) == 1
    # Each costs a slot of the day, as a new address.
    for _ in range(NEW_ADDRESSES_PER_DAY - 1):
        assert invite(by_email) == 204
    assert invite(by_email) == 429
    assert len(mailer.saved) == NEW_ADDRESSES_PER_DAY
    accept_all(app)
    wall.t += timedelta(days=1)
    assert invite(by_email) == 422


# --- The Coordinatore's review of part A5 ---


def still_from(
    app: TestClient, ada: Headers, live: str, wall: WallClock  # noqa: F811
) -> datetime:
    """ada stops walking STILL_AFTER and two minutes before BACK_BY; the
    clock two minutes before it: the next round asks her, «still»."""
    walking(app, ada, live, wall, BACK_BY - STILL_AFTER - 2 * MINUTE)
    wall.t = BACK_BY - 2 * MINUTE
    return wall.t


def test_i_m_ok_to_a_still_question_holds_after_the_back_by_time(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    ada, _, live = out(app, wall)
    still_from(app, ada, live, wall)
    assert turn(app, database, wall) == 1
    assert checkin(app, ada, live)["reason"] == "still"
    # Answered a minute after the time: not asked again at once, as late.
    wall.t = BACK_BY + MINUTE
    answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert answer.json()["state"] == "armed"
    later = datetime.fromisoformat(answer.json()["back_by"])
    assert later == wall.t + timedelta(minutes=30)
    for _ in range(2):
        wall.t += ANSWER_WITHIN
        assert turn(app, database, wall) == 0
    assert kinds(expo, "ada") == ["safety_check"]
    assert told(expo, "bob") == []
    assert mailer.letters == []


def test_plus_thirty_to_a_still_question_moves_the_time(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    still_from(app, ada, live, wall)
    assert turn(app, database, wall) == 1
    url = f"/me/live-shares/{live}/checkin/ok"
    answer = app.post(url, json={"extend_min": 30}, headers=ada)
    later = datetime.fromisoformat(answer.json()["back_by"])
    assert later == BACK_BY + timedelta(minutes=30)
    wall.t = BACK_BY
    assert turn(app, database, wall) == 0
    assert kinds(expo, "ada") == ["safety_check"]


def test_i_m_ok_with_the_time_passed_and_nothing_asked(
    app: TestClient, wall: WallClock  # noqa: F811
) -> None:
    # The question reached the phone but its send timed out: armed again.
    ada, _, live = out(app, wall)
    wall.t = BACK_BY + MINUTE
    answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert answer.json()["state"] == "armed"
    later = datetime.fromisoformat(answer.json()["back_by"])
    assert later == wall.t + timedelta(minutes=30)


def receipts_read(app: TestClient, seconds: Clock) -> list[str]:
    """The receipts of what was sent so far, read when they are ready."""
    seconds.t += RECEIPT_DELAY_S
    dead: list[str] = app.app.state.pusher.check_receipts()  # type: ignore[attr-defined]
    return dead


def test_a_phone_the_receipt_calls_gone_was_not_reached(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    seconds = Clock()
    app.app.state.pusher.clock = seconds  # type: ignore[attr-defined]
    expo.dead_later = {"ExponentPushToken[bob]"}
    ada, bob, live = warned(app, database, wall)
    # Expo took it: told, as far as anybody knows.
    assert told_flags(app, ada, live) == [True, True]
    assert receipts_read(app, seconds) == ["ExponentPushToken[bob]"]
    assert told_flags(app, ada, live) == [False, True]
    # The tries go on: on his new phone it reaches him.
    phone(app, bob, "bob2", "it")
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kinds(expo, "bob2") == ["safety_alert"]
    assert told_flags(app, ada, live) == [True, True]
    assert len(mailer.letters) == 1


def test_a_receipt_with_any_error_was_not_reached(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    seconds = Clock()
    app.app.state.pusher.clock = seconds  # type: ignore[attr-defined]
    expo.dead_later = {"ExponentPushToken[bob]"}
    expo.receipt_error = "MessageRateExceeded"
    ada, _, live = warned(app, database, wall)
    # The phone is there: it stays, and it is tried again.
    assert receipts_read(app, seconds) == []
    assert told_flags(app, ada, live) == [False, True]
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kinds(expo, "bob") == ["safety_alert", "safety_alert"]
    assert told_flags(app, ada, live) == [True, True]


def test_a_receipt_read_during_a_try_keeps_the_tries_going(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seconds = Clock()
    app.app.state.pusher.clock = seconds  # type: ignore[attr-defined]
    expo.dead_later = {"ExponentPushToken[bob]"}
    expo.receipt_error = "MessageRateExceeded"
    real = mailer.warn

    def warn(letter: SafetyLetter, on_taken: Any = None) -> tuple[str, ...]:
        # While anna's letter leaves, bob's receipt says it did not arrive.
        receipts_read(app, seconds)
        return real(letter, on_taken)

    monkeypatch.setattr(mailer, "warn", warn)
    ada, _, live = warned(app, database, wall)
    assert told_flags(app, ada, live) == [False, True]
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kinds(expo, "bob") == ["safety_alert", "safety_alert"]


def test_one_phone_gone_of_two_was_reached(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    seconds = Clock()
    app.app.state.pusher.clock = seconds  # type: ignore[attr-defined]
    expo.dead_later = {"ExponentPushToken[bob]"}
    ada, bob, live = out(app, wall)
    phone(app, bob, "bob2", "it")
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert receipts_read(app, seconds) == ["ExponentPushToken[bob]"]
    assert told_flags(app, ada, live) == [True, True]
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 0


def test_a_phone_gone_after_i_m_ok_starts_nothing_again(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    seconds = Clock()
    app.app.state.pusher.clock = seconds  # type: ignore[attr-defined]
    expo.dead_later = {"ExponentPushToken[bob]"}
    ada, _, live = warned(app, database, wall)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    receipts_read(app, seconds)
    assert told_flags(app, ada, live) == [True, True]


def test_a_phone_expo_refuses_at_once_was_not_reached(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = out(app, wall)
    expo.dead_now = {"ExponentPushToken[bob]"}
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert kinds(expo, "bob") == ["safety_alert"]
    assert told_flags(app, ada, live) == [False, True]


def test_a_warning_with_nobody_left_to_warn_is_not_sent(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
    caplog: pytest.LogCaptureFixture,
) -> None:
    ada, bob, live = out(app, wall)
    # During the outing bob stops being a contact and anna the emails.
    [mine] = app.get("/me/safety-requests", headers=bob).json()["accepted"]
    app.post(f"/me/safety-requests/{mine['id']}/decline", headers=bob)
    stop(database, ANNA)
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    with caplog.at_level("ERROR", logger="shaperoute_api.safety_checkins"):
        turn(app, database, wall)
        for _ in range(MAX_ALERT_TRIES - 1):
            assert not ours(caplog, "ERROR")
            wall.t += RESEND_AFTER
            assert turn(app, database, wall) == 1
        assert len(ours(caplog, "ERROR")) == 1
    assert told_flags(app, ada, live) == [False, False]
    assert told(expo, "bob") == []
    assert mailer.letters == []


def test_an_address_with_the_emails_off_cannot_be_armed_nor_reads_as_warned(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada = person(app, "ada")
    phone(app, ada, "ada", "it")
    anna = added(app, ada, email=ANNA).json()["id"]
    live = share(app, ada)
    at(app, ada, live, wall, HOME)
    state.safety_mailer = None
    refused = armed(app, ada, live, [anna])
    assert refused.status_code == 422
    assert "email" in refused.json()["error"]["message"]
    # Turned off after arming: nobody was written to, so it is not sent.
    state.safety_mailer = mailer
    assert armed(app, ada, live, [anna]).status_code == 200
    state.safety_mailer = None
    wall.t = BACK_BY
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert told_flags(app, ada, live) == [False]
    # Back on: the letter leaves with the next try.
    state.safety_mailer = mailer
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert [letter.emails for letter in mailer.letters] == [(ANNA,)]
    assert told_flags(app, ada, live) == [True]


def bell(app: TestClient, who: Headers, *of: str) -> list[dict[str, Any]]:
    rows = app.get("/notifications", headers=who).json()["notifications"]
    return [row for row in rows if row["kind"] in of]


def test_a_contact_without_a_phone_keeps_the_window_and_one_line_in_the_bell(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    pusher.listeners.append(NotificationList(database, wall).record)
    ada, bob, live = asked_after_the_end(app, database, wall)
    with database.connect() as conn:
        conn.execute("UPDATE users SET notify_push = false WHERE username = 'bob'")
    # The share has expired: the warning goes in no chat, and bob has no
    # push. The line in the bell is all he gets.
    wall.t = BACK_BY + ANSWER_WITHIN
    assert turn(app, database, wall) == 1
    assert told_flags(app, ada, live) == [False, True]
    assert sees_points(app, bob, live)
    [line] = bell(app, bob, "safety_alert")
    # Each try is not a new line.
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert bell(app, bob, "safety_alert") == [line]
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert len(bell(app, bob, "safety_ok")) == 1
    assert not sees_points(app, bob, live)
    assert told(expo, "bob") == []


def test_the_all_clear_is_in_the_bell_even_if_the_server_stops_at_once(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The delta's review: the line waited in memory with the push, and a
    contact without a phone never read it."""
    ada, bob, live = warned(app, database, wall)
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    # A deploy right after the answer: what waits for the thread is lost.
    monkeypatch.setattr(pusher, "run", lambda task: None)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert len(bell(app, bob, "safety_ok")) == 1


def test_a_bell_that_fails_stops_neither_the_warning_nor_i_m_ok(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    real = safety_checkins.record_line
    down = [True]

    def flaky(conn: Any, event: Any, at: datetime) -> None:
        if down:
            conn.execute("SELECT 1 / 0")
        real(conn, event, at)

    monkeypatch.setattr(safety_checkins, "record_line", flaky)
    ada, bob, live = warned(app, database, wall)
    assert kinds(expo, "bob") == ["safety_alert"]
    assert told_flags(app, ada, live) == [True, True]
    assert bell(app, bob, "safety_alert") == []
    # The next try writes the line, and rings no phone again.
    down.clear()
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert len(bell(app, bob, "safety_alert")) == 1
    assert kinds(expo, "bob") == ["safety_alert"]
    down.append(True)
    answer = app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert answer.json()["state"] == "ok"
    assert kinds(expo, "bob") == ["safety_alert", "safety_ok"]


def test_i_m_ok_before_the_first_push_tells_who_has_the_line(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The share has expired: no chat. «I'm OK» comes once the warning has
    # begun and before bob's push.
    ada, bob, live = asked_after_the_end(app, database, wall)
    real = safety_checkins.SafetyCheckins._still_warned

    def still(self: Any, share_id: Any, now: datetime) -> bool:
        app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
        return bool(real(self, share_id, now))

    monkeypatch.setattr(safety_checkins.SafetyCheckins, "_still_warned", still)
    wall.t = BACK_BY + ANSWER_WITHIN
    turn(app, database, wall)
    assert "safety_alert" not in kinds(expo, "bob")
    lines = [line["kind"] for line in bell(app, bob, "safety_alert", "safety_ok")]
    # The newest first: the last word is «ada is OK».
    assert lines == ["safety_ok", "safety_alert"]


def test_a_late_thread_does_not_push_the_all_clear_twice(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, _, live = warned(app, database, wall)
    later: list[Any] = []
    pusher = app.app.state.pusher  # type: ignore[attr-defined]
    monkeypatch.setattr(pusher, "run", later.append)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kinds(expo, "bob") == ["safety_alert", "safety_ok"]
    for task in later:
        task()
    assert kinds(expo, "bob") == ["safety_alert", "safety_ok"]


def test_only_the_question_and_the_warning_wake_a_phone(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = warned(app, database, wall)
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    urgent = {m["data"]["kind"]: m.get("priority") for m in expo.sent}
    assert urgent["safety_check"] == urgent["safety_alert"] == "high"
    others = {kind for kind in urgent if kind not in ("safety_check", "safety_alert")}
    assert "safety_ok" in others
    assert all("priority" not in m for m in expo.sent if m["data"]["kind"] in others)


def test_a_contact_back_between_two_tries_gets_the_share_too(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = out(app, wall)
    # Something to try again for: anna's letter.
    app.app.state.safety_mailer = None  # type: ignore[attr-defined]
    block = f"/users/{public_id(app, ada)}/block"
    assert app.put(block, headers=bob).status_code == 204
    walking(app, ada, live, wall, BACK_BY)
    turn(app, database, wall)
    wall.t += ANSWER_WITHIN
    turn(app, database, wall)
    assert told(expo, "bob") == []
    assert app.delete(block, headers=bob).status_code == 204
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kinds(expo, "bob") == ["safety_alert"]
    assert sees_points(app, bob, live)
    # Given by the warning: taken back with it.
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    assert share_row(database, live)["recipients"] == 0


def test_the_all_clear_is_tried_until_it_leaves(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = warned(app, database, wall)
    down = [True]

    def flaky(call: Any) -> Any:
        if b"safety_ok" in (call.body or b"") and down:
            down.clear()
            raise OSError("no network")
        return expo(call)

    state.pusher = Pusher(
        database, Expo(send=flaky), run=lambda task: task(), later=lambda *_: None
    )
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    ok_time = clock_text(wall.t, 60)
    assert kinds(expo, "bob") == ["safety_alert"]
    wall.t += RESEND_AFTER
    assert turn(app, database, wall) == 1
    assert kinds(expo, "bob") == ["safety_alert", "safety_ok"]
    # The time of «I'm OK», not of the try.
    assert ok_time in told(expo, "bob")[-1]["body"]
    assert [letter.kind for letter in mailer.letters] == ["alert", "ok"]
    wall.t += OK_RETRY_AFTER
    assert turn(app, database, wall) == 0


def test_an_all_clear_by_email_does_not_wait_for_a_push(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    mailer: Mailer,
) -> None:
    # bob's phone never answers: anna's letter leaves at the first round,
    # and once.
    state = app.app.state  # type: ignore[attr-defined]
    ada, _, live = warned(app, database, wall)

    def never(call: Any) -> Any:
        if b"safety_ok" in (call.body or b""):
            raise OSError("no network")
        return expo(call)

    state.pusher = Pusher(
        database, Expo(send=never), run=lambda task: task(), later=lambda *_: None
    )
    app.post(f"/me/live-shares/{live}/checkin/ok", json={}, headers=ada)
    wall.t += MINUTE
    assert turn(app, database, wall) == 1
    assert [letter.emails for letter in mailer.letters] == [(ANNA,), (ANNA,)]
    for _ in range(3):
        wall.t += OK_RETRY_AFTER
        assert turn(app, database, wall) == 1
    assert len(mailer.letters) == 2


def test_two_people_can_add_each_other_at_once(
    app: TestClient, database: Database  # noqa: F811
) -> None:
    # Each holds its own account while its new row checks the other's.
    person(app, "ada")
    person(app, "bob")
    with database.connect() as conn:
        rows = conn.execute("SELECT id, username FROM users").fetchall()
    ids = {row["username"]: row["id"] for row in rows}
    with database.connect() as mine, database.connect() as theirs:
        safety_checkins._lock_account(mine, ids["ada"])
        safety_checkins._lock_account(theirs, ids["bob"])
        for conn, owner, contact in ((mine, "ada", "bob"), (theirs, "bob", "ada")):
            conn.execute("SET LOCAL lock_timeout = '2s'")
            conn.execute(
                "INSERT INTO safety_contacts (owner_id, contact_user_id, created_at)"
                " VALUES (%s, %s, %s)",
                (ids[owner], ids[contact], START),
            )


# --- Nobody left to warn, and what was left before the switch (part A6) ---


def only_bob(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> tuple[Headers, Headers, str]:
    """out(), anna having stopped the emails: bob is the last contact."""
    ada, bob, live = out(app, wall)
    stop(database, ANNA)
    return ada, bob, live


def leaves(app: TestClient, who: Headers) -> None:
    """`who` stops being a contact."""
    [mine] = app.get("/me/safety-requests", headers=who).json()["accepted"]
    answer = app.post(f"/me/safety-requests/{mine['id']}/decline", headers=who)
    assert answer.status_code == 204


def blocks(app: TestClient, who: Headers, whom: Headers) -> None:
    answer = app.put(f"/users/{public_id(app, whom)}/block", headers=who)
    assert answer.status_code == 204


def pushes(database: Database, name: str, on: bool) -> None:  # noqa: F811
    with database.connect() as conn:
        conn.execute(
            "UPDATE users SET notify_push = %s WHERE username = %s", (on, name)
        )


def next_round(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    wall.t += MINUTE
    turn(app, database, wall)


ALONE = "safety_no_contacts"


@pytest.mark.parametrize("how", ["leaves", "blocks", "no pushes", "account gone"])
def test_who_is_out_is_told_once_when_the_last_contact_goes(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    how: str,
) -> None:
    ada, bob, live = only_bob(app, database, wall)
    next_round(app, database, wall)
    assert kinds(expo, "ada") == []
    if how == "leaves":
        leaves(app, bob)
    elif how == "blocks":
        blocks(app, bob, ada)
    elif how == "no pushes":
        pushes(database, "bob", False)
    else:
        assert app.delete("/me", headers=bob).status_code == 204
    next_round(app, database, wall)
    next_round(app, database, wall)
    [push] = told(expo, "ada")
    # Never who, nor why: the same words whatever happened.
    assert push["data"] == {"kind": ALONE, "share_id": live}
    assert push["body"].startswith("Il tuo controllo di sicurezza non ha più contatti.")
    assert push["priority"] == "high"
    [line] = bell(app, ada, ALONE)
    assert "bob" not in json.dumps(line)
    # The check-in goes on.
    assert checkin(app, ada, live)["state"] == "armed"
    assert "alone" not in json.dumps(checkin(app, ada, live))


def test_an_address_left_is_somebody_to_warn(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, _ = out(app, wall)
    leaves(app, bob)
    next_round(app, database, wall)
    assert kinds(expo, "ada") == []
    stop(database, ANNA)
    next_round(app, database, wall)
    assert kinds(expo, "ada") == [ALONE]


def test_without_notifications_it_is_in_the_bell(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, _ = only_bob(app, database, wall)
    pushes(database, "ada", False)
    leaves(app, bob)
    next_round(app, database, wall)
    assert told(expo, "ada") == []
    assert len(bell(app, ada, ALONE)) == 1


def test_the_line_and_the_mark_go_together(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob, _ = only_bob(app, database, wall)
    leaves(app, bob)
    real = safety_checkins.record_line

    def broken(*args: Any) -> None:
        raise RuntimeError("no bell")

    monkeypatch.setattr(safety_checkins, "record_line", broken)
    next_round(app, database, wall)
    assert told(expo, "ada") == []
    monkeypatch.setattr(safety_checkins, "record_line", real)
    next_round(app, database, wall)
    assert kinds(expo, "ada") == [ALONE]
    assert len(bell(app, ada, ALONE)) == 1


def test_somebody_back_and_gone_again_is_told_again(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, _ = only_bob(app, database, wall)
    for times in (1, 2):
        pushes(database, "bob", False)
        next_round(app, database, wall)
        next_round(app, database, wall)
        assert kinds(expo, "ada") == [ALONE] * times
        pushes(database, "bob", True)
        next_round(app, database, wall)
    # One line in the bell, the newest.
    assert len(bell(app, ada, ALONE)) == 1


def test_a_new_contact_who_leaves_at_once_is_told_again(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = only_bob(app, database, wall)
    leaves(app, bob)
    next_round(app, database, wall)
    cleo = person(app, "cleo")
    follow(app, ada, cleo)
    phone(app, cleo, "cleo", "it")
    contact = added(app, ada, public_id=public_id(app, cleo)).json()["id"]
    assert armed(app, ada, live, [contact]).status_code == 200
    # No round between the two: the new choice has cleared the mark.
    leaves(app, cleo)
    next_round(app, database, wall)
    assert kinds(expo, "ada") == [ALONE, ALONE]


@pytest.mark.parametrize("how", ["removed", "blocked"])
def test_contacts_ada_takes_out_herself_are_no_news(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    how: str,
) -> None:
    ada, bob, live = out(app, wall)
    saved = {
        (c["person"] or {}).get("username", c["email"]): c["id"]
        for c in app.get("/me/safety-contacts", headers=ada).json()["contacts"]
    }
    assert app.delete(f"/me/safety-contacts/{saved[ANNA]}", headers=ada).is_success
    if how == "removed":
        assert app.delete(f"/me/safety-contacts/{saved['bob']}", headers=ada).is_success
    else:
        blocks(app, ada, bob)
    next_round(app, database, wall)
    assert kinds(expo, "ada") == []
    assert bell(app, ada, ALONE) == []


def test_one_who_left_and_one_ada_took_out_is_news(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # bob left; ada, who still counts on him, takes anna out.
    ada, bob, _ = out(app, wall)
    leaves(app, bob)
    [anna] = [
        c["id"]
        for c in app.get("/me/safety-contacts", headers=ada).json()["contacts"]
        if c["email"] == ANNA
    ]
    assert app.delete(f"/me/safety-contacts/{anna}", headers=ada).is_success
    next_round(app, database, wall)
    assert kinds(expo, "ada") == [ALONE]


def test_after_the_warning_or_the_end_nobody_is_told_of_who_left(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, live = warned(app, database, wall)
    stop(database, ANNA)
    leaves(app, bob)
    next_round(app, database, wall)
    assert ALONE not in kinds(expo, "ada")
    assert app.delete(f"/me/live-shares/{live}", headers=ada).status_code == 204
    next_round(app, database, wall)
    assert ALONE not in kinds(expo, "ada")


def test_a_contact_who_comes_and_goes_does_not_ring_all_day(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _, live = only_bob(app, database, wall)
    for n in range(MAX_ALONE_TELLS + 2):
        # ada walks: nothing else to ask her about.
        at(app, ada, live, wall, (HOME[0] + n * STEP, HOME[1]))
        pushes(database, "bob", False)
        next_round(app, database, wall)
        pushes(database, "bob", True)
        next_round(app, database, wall)
    assert kinds(expo, "ada") == [ALONE] * MAX_ALONE_TELLS


def test_every_invite_refused_for_now_has_the_same_answer(
    app: TestClient,
    wall: WallClock,  # noqa: F811
    mailer: Mailer,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada = person(app, "ada")
    contact = added(app, ada, email=ANNA).json()["id"]
    url = f"/me/safety-contacts/{contact}/invite"
    # Others wrote to anna today: ada must not learn it, nor lose a slot.
    with monkeypatch.context() as patch:
        patch.setattr(mailer, "invite", lambda *_: "too_soon")
        for _ in range(NEW_ADDRESSES_PER_DAY + 1):
            others = app.post(url, headers=ada)
            assert others.status_code == 429
    for _ in range(NEW_ADDRESSES_PER_DAY - 1):
        assert app.post(url, headers=ada).status_code == 204
    hers = app.post(url, headers=ada)
    assert hers.status_code == 429
    assert hers.json() == others.json()
    assert hers.headers["retry-after"] == others.headers["retry-after"]


def test_invites_that_fail_have_a_limit_too(
    app: TestClient, mailer: Mailer, monkeypatch: pytest.MonkeyPatch
) -> None:
    ada = person(app, "ada")
    contact = added(app, ada, email=ANNA).json()["id"]
    monkeypatch.setattr(mailer, "invite", lambda *_: "failed")
    url = f"/me/safety-contacts/{contact}/invite"
    codes = [
        app.post(url, headers=ada).status_code for _ in range(MAX_INVITES_PER_HOUR + 1)
    ]
    assert codes == [502] * MAX_INVITES_PER_HOUR + [429]


def test_switched_off_again_an_open_check_in_refuses_no_new_share(
    app: TestClient,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, _, live = out(app, wall)
    monkeypatch.setattr(safety_checkins, "SWITCHED_ON", False)
    assert new_share(app, ada).status_code == 201
    # Back on, the old one ends with its share: nobody is warned.
    monkeypatch.setattr(safety_checkins, "SWITCHED_ON", True)
    next_round(app, database, wall)
    assert checkin(app, ada, live)["state"] == "ended"
    assert told(expo, "bob") == []


def test_a_contact_across_a_block_takes_no_place(
    app: TestClient,
    database: Database,  # noqa: F811
) -> None:
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    assert added(app, ada, public_id=public_id(app, bob)).status_code == 201
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO safety_contacts (owner_id, email, created_at)"
            " SELECT u.id, 'c' || n || '@example.com', %s"
            " FROM users u, generate_series(1, %s) n WHERE u.username = 'ada'",
            (START, MAX_SAVED_CONTACTS - 1),
        )
    assert added(app, ada, email=ANNA).status_code == 422
    blocks(app, bob, ada)
    # The list shows one less: there is room for one.
    assert added(app, ada, email=ANNA).status_code == 201
