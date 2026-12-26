"""Live cheers (TASK-592 part B, ADR-0456), in a real PostgreSQL: who may
cheer whom, how often, what the owner's phone is told and when, the mute,
the thanks at the end, and the 7 days a cheer is kept."""

from __future__ import annotations

import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    code,
    database,  # noqa: F401
    follows,
    other,
    public_id,
    signed_up,
    third,
    wall,  # noqa: F401
)
from test_live_map import (
    FAR,
    HOME,
    ON,
    SECOND,
    START,
    at,
    at_the_start,  # noqa: F401  (every test begins at START)
    between,
    block,
    chosen,
    fixture,
    made,
    out,
    put,
)
from test_push import Clock, FakeExpo, push_on, put_token
from test_strava import WAIT_S, until, waiting_for_a_lock

from shaperoute_api import live_cheers
from shaperoute_api.access import RateLimiter
from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.live_cheers import (
    ALERT_EVERY,
    CHEER_EVERY,
    KEPT,
    LiveCheerPrefBody,
    LiveCheerRequestBody,
    LiveCheersBody,
    LiveCheerSentBody,
)
from shaperoute_api.notice_email import EMAIL_KINDS
from shaperoute_api.notification_list import BELL_KINDS
from shaperoute_api.push import (
    BELL_ONLY,
    OWN_KINDS,
    TEXTS,
    Pusher,
    PushEvent,
    data_of,
    text_of,
)

Headers = dict[str, str]
Waiting = list[tuple[float, Callable[[], None]]]
PHONE = "ExponentPushToken[phone-of-ada]"
BOB_PHONE = "ExponentPushToken[phone-of-bob]"
EVE_PHONE = "ExponentPushToken[phone-of-eve]"


@pytest.fixture
def expo(client: TestClient, database: Database) -> FakeExpo:  # noqa: F811
    """The app's pusher sends at once, in the test's thread, to this Expo."""
    fake = FakeExpo()
    client.app.state.pusher = Pusher(  # type: ignore[attr-defined]
        database,
        Expo(send=fake),
        run=lambda task: task(),
        later=lambda delay, task: None,
        clock=Clock(),
    )
    return fake


@pytest.fixture
def waiting(client: TestClient) -> Waiting:  # noqa: F811
    """The summed alerts that wait: run by the test, not by a timer."""
    kept: Waiting = []
    alerts = client.app.state.live_cheer_alerts  # type: ignore[attr-defined]
    alerts.later = lambda delay, task: kept.append((delay, task))
    return kept


def fourth(app: TestClient) -> Headers:
    return signed_up(app, email="fourth@example.com", username="fourth_runner")


def phone(app: TestClient, headers: Headers, token: str, language: str = "en") -> None:
    push_on(app, headers)
    assert put_token(app, headers, token, language=language).status_code == 204


def cheer(
    app: TestClient, sender: Headers, to: Headers | str, which: str = "bravo"
) -> Any:
    wanted = to if isinstance(to, str) else public_id(app, to)
    return app.post(
        f"/users/{wanted}/live-cheers", json={"cheer": which}, headers=sender
    )


def read(app: TestClient, owner: Headers, share: str, **params: str) -> dict[str, Any]:
    answer = app.get(f"/me/live-shares/{share}/cheers", params=params, headers=owner)
    assert answer.status_code == 200, answer.text
    body: dict[str, Any] = answer.json()
    return body


def texts(expo: FakeExpo) -> list[str]:
    return [message["body"] for message in expo.sent]


def rows(database: Database) -> int:  # noqa: F811
    with database.connect() as conn:
        found = conn.execute("SELECT count(*) AS n FROM live_cheers").fetchone()
    assert found is not None
    return int(found["n"])


# --- The contract, without a database ---


def test_the_examples_are_of_the_contract() -> None:
    request = LiveCheerRequestBody.model_validate(fixture("live-cheer-request.json"))
    sent = LiveCheerSentBody.model_validate(fixture("live-cheer-sent.json"))
    assert sent.cheer == request.cheer
    listed = LiveCheersBody.model_validate(fixture("live-cheers.json"))
    assert listed.people == len({line.person.public_id for line in listed.cheers})
    assert (
        LiveCheerPrefBody.model_validate(fixture("live-cheer-pref.json")).muted is False
    )
    with pytest.raises(ValueError):
        LiveCheerRequestBody.model_validate({"cheer": "You are slow"})


