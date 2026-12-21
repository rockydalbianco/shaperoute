"""«Your food list is ready.» (TASK-489 part M, ADR-0397 notes 10 and 11),
the push of a food photo's list, in a real PostgreSQL.

The user's choices of 2026-12-03: a push only, never a line in the bell
(the list lives half an hour), and only for a list with a food in it
(test_food_photos.py). The text never names a food and the data carry no
id: what the phone is sent passes through Expo's, Apple's and Google's
servers. It goes to the account's own phones, under «Push notifications».
"""

from __future__ import annotations

from fastapi.testclient import TestClient
from test_push import (
    PHONE,
    FakeExpo,
    client,  # noqa: F401  (the fixtures of the push's tests)
    clock,  # noqa: F401
    database,  # noqa: F401
    expo,  # noqa: F401
    later,  # noqa: F401
    push_on,
    pusher,  # noqa: F401
    put_token,
    signed_up,
    user_id,
)

from shaperoute_api.food_photos import list_ready_push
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

READY = PushEvent("food_list_ready", 1, 1, key="a-reading")


def test_it_is_a_push_to_oneself_and_nothing_else() -> None:
    # The account is told of its own list: it is its own "actor".
    assert "food_list_ready" in OWN_KINDS
    # A phone rings; no line in the bell, no line in the daily email.
    assert "food_list_ready" not in BELL_ONLY
    assert "food_list_ready" not in BELL_KINDS
    assert "food_list_ready" not in EMAIL_KINDS


def test_the_text_names_no_food_and_no_person() -> None:
    assert set(TEXTS["food_list_ready"]) == {"en", "de", "it", "es", "fr"}
    assert text_of(READY, "ada", "en") == "Your food list is ready."
    assert text_of(READY, "ada", "it") == "La lista dei cibi è pronta."
    assert text_of(READY, "ada", "pt") == "Your food list is ready."
    for text in TEXTS["food_list_ready"].values():
        assert "{" not in text


def test_the_data_say_what_it_is_and_nothing_else() -> None:
    # No person to open, and no id of a reading the server soon forgets.
    assert data_of(READY, "a-public-id", "ada") == {"kind": "food_list_ready"}


def test_the_account_s_own_phone_is_told_once_for_a_list(
    client: TestClient, pusher: Pusher, expo: FakeExpo  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    ada_id = user_id(client, ada)
    push_on(client, ada)
    assert put_token(client, ada, PHONE, language="it").status_code == 204
    tell = list_ready_push(client.app)  # type: ignore[arg-type]

    tell(ada_id, "first-reading")
    tell(ada_id, "first-reading")

    (message,) = expo.sent
    assert message["to"] == PHONE
    assert message["body"] == "La lista dei cibi è pronta."
    assert message["data"] == {"kind": "food_list_ready"}
    # The next photo's list is another event.
    tell(ada_id, "second-reading")
    assert len(expo.sent) == 2


def test_with_push_notifications_off_no_phone_is_told(
    client: TestClient, pusher: Pusher, expo: FakeExpo  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    assert put_token(client, ada, PHONE).status_code == 204
    push_on(client, ada, on=False)

    list_ready_push(client.app)(user_id(client, ada), "a-reading")  # type: ignore[arg-type]

    assert expo.sent == []
