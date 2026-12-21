"""The question for who asks to join a group (TASK-656, ADR-0490,
docs/GRUPPI.md §3, §11, §12), in a real PostgreSQL with Expo faked: the
limits and the checks of the two texts, who writes and who reads the
question, the answer needed from an app of now and missing from an app of
before, who reads the answers, and the answer gone with every decision,
with the group and with the account; never in a push or in the logs."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_runs import error, public_id, pushes, rows, signed_up
from test_groups import Ticking, asked, joined, made, ok, on, page
from test_push import FAST_HASHER, FakeExpo

from shaperoute_api.accounts import AccountError, Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.comments import CommentRejected
from shaperoute_api.db import Database
from shaperoute_api.expo_push import Expo
from shaperoute_api.group_join_question import (
    ANSWER_NEEDED,
    ANSWER_WRONG,
    MAX_ANSWER,
    MAX_QUESTION,
    PERSONAL_QUESTION,
    QUESTION_WRONG,
    AskingPageBody,
    JoinRequestBody,
    checked_answer,
    checked_question,
    personal,
)
from shaperoute_api.groups import ONLY_ADMIN
from shaperoute_api.notification_list import NotificationList
from shaperoute_api.push import Pusher

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
GROUPS_TS = REPO / "packages" / "shared-types" / "src" / "groups.ts"
Headers = dict[str, str]

QUESTION = "What pace do you usually run?"
ANSWER = "About 5:30 per km, 10 to 15 km on Saturdays."


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


@pytest.fixture
def expo() -> FakeExpo:
    return FakeExpo()


@pytest.fixture
def client(database: Database, expo: FakeExpo) -> TestClient:
    """As in test_groups.py: the clock a second later at each reading, the
    pushes sent at once to the fake Expo."""
    accounts = Accounts(database, now=Ticking(), hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    pusher = Pusher(
        database, Expo(send=expo), run=lambda task: task(), later=lambda *_: None
    )
    pusher.listeners.append(NotificationList(database, accounts.now).record)
    app.state.pusher = pusher
    return TestClient(app)


def ask(client: TestClient, headers: Headers, group_id: str, **body: Any) -> Any:
    """«Join» from an app of now, with a body."""
    return client.put(f"/groups/{group_id}/membership", json=body, headers=headers)


def write(client: TestClient, headers: Headers, group_id: str, question: Any) -> Any:
    return client.put(
        f"/groups/{group_id}/join-question",
        json={"question": question},
        headers=headers,
    )


def question(client: TestClient, headers: Headers, group_id: str) -> Any:
    answer = client.get(f"/groups/{group_id}/join-question", headers=headers)
    assert answer.status_code == 200, answer.text
    return answer.json()["question"]


def answers(client: TestClient, headers: Headers, group_id: str) -> dict[str, Any]:
    listed = client.get(f"/groups/{group_id}/requests", headers=headers)
    assert listed.status_code == 200, listed.text
    AskingPageBody.model_validate(listed.json())
    return {one["username"]: one["answer"] for one in listed.json()["people"]}


def asking_group(client: TestClient, admin: Headers, **changes: Any) -> str:
    """A group one asks to join, with the question."""
    group = made(client, admin, **changes)
    ok_question = write(client, admin, group["id"], QUESTION)
    assert ok_question.status_code == 200, ok_question.text
    return str(group["id"])


def kept_answers(database: Database) -> list[Any]:
    kept = rows(database, "SELECT answer FROM group_requests ORDER BY created_at")
    return [one["answer"] for one in kept]


def made_public(client: TestClient, admin: Headers, group_id: str) -> None:
    changed = client.put(
        f"/groups/{group_id}", json=asked(access="public"), headers=admin
    )
    assert changed.status_code == 200, changed.text


# --- Without the database ---


def test_the_examples_are_the_bodies() -> None:
    JoinRequestBody.model_validate(_load("group-join-request.json"))
    AskingPageBody.model_validate(_load("group-askers.json"))


def test_the_app_knows_the_same_limits_and_words() -> None:
    source = GROUPS_TS.read_text(encoding="utf-8")
    assert f"export const GROUP_JOIN_QUESTION_MAX = {MAX_QUESTION};" in source
    assert f"export const GROUP_JOIN_ANSWER_MAX = {MAX_ANSWER};" in source
    assert f'"{PERSONAL_QUESTION}"' in source
    assert f'"{ANSWER_NEEDED}"' in source


@pytest.mark.parametrize(
    "text",
    [
        "What's your phone number?",
        "Your WhatsApp?",
        "Write me at ada@example.com",
        "See https://example.com first",
        "Read www.example.org first",
        "Call +39 333 123 4567",
        "Call 0461.123456",
        "What's your address?",
        "Your e-mail?",
        "Date of birth?",
        "Any health problems?",
        "Qual è il tuo numero di telefono?",
        "Il tuo indirizzo?",
        "Prendi farmaci?",
        "Wie ist deine Telefonnummer?",
        "Dein Geburtsdatum?",
        "Ton numéro de téléphone ?",
        "As-tu des problèmes de santé ?",
        "¿Cuál es tu dirección?",
        "¿Tu fecha de nacimiento?",
        "¿Tomas medicamentos?",
    ],
)
def test_a_question_asking_for_personal_details_is_refused(text: str) -> None:
    assert personal(text)
    with pytest.raises(AccountError) as refused:
        checked_question(text)
    assert refused.value.message == PERSONAL_QUESTION


@pytest.mark.parametrize(
    "text",
    [
        QUESTION,
        "How far do you run on a Saturday, 10-15 km or more?",
        "Have you flown in Feltre before, since 2026?",
        "A che ritmo corri di solito?",
        "In welchem Tempo läufst du meistens?",
        "À quelle allure cours-tu d'habitude ?",
        "¿A qué ritmo sueles correr?",
        "Are you handy with a bike pump?",
    ],
)
def test_a_question_about_the_sport_passes(text: str) -> None:
    assert not personal(text)
    assert checked_question(f"  {text} ") == text


def test_a_question_is_one_line_within_its_limit() -> None:
    assert checked_question(None) is None
    assert checked_question("   ") is None
    assert checked_question("x" * MAX_QUESTION) == "x" * MAX_QUESTION
    for wrong in ("x" * (MAX_QUESTION + 1), "Pace?\nDistance?"):
        with pytest.raises(AccountError) as refused:
            checked_question(wrong)
        assert refused.value.message == QUESTION_WRONG
    with pytest.raises(CommentRejected):
        checked_question("Sei un idiota?")


def test_an_answer_is_needed_only_when_the_group_asks() -> None:
    assert checked_answer("Anything", None) is None
    assert checked_answer(None, None) is None
    for missing in (None, "", "   "):
        with pytest.raises(AccountError) as refused:
            checked_answer(missing, QUESTION)
        assert refused.value.message == ANSWER_NEEDED
    assert checked_answer(f" {ANSWER} ", QUESTION) == ANSWER
    assert checked_answer("x" * MAX_ANSWER, QUESTION) == "x" * MAX_ANSWER
    for wrong in ("x" * (MAX_ANSWER + 1), "5:30\n12 km"):
        with pytest.raises(AccountError) as refused:
            checked_answer(wrong, QUESTION)
        assert refused.value.message == ANSWER_WRONG
    with pytest.raises(CommentRejected):
        checked_answer("idiota", QUESTION)


# --- Who writes the question, who reads it ---


def test_only_the_admin_writes_the_question(client: TestClient) -> None:
    ada, bob, cleo = (signed_up(client, n) for n in ("ada", "bob", "cleo"))
    group = made(client, ada)
    for who in (bob, cleo):
        joined(client, who, group["id"])
        ok(on(client, "PUT", ada, group["id"], f"requests/{public_id(client, who)}"))
    ok(
        client.put(
            f"/groups/{group['id']}/members/{public_id(client, bob)}/role",
            json={"role": "coadmin"},
            headers=ada,
        )
    )
    for who in (bob, cleo):
        refused = write(client, who, group["id"], QUESTION)
        assert error(refused, 403, "http_error") == ONLY_ADMIN
    written = write(client, ada, group["id"], f" {QUESTION} ")
    assert written.status_code == 200, written.text
    assert written.json() == {"question": QUESTION}
    personal_one = write(client, ada, group["id"], "Your phone number?")
    assert error(personal_one, 422) == PERSONAL_QUESTION
    assert error(write(client, ada, group["id"], "x" * 121), 422) == QUESTION_WRONG
    assert error(write(client, ada, group["id"], "idiota?"), 422, "comment_rejected")
    assert question(client, ada, group["id"]) == QUESTION
    taken = write(client, ada, group["id"], None)
    assert taken.json() == {"question": None}
    assert question(client, ada, group["id"]) is None


def test_the_question_is_read_by_who_may_ask_and_the_admins(
    client: TestClient,
) -> None:
    ada, bob, cleo, dan = (signed_up(client, n) for n in ("ada", "bob", "cleo", "dan"))
    group_id = asking_group(client, ada)
    for who in (bob, cleo):
        joined(client, who, group_id)
        ok(on(client, "PUT", ada, group_id, f"requests/{public_id(client, who)}"))
    ok(
        client.put(
            f"/groups/{group_id}/members/{public_id(client, bob)}/role",
            json={"role": "coadmin"},
            headers=ada,
        )
    )
    assert question(client, ada, group_id) == QUESTION
    assert question(client, bob, group_id) == QUESTION
    assert question(client, dan, group_id) == QUESTION
    # A member asks no more; a public group asks nobody.
    assert question(client, cleo, group_id) is None
    made_public(client, ada, group_id)
    assert question(client, dan, group_id) is None
    assert question(client, ada, group_id) == QUESTION


# --- The answer ---


def test_an_app_of_now_answers_and_the_admins_read_it(
    client: TestClient, expo: FakeExpo, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    ada = signed_up(client, "ada", push=True)
    bob = signed_up(client, "bob", push=True)
    cleo = signed_up(client, "cleo", push=True)
    group_id = asking_group(client, ada)
    joined(client, bob, group_id)
    ok(on(client, "PUT", ada, group_id, f"requests/{public_id(client, bob)}"))
    ok(
        client.put(
            f"/groups/{group_id}/members/{public_id(client, bob)}/role",
            json={"role": "coadmin"},
            headers=ada,
        )
    )
    expo.sent.clear()
    assert error(ask(client, cleo, group_id), 422) == ANSWER_NEEDED
    assert error(ask(client, cleo, group_id, answer="  "), 422) == ANSWER_NEEDED
    assert error(ask(client, cleo, group_id, answer="idiota"), 422, "comment_rejected")
    assert page(client, cleo, group_id)["me"] == "none"
    assert pushes(expo) == []
    sent = ask(client, cleo, group_id, answer=f" {ANSWER} ")
    assert sent.status_code == 200, sent.text
    assert sent.json() == {"me": "requested"}
    # Twice is once: the first answer stays.
    again = ask(client, cleo, group_id, answer="Something else.")
    assert again.json() == {"me": "requested"}
    assert answers(client, ada, group_id) == {"cleo": ANSWER}
    assert answers(client, bob, group_id) == {"cleo": ANSWER}
    # The push says who asked, never the answer.
    text = "cleo asked to join Dolomites Saturday Hikers."
    assert sorted(m[1] for m in pushes(expo)) == [text, text]
    assert ANSWER not in json.dumps(expo.sent)
    assert ANSWER not in caplog.text
    # Who asked does not read the requests.
    listed = client.get(f"/groups/{group_id}/requests", headers=cleo)
    assert listed.status_code == 403


def test_an_app_of_before_asks_without_an_answer(
    client: TestClient, database: Database
) -> None:
    ada, bob, cleo = (signed_up(client, n) for n in ("ada", "bob", "cleo"))
    group_id = asking_group(client, ada)
    # No body, as the apps on the phones today: the request goes, and the
    # admins see that there is no answer.
    assert joined(client, bob, group_id) == "requested"
    # A group without a question: «Join» as today, and an answer sent
    # anyway is not kept.
    plain = made(client, ada, name="Lake Walkers")
    assert joined(client, cleo, plain["id"]) == "requested"
    ok(client.delete(f"/groups/{plain['id']}/membership", headers=cleo))
    sent = ask(client, cleo, plain["id"], answer=ANSWER)
    assert sent.json() == {"me": "requested"}
    assert answers(client, ada, group_id) == {"bob": None}
    assert answers(client, ada, plain["id"]) == {"cleo": None}
    assert kept_answers(database) == [None, None]


def test_the_answer_is_gone_with_every_decision(
    client: TestClient, database: Database
) -> None:
    ada = signed_up(client, "ada")
    bob, cleo, dan, eve, fay = (
        signed_up(client, n) for n in ("bob", "cleo", "dan", "eve", "fay")
    )
    group_id = asking_group(client, ada)
    for who in (bob, cleo, dan, eve):
        assert ask(client, who, group_id, answer=ANSWER).status_code == 200
    assert kept_answers(database) == [ANSWER] * 4
    ok(on(client, "PUT", ada, group_id, f"requests/{public_id(client, bob)}"))
    ok(on(client, "DELETE", ada, group_id, f"requests/{public_id(client, cleo)}"))
    ok(client.delete(f"/groups/{group_id}/membership", headers=dan))
    ok(on(client, "PUT", ada, group_id, f"invites/{public_id(client, eve)}"))
    assert kept_answers(database) == []
    # The group made public lets in who asked, and their answers go.
    assert ask(client, fay, group_id, answer=ANSWER).status_code == 200
    made_public(client, ada, group_id)
    assert kept_answers(database) == []
    # Changing or taking the question away keeps the answers waiting.
    other = asking_group(client, ada, name="Lake Walkers")
    assert ask(client, cleo, other, answer=ANSWER).status_code == 200
    assert write(client, ada, other, None).status_code == 200
    assert answers(client, ada, other) == {"cleo": ANSWER}


def test_the_answer_is_gone_with_the_group(
    client: TestClient, database: Database
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    group_id = asking_group(client, ada)
    assert ask(client, bob, group_id, answer=ANSWER).status_code == 200
    ok(client.delete(f"/groups/{group_id}", headers=ada))
    assert kept_answers(database) == []


def test_the_answer_is_gone_with_the_account(
    client: TestClient, database: Database
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    group_id = asking_group(client, ada)
    assert ask(client, bob, group_id, answer=ANSWER).status_code == 200
    ok(client.delete("/me", headers=bob))
    assert kept_answers(database) == []
    assert answers(client, ada, group_id) == {}