def test_a_cheer_is_a_push_and_nothing_else() -> None:
    for kind in ("live_cheer", "live_cheer_many", "live_cheer_thanks"):
        # A phone rings; no line in the bell or in the daily email, which
        # would keep who cheered longer than the cheer is kept.
        assert kind not in BELL_KINDS
        assert kind not in EMAIL_KINDS
        assert kind not in BELL_ONLY
        assert kind not in OWN_KINDS
        assert set(TEXTS[kind]) == {"en", "de", "it", "es", "fr"}


def test_the_texts_are_the_approved_ones() -> None:
    share = uuid4()
    one = PushEvent("live_cheer", 1, 2, reaction="go", live_share_id=share)
    assert text_of(one, "bob", "en") == "bob cheers you on: Go!"
    assert text_of(one, "bob", "it") == "bob fa il tifo per te: Forza!"
    assert text_of(one, "bob", "pt") == "bob cheers you on: Go!"
    clap = PushEvent("live_cheer", 1, 2, reaction="clap", live_share_id=share)
    assert text_of(clap, "bob", "de") == "bob feuert dich an: 👏"
    many = PushEvent("live_cheer_many", 1, 2, number=3, live_share_id=share)
    assert text_of(many, "bob", "en") == "bob and 3 others cheer you on"
    assert text_of(many, "bob", "it") == "bob e altri 3 fanno il tifo per te"
    two = PushEvent("live_cheer_many", 1, 2, number=1, live_share_id=share)
    assert text_of(two, "bob", "en") == "bob and 1 other cheer you on"
    assert text_of(two, "bob", "it") == "bob e un'altra persona fanno il tifo per te"
    thanks = PushEvent("live_cheer_thanks", 2, 1)
    assert text_of(thanks, "ada", "en") == "ada says thanks for the cheer"
    assert text_of(thanks, "ada", "it") == "ada ti ringrazia per il tifo"


def test_the_data_name_the_activity_and_never_a_place() -> None:
    share, who = uuid4(), uuid4()
    one = PushEvent("live_cheer", 1, 2, reaction="go", live_share_id=share)
    assert data_of(one, who, "bob") == {"kind": "live_cheer", "share_id": str(share)}
    many = PushEvent("live_cheer_many", 1, 2, number=3, live_share_id=share)
    assert data_of(many, who, "bob") == {
        "kind": "live_cheer_many",
        "share_id": str(share),
    }
    # The thanks open the profile of who says them.
    thanks = PushEvent("live_cheer_thanks", 2, 1)
    assert data_of(thanks, who, "ada") == {
        "kind": "live_cheer_thanks",
        "public_id": str(who),
        "username": "ada",
    }


# --- Who may cheer ---


