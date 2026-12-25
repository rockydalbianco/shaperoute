"""The «started» bell (TASK-592 part C, ADR-0456), in a real PostgreSQL: who
may turn it on, whom the round tells and when, once a day, never twice by
two processes, and what the notification carries."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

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
    HOME,
    START,
    at,
    at_the_start,  # noqa: F401  (every test begins at START)
    block,
    fixture,
    made,
)
from test_planned_lives import planned, started
from test_push import Clock, FakeExpo, push_on, put_token

from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.live_bells import (
    BELL_EVERY,
    MAX_TOLD,
    ROUND_EVERY_S,
    STARTED_WITHIN,
    LiveBellBody,
    LiveBells,
    take_due,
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
from shaperoute_api.sport_words import SPORT_WORDS, sport_words
from shaperoute_api.sports import API_SPORTS

Headers = dict[str, str]
BOB_PHONE = "ExponentPushToken[phone-of-bob]"
EVE_PHONE = "ExponentPushToken[phone-of-eve]"
LANGUAGES = {"en", "de", "it", "es", "fr"}
MINUTE = timedelta(minutes=1)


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


def bells(app: TestClient) -> LiveBells:
    """The app's own bells: what its round calls every half minute."""
    found: LiveBells = app.app.state.live_bells  # type: ignore[attr-defined]
    return found


def phone(app: TestClient, headers: Headers, token: str, language: str = "en") -> None:
    push_on(app, headers)
    assert put_token(app, headers, token, language=language).status_code == 204


def bell(app: TestClient, who: Headers, of: Headers | str) -> str:
    wanted = of if isinstance(of, str) else public_id(app, of)
    return f"/users/{wanted}/live-bell"


def on(app: TestClient, who: Headers, of: Headers) -> None:
    answer = app.put(bell(app, who, of), headers=who)
    assert answer.status_code == 204, answer.text


def is_on(app: TestClient, who: Headers, of: Headers) -> bool:
    answer = app.get(bell(app, who, of), headers=who)
    assert answer.status_code == 200, answer.text
    return LiveBellBody.model_validate(answer.json()).on


def texts(expo: FakeExpo) -> list[str]:
    return [message["body"] for message in expo.sent]


def rows(database: Database) -> int:  # noqa: F811
    with database.connect() as conn:
        found = conn.execute("SELECT count(*) AS n FROM live_bells").fetchone()
    assert found is not None
    return int(found["n"])


def listening(
    app: TestClient,
    expo: FakeExpo,
    language: str = "en",
) -> tuple[Headers, Headers]:
    """Ada, and Bob who follows her, turned her bell on and has a phone."""
    ada, bob = signed_up(app), other(app)
    follows(app, bob, ada)
    on(app, bob, ada)
    phone(app, bob, BOB_PHONE, language=language)
    expo.sent.clear()
    return ada, bob


# --- The contract, without a database ---


def test_the_example_is_of_the_contract() -> None:
    assert LiveBellBody.model_validate(fixture("live-bell.json")).on is True


def test_started_is_a_push_and_nothing_else() -> None:
    # A phone rings; no line in the bell or in the daily email, where
    # «started» would be read when it is no longer true.
    assert "live_started" not in BELL_KINDS
    assert "live_started" not in EMAIL_KINDS
    assert "live_started" not in BELL_ONLY
    assert "live_started" not in OWN_KINDS
    assert set(TEXTS["live_started"]) == LANGUAGES
    assert set(TEXTS["live_started_plain"]) == LANGUAGES


def test_every_sport_has_its_word_in_the_five_languages() -> None:
    assert list(SPORT_WORDS) == [sport.activity for sport in API_SPORTS]
    for activity, words in SPORT_WORDS.items():
        assert set(words) == LANGUAGES, activity
        assert all(word.strip() == word and word for word in words.values()), activity
    # The app's own words: the sport, not the ball.
    assert SPORT_WORDS["football"]["it"] == "Calcio"
    assert sport_words("curling") is None and sport_words(None) is None


def test_the_text_names_the_sport_as_the_app_does() -> None:
    share = uuid4()
    run = PushEvent(
        "live_started", 1, 2, names=sport_words("running"), live_share_id=share
    )
    assert text_of(run, "ada", "en") == "ada started: Run"
    assert text_of(run, "ada", "it") == "ada ha iniziato: Corsa"
    assert text_of(run, "ada", "de") == "ada ist gestartet: Lauf"
    assert text_of(run, "ada", "es") == "ada ha empezado: Carrera"
    assert text_of(run, "ada", "fr") == "ada a commencé : Course"
    # A language the texts do not have: English, the sport too.
    assert text_of(run, "ada", "pt") == "ada started: Run"
    # A sport without words: the plain line, never an empty name.
    plain = PushEvent(
        "live_started", 1, 2, names=sport_words("curling"), live_share_id=share
    )
    assert text_of(plain, "ada", "en") == "ada started an activity"
    assert text_of(plain, "ada", "it") == "ada ha iniziato un'attività"


def test_the_data_name_the_share_and_never_a_place() -> None:
    share, who = uuid4(), uuid4()
    event = PushEvent(
        "live_started", 1, 2, names=sport_words("running"), live_share_id=share
    )
    assert data_of(event, who, "ada") == {
        "kind": "live_started",
        "share_id": str(share),
    }


# --- Turning it on ---