def test_a_follower_cheers_and_the_phone_is_told_at_once(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
    phone(client, ada, PHONE, language="it")
    expo.sent.clear()

    answer = cheer(client, bob, ada, "go")

    assert answer.status_code == 201, answer.text
    sent = LiveCheerSentBody.model_validate(answer.json())
    assert sent.cheer == "go" and sent.again_at == wall.t + CHEER_EVERY
    (message,) = expo.sent
    assert message["to"] == PHONE
    assert message["body"] == "other_runner fa il tifo per te: Forza!"
    assert message["data"] == {"kind": "live_cheer", "share_id": share}
    body = read(client, ada, share)
    (line,) = body["cheers"]
    assert line["cheer"] == "go" and line["person"]["username"] == "other_runner"
    assert body["people"] == 1 and not body["muted"] and not body["thanked"]


def test_a_follower_cheers_a_live_that_is_not_on_the_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = made(client, ada)
    at(client, ada, share, wall, HOME)
    # The live view is enough for who follows; a stranger sees nothing.
    assert cheer(client, bob, ada).status_code == 201
    assert cheer(client, eve, ada).status_code == 404


def test_a_stranger_cheers_only_who_the_map_shows(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, eve = signed_up(client), third(client)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME)
    wall.t = START + 65 * SECOND
    at(client, ada, share, wall, FAR)
    # In its first minutes the map shows a stranger nothing, and a cheer
    # would say that it is out.
    assert cheer(client, eve, ada).status_code == 404
    # Going on, a point a minute (07:02:00 to 07:05:00).
    for minute, here in enumerate(between(FAR, ON, 5)[:4], start=2):
        wall.t = START + timedelta(minutes=minute)
        at(client, ada, share, wall, here)
    # 07:06:00, a kilometre further on: what a stranger sees is of
    # 07:01:00, still where it began.
    wall.t = START + timedelta(minutes=6)
    at(client, ada, share, wall, ON)
    assert cheer(client, eve, ada).status_code == 404
    # 07:07:05: of 07:02:00, away from there and from where it is now.
    wall.t = START + timedelta(minutes=7, seconds=5)
    at(client, ada, share, wall, ON)
    assert cheer(client, eve, ada).status_code == 201
    # In a pause the map shows a stranger nothing (who stands still is not
    # shown): no cheer either.
    wall.t += 15 * SECOND
    at(client, ada, share, wall, None, state="paused")
    assert cheer(client, eve, ada).status_code == 404
    wall.t += 15 * SECOND
    at(client, ada, share, wall, ON)
    # For the followers only: no stranger.
    assert chosen(client, ada, "followers").status_code == 200
    wall.t += CHEER_EVERY
    at(client, ada, share, wall, ON)
    assert cheer(client, eve, ada).status_code == 404


def test_nobody_out_unknown_and_oneself(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    # Not out.
    assert cheer(client, bob, ada).status_code == 404
    # Nobody, and not an id: the same answer.
    assert cheer(client, bob, str(uuid4())).status_code == 404
    assert cheer(client, bob, "not-an-id").status_code == 404
    share = out(client, wall, ada, "followers")
    own = cheer(client, ada, ada)
    assert own.status_code == 422 and code(own) == "invalid_request"
    # A word of one's own is not a cheer.
    assert cheer(client, bob, ada, "slow").status_code == 422
    # Finished: nothing to cheer.
    assert client.delete(f"/me/live-shares/{share}", headers=ada).status_code == 204
    assert cheer(client, bob, ada).status_code == 404


def test_never_across_a_block_either_way(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    share = out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    assert cheer(client, bob, ada).status_code == 201
    block(client, ada, eve)
    assert cheer(client, eve, ada).status_code == 404
    # Who cheered and is blocked after is no longer read nor counted.
    block(client, bob, ada)
    body = read(client, ada, share)
    assert body["cheers"] == [] and body["people"] == 0
    wall.t += CHEER_EVERY
    assert cheer(client, bob, ada).status_code == 404


def hidden(database: Database, wanted: str, when: Any) -> None:  # noqa: F811
    with database.connect() as conn:
        conn.execute(
            "UPDATE users SET hidden_at = %s WHERE public_id = %s", (when, wanted)
        )


def test_a_hidden_account_is_not_cheered(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    expo.sent.clear()
    hidden(database, public_id(client, ada), wall.t)
    # Neither who follows nor a stranger, and no phone rings.
    assert cheer(client, bob, ada).status_code == 404
    assert cheer(client, eve, ada).status_code == 404
    assert rows(database) == 0
    assert expo.sent == []


def test_the_cheer_of_an_account_hidden_after_is_no_longer_read(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    share = out(client, wall, ada, "everyone")
    assert cheer(client, bob, ada).status_code == 201
    assert cheer(client, eve, ada).status_code == 201
    assert read(client, ada, share)["people"] == 2
    hidden(database, public_id(client, bob), wall.t)
    body = read(client, ada, share)
    assert body["people"] == 1
    assert public_id(client, bob) not in str(body["cheers"])


# --- How often ---


def test_one_cheer_every_five_minutes_for_the_same_activity(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    out(client, wall, ada, "everyone")
    assert cheer(client, bob, ada).status_code == 201
    wall.t += timedelta(minutes=2)
    again = cheer(client, bob, ada, "fire")
    assert again.status_code == 429 and code(again) == "too_many_requests"
    assert again.headers["Retry-After"] == "180"
    # Somebody else is not kept waiting.
    assert cheer(client, eve, ada).status_code == 201
    wall.t += timedelta(minutes=3)
    assert cheer(client, bob, ada, "fire").status_code == 201


def test_too_many_cheers_in_a_minute_wait(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    out(client, wall, ada, "everyone")
    client.app.state.live_cheer_limiter = RateLimiter(1)  # type: ignore[attr-defined]
    assert cheer(client, bob, ada).status_code == 201
    refused = cheer(client, bob, ada)
    assert refused.status_code == 429 and int(refused.headers["Retry-After"]) >= 1


def test_the_phone_is_told_once_every_thirty_seconds(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
) -> None:
    ada, bob, eve, dan = signed_up(client), other(client), third(client), fourth(client)
    share = out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    expo.sent.clear()

    assert cheer(client, bob, ada).status_code == 201
    assert texts(expo) == ["other_runner cheers you on: Bravo!"]
    wall.t += 5 * SECOND
    assert cheer(client, eve, ada, "go").status_code == 201
    wall.t += 5 * SECOND
    assert cheer(client, dan, ada, "fire").status_code == 201
    # Nothing more yet, and one alert waits for the end of the 30 seconds.
    assert len(expo.sent) == 1
    ((delay, task),) = waiting
    assert delay == 25.0

    wall.t += 20 * SECOND
    task()

    assert texts(expo)[1:] == ["fourth_runner and 1 other cheer you on"]
    assert expo.sent[1]["data"] == {"kind": "live_cheer_many", "share_id": share}
    # Told of all three: nothing is left to sum.
    task()
    assert len(expo.sent) == 2
    # The owner reads each of them, in their order.
    lines = read(client, ada, share)["cheers"]
    assert [line["cheer"] for line in lines] == ["bravo", "go", "fire"]
    # The next 30 seconds begin at the summed alert.
    wall.t += ALERT_EVERY
    assert cheer(client, bob, ada).status_code == 429
    wall.t += CHEER_EVERY
    assert cheer(client, bob, ada, "clap").status_code == 201
    assert texts(expo)[2:] == ["other_runner cheers you on: 👏"]


def test_one_cheer_that_waited_is_told_as_one(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    assert cheer(client, bob, ada).status_code == 201
    wall.t += 10 * SECOND
    assert cheer(client, eve, ada, "fire").status_code == 201
    expo.sent.clear()
    ((_, task),) = waiting
    wall.t += 20 * SECOND
    task()
    assert texts(expo) == ["third_runner cheers you on: 🔥"]


def two_cheers(
    app: TestClient,
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> tuple[Headers, Headers]:
    """Ada, out with a phone: Bob cheered and it rang at once, Eve cheered
    ten seconds later and waits for the end of the 30. And Dan, who has not
    cheered yet."""
    ada, bob, eve, dan = signed_up(app), other(app), third(app), fourth(app)
    out(app, wall, ada, "everyone")
    phone(app, ada, PHONE)
    assert cheer(app, bob, ada).status_code == 201
    wall.t += 10 * SECOND
    assert cheer(app, eve, ada).status_code == 201
    expo.sent.clear()
    return ada, dan


def test_a_cheer_that_comes_while_the_summed_alert_is_late_joins_it(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
) -> None:
    ada, dan = two_cheers(client, wall, expo)
    # The 30 seconds are over, and the alert due at their end has not left
    # yet. Dan's rang alone, and the sum right after it: two in a row.
    wall.t += 25 * SECOND
    assert cheer(client, dan, ada, "fire").status_code == 201
    assert expo.sent == []
    ((_, task),) = waiting
    task()
    assert texts(expo) == ["fourth_runner and 1 other cheer you on"]
    task()
    assert len(expo.sent) == 1


def test_a_summed_alert_too_near_the_last_one_waits_again(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
) -> None:
    ada, dan = two_cheers(client, wall, expo)
    ((_, task),) = waiting
    wall.t += 20 * SECOND
    task()
    assert texts(expo) == ["third_runner cheers you on: Bravo!"]
    wall.t += 5 * SECOND
    assert cheer(client, dan, ada, "fire").status_code == 201
    # Another process of the API (a deploy) has a timer of its own, and it
    # ends now: five seconds after the last alert.
    task()
    assert len(expo.sent) == 1
    assert [delay for delay, _ in waiting] == [20.0, 25.0, 25.0]
    wall.t += 25 * SECOND
    for _, again in waiting[1:]:
        again()
    assert texts(expo)[1:] == ["fourth_runner cheers you on: 🔥"]


def test_a_cheer_being_written_is_in_the_sum(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The summed alert and a cheer at the same moment: the sum waits until
    the cheer is written, and tells of it too."""
    ada, dan = two_cheers(client, wall, expo)
    ((_, task),) = waiting
    wall.t += 20 * SECOND
    muted, writing = live_cheers._muted, threading.Event()

    def held(*args: Any) -> bool:
        if not writing.is_set():
            writing.set()
            until(lambda: waiting_for_a_lock(database))
        return muted(*args)

    monkeypatch.setattr(live_cheers, "_muted", held)
    with ThreadPoolExecutor(2) as pool:
        late = pool.submit(cheer, client, dan, ada, "fire")
        assert writing.wait(WAIT_S)
        summed = pool.submit(task)
        assert late.result(WAIT_S).status_code == 201
        summed.result(WAIT_S)
    assert texts(expo) == ["fourth_runner and 1 other cheer you on"]
    # Dan's request left a timer of its own: nothing more to tell.
    for _, again in waiting[1:]:
        again()
    assert len(expo.sent) == 1


# --- Muted ---


def test_muted_for_one_activity_it_is_silent_and_still_counted(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    share = out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    expo.sent.clear()
    mute = f"/me/live-shares/{share}/cheers/mute"
    assert client.put(mute, headers=ada).status_code == 204
    assert client.put(mute, headers=ada).status_code == 204

    assert cheer(client, bob, ada).status_code == 201

    assert expo.sent == [] and waiting == []
    body = read(client, ada, share)
    assert body["cheers"] == [] and body["people"] == 1 and body["muted"] is True
    # Only its owner mutes it.
    assert client.put(mute, headers=bob).status_code == 404
    assert client.delete(mute, headers=bob).status_code == 404
    # Back on: the lines are read, and the next cheer rings.
    assert client.delete(mute, headers=ada).status_code == 204
    body = read(client, ada, share)
    assert len(body["cheers"]) == 1 and body["muted"] is False
    assert cheer(client, eve, ada).status_code == 201
    assert texts(expo) == ["third_runner cheers you on: Bravo!"]


def test_the_switch_of_settings_mutes_every_activity(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = signed_up(client), other(client)
    assert client.get("/me/live-cheers", headers=ada).json() == {"muted": False}
    on = client.put("/me/live-cheers", json={"muted": True}, headers=ada)
    assert on.status_code == 200 and on.json() == {"muted": True}
    assert client.get("/me/live-cheers", headers=ada).json() == {"muted": True}
    share = out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    expo.sent.clear()
    assert cheer(client, bob, ada).status_code == 201
    assert expo.sent == []
    body = read(client, ada, share)
    assert body["muted"] is True and body["people"] == 1
    off = client.put("/me/live-cheers", json={"muted": False}, headers=ada)
    assert off.json() == {"muted": False}
    assert read(client, ada, share)["muted"] is False
    bad = client.put("/me/live-cheers", json={"muted": False, "x": 1}, headers=ada)
    assert bad.status_code == 422


def test_a_cheer_muted_while_it_waited_is_not_told(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    waiting: Waiting,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    share = out(client, wall, ada, "everyone")
    phone(client, ada, PHONE)
    assert cheer(client, bob, ada).status_code == 201
    wall.t += 5 * SECOND
    assert cheer(client, eve, ada).status_code == 201
    expo.sent.clear()
    mute = f"/me/live-shares/{share}/cheers/mute"
    assert client.put(mute, headers=ada).status_code == 204
    ((_, task),) = waiting
    wall.t += 25 * SECOND
    task()
    assert expo.sent == []


# --- What the owner reads ---


def test_the_owner_reads_what_came_after_the_last_it_read(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    share = out(client, wall, ada, "everyone")
    assert read(client, ada, share) == {
        "cheers": [],
        "people": 0,
        "muted": False,
        "thanked": False,
    }
    assert cheer(client, bob, ada).status_code == 201
    (first,) = read(client, ada, share)["cheers"]
    assert first["at"] == wall.t.isoformat().replace("+00:00", "Z")
    wall.t += 40 * SECOND
    assert cheer(client, eve, ada, "clap").status_code == 201
    body = read(client, ada, share, after=first["id"])
    assert [line["cheer"] for line in body["cheers"]] == ["clap"]
    assert body["people"] == 2
    # An id it never had: everything again.
    assert len(read(client, ada, share, after=str(uuid4()))["cheers"]) == 2
    # Never somebody else's, never an unknown one.
    path = f"/me/live-shares/{share}/cheers"
    assert client.get(path, headers=bob).status_code == 404
    assert (
        client.get(f"/me/live-shares/{uuid4()}/cheers", headers=ada).status_code == 404
    )
    assert client.get("/me/live-shares/x/cheers", headers=ada).status_code == 404


# --- The thanks ---


def test_one_tap_thanks_everybody_once(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    share = out(client, wall, ada, "everyone")
    phone(client, bob, BOB_PHONE)
    phone(client, eve, EVE_PHONE, language="it")
    assert cheer(client, bob, ada).status_code == 201
    wall.t += 40 * SECOND
    assert cheer(client, eve, ada).status_code == 201
    wall.t += CHEER_EVERY
    assert cheer(client, bob, ada, "fire").status_code == 201
    # The activity ends; a day later its row is gone, the cheers are not.
    assert client.delete(f"/me/live-shares/{share}", headers=ada).status_code == 204
    with database.connect() as conn:
        conn.execute("DELETE FROM live_shares WHERE id = %s", (UUID(share),))
    wall.t += timedelta(days=1)
    expo.sent.clear()
    thanks = f"/me/live-shares/{share}/cheers/thanks"
    # Not its owner: nothing to thank for.
    assert client.post(thanks, headers=bob).status_code == 404

    assert client.post(thanks, headers=ada).status_code == 204

    assert sorted((m["to"], m["body"]) for m in expo.sent) == [
        (BOB_PHONE, "Runner_42 says thanks for the cheer"),
        (EVE_PHONE, "Runner_42 ti ringrazia per il tifo"),
    ]
    assert expo.sent[0]["data"]["public_id"] == public_id(client, ada)
    body = read(client, ada, share)
    assert body["people"] == 2 and body["thanked"] is True
    # Twice is once.
    assert client.post(thanks, headers=ada).status_code == 204
    assert len(expo.sent) == 2


# --- Kept seven days ---


def test_who_cheered_is_deleted_after_seven_days(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    share = out(client, wall, ada, "everyone")
    assert cheer(client, bob, ada).status_code == 201
    assert rows(database) == 1
    wall.t += KEPT - SECOND
    assert read(client, ada, share)["people"] == 1
    wall.t += 2 * SECOND
    # No longer read, whatever is still in the table.
    assert read(client, ada, share)["people"] == 0
    # And deleted by the next request that comes, at most every ten minutes.
    assert rows(database) == 1
    wall.t += timedelta(minutes=11)
    assert read(client, ada, share)["cheers"] == []
    assert rows(database) == 0


def test_a_cheer_goes_with_either_account(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    waiting: Waiting,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    out(client, wall, ada, "everyone")
    assert cheer(client, bob, ada).status_code == 201
    assert cheer(client, eve, ada).status_code == 201
    with database.connect() as conn:
        conn.execute(
            "DELETE FROM users WHERE public_id = %s", (UUID(public_id(client, bob)),)
        )
    assert rows(database) == 1
    with database.connect() as conn:
        conn.execute(
            "DELETE FROM users WHERE public_id = %s", (UUID(public_id(client, ada)),)
        )
    assert rows(database) == 0


def test_the_cheers_need_an_account(client: TestClient) -> None:  # noqa: F811
    share, who = uuid4(), uuid4()
    assert (
        client.post(f"/users/{who}/live-cheers", json={"cheer": "go"}).status_code
        == 401
    )
    assert client.get(f"/me/live-shares/{share}/cheers").status_code == 401
    assert client.put(f"/me/live-shares/{share}/cheers/mute").status_code == 401
    assert client.post(f"/me/live-shares/{share}/cheers/thanks").status_code == 401
    assert client.get("/me/live-cheers").status_code == 401