def test_a_bell_is_off_at_first_and_only_for_who_one_follows(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob, cleo = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    follows(client, cleo, ada, accepted=False)

    assert is_on(client, bob, ada) is False
    on(client, bob, ada)
    on(client, bob, ada)
    assert is_on(client, bob, ada) is True
    # Ada never asked for one, and Bob's is his alone.
    assert is_on(client, ada, bob) is False

    # A request not accepted yet is not a follow; nor is none at all.
    waiting = client.put(bell(client, cleo, ada), headers=cleo)
    assert waiting.status_code == 422 and code(waiting) == "invalid_request"
    stranger = client.put(bell(client, ada, bob), headers=ada)
    assert stranger.status_code == 422 and code(stranger) == "invalid_request"
    assert is_on(client, cleo, ada) is False

    assert client.delete(bell(client, bob, ada), headers=bob).status_code == 204
    assert client.delete(bell(client, bob, ada), headers=bob).status_code == 204
    assert is_on(client, bob, ada) is False


def test_nobody_unknown_kept_apart_or_oneself(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    on(client, bob, ada)

    for path in (bell(client, bob, str(uuid4())), bell(client, bob, "not-an-id")):
        for call in (client.get, client.put, client.delete):
            assert call(path, headers=bob).status_code == 404
    mine = client.put(bell(client, bob, bob), headers=bob)
    assert mine.status_code == 422 and code(mine) == "invalid_request"

    block(client, ada, bob)
    for call in (client.get, client.put, client.delete):
        assert call(bell(client, bob, ada), headers=bob).status_code == 404


def test_the_bell_needs_an_account(client: TestClient) -> None:  # noqa: F811
    path = f"/users/{uuid4()}/live-bell"
    for call in (client.get, client.put, client.delete):
        assert call(path).status_code == 401


# --- The round ---


def test_a_round_with_nothing_to_tell_does_nothing(
    client: TestClient,  # noqa: F811
    expo: FakeExpo,
    caplog: pytest.LogCaptureFixture,
) -> None:
    with caplog.at_level(logging.DEBUG, logger="shaperoute_api.live_bells"):
        assert bells(client).tell_due() == 0
        ada, _ = listening(client, expo)
        assert bells(client).tell_due() == 0
    assert expo.sent == []
    assert [r for r in caplog.records if r.name == "shaperoute_api.live_bells"] == []


def test_who_turned_the_bell_on_is_told_when_the_person_starts(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = listening(client, expo, language="it")
    cleo = third(client)
    follows(client, cleo, ada)
    phone(client, cleo, EVE_PHONE)
    expo.sent.clear()

    share = made(client, ada)
    at(client, ada, share, wall, HOME)
    wall.t = START + 20 * timedelta(seconds=1)

    assert bells(client).tell_due() == 1
    (message,) = expo.sent
    # Bob only: Cleo follows Ada too, and never turned the bell on.
    assert message["to"] == BOB_PHONE
    assert message["body"] == "Runner_42 ha iniziato: Corsa"
    # The share to open, and never where Ada is.
    assert message["data"] == {"kind": "live_started", "share_id": share}
    assert "46.0" not in str(message)
    # Bob opens it as any live of somebody he follows.
    assert client.get(f"/live-shares/{share}", headers=bob).status_code == 200

    # The next round, and the one after, tell nobody again.
    assert bells(client).tell_due() == 0
    wall.t += MINUTE
    assert bells(client).tell_due() == 0
    assert len(expo.sent) == 1


def test_a_live_the_followers_do_not_see_rings_no_bell(
    client: TestClient,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _ = listening(client, expo)

    # A live of a link only: for who has the link, not for the followers.
    made(client, ada, link=True, audience_feed="none")

    assert bells(client).tell_due() == 0
    assert expo.sent == []


def test_once_a_day_for_the_same_person(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _ = listening(client, expo)
    first = made(client, ada)
    assert bells(client).tell_due() == 1
    assert client.delete(f"/me/live-shares/{first}", headers=ada).status_code == 204

    # Out again in the afternoon: the same day, no second notification.
    wall.t = START + timedelta(hours=8)
    made(client, ada)
    assert bells(client).tell_due() == 0
    assert len(expo.sent) == 1

    # And the day after, once more.
    wall.t = START + BELL_EVERY + MINUTE
    made(client, ada)
    assert bells(client).tell_due() == 1
    assert len(expo.sent) == 2


def test_a_bell_turned_on_late_does_not_tell_of_an_outing_long_begun(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    phone(client, bob, BOB_PHONE)
    made(client, ada)

    wall.t = START + STARTED_WITHIN + MINUTE
    on(client, bob, ada)
    expo.sent.clear()

    assert bells(client).tell_due() == 0
    assert expo.sent == []


def test_a_live_already_over_rings_no_bell(
    client: TestClient,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _ = listening(client, expo)
    share = made(client, ada)
    assert client.delete(f"/me/live-shares/{share}", headers=ada).status_code == 204

    assert bells(client).tell_due() == 0
    assert expo.sent == []


def test_a_live_finished_in_its_first_minutes_rings_no_bell(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _ = listening(client, expo)
    share = made(client, ada)
    at(client, ada, share, wall, HOME, state="finished")

    assert bells(client).tell_due() == 0
    assert expo.sent == []


def test_who_follows_after_the_start_hears_of_the_next_live_only(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # Ada starts a live for her followers; Bob follows her a moment later
    # and turns the bell on. That live is not his to open (the user's
    # choice 16): no bell tells him it exists, nor its sport.
    ada, bob = signed_up(client), other(client)
    first = made(client, ada)
    wall.t = START + MINUTE
    follows(client, bob, ada)
    on(client, bob, ada)
    phone(client, bob, BOB_PHONE)
    expo.sent.clear()

    assert bells(client).tell_due() == 0
    assert expo.sent == []
    assert client.get(f"/live-shares/{first}", headers=bob).status_code == 404

    # Her next live began after he followed: that one rings.
    assert client.delete(f"/me/live-shares/{first}", headers=ada).status_code == 204
    wall.t = START + 2 * MINUTE
    share = made(client, ada)
    assert bells(client).tell_due() == 1
    assert [message["data"]["share_id"] for message in expo.sent] == [share]


def test_a_live_for_everyone_rings_the_bell_of_who_follows(
    client: TestClient,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _ = listening(client, expo)
    made(client, ada, audience_feed="everyone")

    assert bells(client).tell_due() == 1
    assert [message["to"] for message in expo.sent] == [BOB_PHONE]


def test_with_push_turned_off_nothing_is_sent(
    client: TestClient,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = listening(client, expo)
    push_on(client, bob, on=False)
    made(client, ada)

    bells(client).tell_due()
    assert expo.sent == []


def test_a_follow_taken_back_silences_the_bell_and_deletes_it(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = listening(client, expo)
    assert rows(database) == 1
    wanted = public_id(client, ada)
    assert client.delete(f"/users/{wanted}/follow", headers=bob).is_success
    # Off at once for who asks, with its row still there.
    assert is_on(client, bob, ada) is False
    assert rows(database) == 1

    made(client, ada)

    # Asked again now, not when the bell was turned on.
    assert bells(client).tell_due() == 0
    assert expo.sent == []
    # The bell says off, and the round took its row away.
    assert is_on(client, bob, ada) is False
    assert rows(database) == 0


def test_never_across_a_block_either_way(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, bob = listening(client, expo)
    cleo = third(client)
    follows(client, cleo, ada)
    on(client, cleo, ada)
    phone(client, cleo, EVE_PHONE)
    expo.sent.clear()

    block(client, ada, bob)
    block(client, cleo, ada)
    made(client, ada)

    assert bells(client).tell_due() == 0
    assert expo.sent == []
    assert rows(database) == 0


@pytest.mark.parametrize("audience", ["followers", "everyone"])
def test_a_hidden_account_rings_no_bell_and_has_none(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,
    audience: str,
) -> None:
    ada, bob = listening(client, expo)
    made(client, ada, audience_feed=audience)
    with database.connect() as conn:
        conn.execute(
            "UPDATE users SET hidden_at = %s WHERE public_id = %s",
            (wall.t, public_id(client, ada)),
        )

    # Bob's follow is still there: only «kept apart» stops this bell.
    assert bells(client).tell_due() == 0
    assert expo.sent == []
    assert rows(database) == 1
    # And for Bob there is no such person: no bell to read, turn on or off.
    for call in (client.get, client.put, client.delete):
        assert call(bell(client, bob, ada), headers=bob).status_code == 404
    assert rows(database) == 1


def test_two_processes_ring_one_bell_once(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    ada, _ = listening(client, expo)
    made(client, ada)

    # One process has taken the row and has not committed yet: the round of
    # another, at the same moment, finds nothing to tell.
    with database.connect() as conn:
        taken = take_due(conn, wall.t)
        assert len(taken) == 1
        assert bells(client).tell_due() == 0
        assert expo.sent == []
    # After the commit the row says it was told: still nothing.
    assert bells(client).tell_due() == 0
    assert expo.sent == []


def test_who_asked_remind_me_of_a_planned_live_is_told_once(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
) -> None:
    # The day before the example race: the clock never goes back, and who
    # follows did so before each live began (the user's choice 16).
    wall.t = datetime(2026, 11, 14, 8, 0, tzinfo=UTC)
    ada, bob = listening(client, expo)
    cleo = third(client)
    follows(client, cleo, ada)
    on(client, cleo, ada)
    phone(client, cleo, EVE_PHONE)
    live = planned(client, ada)
    path = f"/planned-lives/{live['id']}/reminder"
    assert client.put(path, headers=bob).is_success
    expo.sent.clear()

    wall.t = datetime(2026, 11, 15, 8, 0, tzinfo=UTC)
    begun = started(client, ada, live)
    assert begun.status_code == 201

    # Bob asked «Remind me»: that told him. Cleo has the bell only.
    assert bells(client).tell_due() == 1
    sent: list[dict[str, Any]] = expo.sent
    assert sorted((m["to"], m["data"]["kind"]) for m in sent) == [
        (BOB_PHONE, "planned_live_started"),
        (EVE_PHONE, "live_started"),
    ]

    # «At most one a day» counts the reminder: out again in the afternoon,
    # nobody is told twice. The day after the bell rings for both.
    first = begun.json()["id"]
    assert client.delete(f"/me/live-shares/{first}", headers=ada).status_code == 204
    expo.sent.clear()
    wall.t += timedelta(hours=8)
    second = made(client, ada)
    assert bells(client).tell_due() == 0
    assert expo.sent == []
    assert client.delete(f"/me/live-shares/{second}", headers=ada).status_code == 204
    wall.t += BELL_EVERY
    made(client, ada)
    assert bells(client).tell_due() == 2
    assert sorted(m["to"] for m in expo.sent) == [BOB_PHONE, EVE_PHONE]


def said(caplog: pytest.LogCaptureFixture) -> list[str]:
    """What the bells wrote in the log, and nobody else's lines."""
    return [
        r.getMessage() for r in caplog.records if r.name == "shaperoute_api.live_bells"
    ]


def test_a_full_round_leaves_the_rest_to_the_next_and_says_how_many(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    expo: FakeExpo,
    caplog: pytest.LogCaptureFixture,
) -> None:
    ada, _ = listening(client, expo)
    cleo = third(client)
    follows(client, cleo, ada)
    on(client, cleo, ada)
    made(client, ada)
    with caplog.at_level(logging.WARNING, logger="shaperoute_api.live_bells"):
        with database.connect() as conn:
            first = take_due(conn, wall.t, limit=1)
        assert said(caplog) == ["live bells: a full round of 1, 1 left behind"]
        caplog.clear()
        # The next has room: the other bell, once, and nothing to say.
        with database.connect() as conn:
            second = take_due(conn, wall.t)
            assert take_due(conn, wall.t) == []
        assert said(caplog) == []
    assert len(first) == len(second) == 1
    assert first[0].user_id != second[0].user_id


def test_a_round_is_small_enough_not_to_hold_the_other_notifications() -> None:
    # One thread sends every notification: at most 50 of these in a row,
    # and still a thousand while a live counts as started.
    assert MAX_TOLD <= 50
    assert MAX_TOLD * (STARTED_WITHIN.total_seconds() / ROUND_EVERY_S) >= 1000
