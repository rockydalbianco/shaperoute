"""Yoga classes held by teachers, in a real PostgreSQL (TASK-548 part A,
ADR-0432, docs/API.md «Yoga classes»): nobody publishes while no account is
a teacher; only a teacher creates, changes and cancels, and only its own;
the limits of the fields, the link https:// only; the seats, a full class
409 also for two at once; the link only to who booked and to the teacher,
from 15 minutes before the start to the end; the teacher reads only name
and picture of who booked; blocks; times in UTC; the account deleted."""

from __future__ import annotations

import json
import threading
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import errors as pg_errors
from route_engine.network import FileSource
from test_push import FAST_HASHER

from shaperoute_api.accounts import AccountError, Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.yoga_classes import (
    ABOUT_WRONG,
    BOOK_BEFORE,
    CANCELLED,
    FULL,
    LINK_BEFORE,
    LINK_WRONG,
    MAX_ABOUT,
    MAX_LINK,
    MAX_MINUTES,
    MAX_SEATS,
    MAX_TITLE,
    MAX_UPCOMING,
    MIN_MINUTES,
    NO_CLASS,
    NOT_A_TEACHER,
    SEATS_TAKEN,
    STARTED,
    TEACHER_HOLDS,
    TITLE_WRONG,
    TOO_MANY,
    WHEN_WRONG,
    MyYogaClassesBody,
    YogaClassBody,
    YogaClassBookingsBody,
    YogaClasses,
    YogaClassesBody,
    YogaClassRequestBody,
    YogaTeacherMeBody,
)
from shaperoute_api.yoga_teachers import switch_on

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
TYPES_TS = REPO / "packages" / "shared-types" / "src" / "yogaClasses.ts"

NOW = datetime(2026, 12, 3, 12, 0, tzinfo=UTC)
SECOND = timedelta(seconds=1)
MINUTE = timedelta(minutes=1)
HOUR = timedelta(hours=1)
DAY = timedelta(days=1)
LINK = "https://meet.example.com/ada-morning-flow"
NOBODY = uuid4()
# How long the two bookings at once may take to queue behind the lock.
QUEUE_S = 20.0
Headers = dict[str, str]


class WallClock:
    """The API's clock, moved by hand."""

    def __init__(self) -> None:
        self.t = NOW

    def __call__(self) -> datetime:
        return self.t


@pytest.fixture
def wall() -> WallClock:
    return WallClock()


@pytest.fixture
def database(database_url: str) -> Database:
    database = Database(database_url)
    database.migrate()
    return database


@pytest.fixture
def client(database: Database, wall: WallClock) -> TestClient:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    return TestClient(app)


def signed_up(client: TestClient, name: str) -> Headers:
    body = {
        **json.loads((FIXTURES / "sign-up-request.json").read_text(encoding="utf-8")),
        "email": f"{name}@example.com",
        "username": name,
    }
    answer = client.post("/accounts", json=body)
    assert answer.status_code == 201, answer.text
    return {"Authorization": f"Bearer {answer.json()['token']}"}


def teacher(
    client: TestClient, database: Database, wall: WallClock, name: str, **more: Any
) -> Headers:
    """A new account, switched on as a teacher as the command does."""
    headers = signed_up(client, name)
    switch_on(database, name, wall(), **more)
    return headers


def asked(starts_in: timedelta = DAY, **changes: Any) -> dict[str, Any]:
    """A class as a teacher writes it, starting `starts_in` after NOW."""
    return {
        "title": "Morning flow",
        "about": "Slow and steady.\nBring a mat.",
        "starts_at": (NOW + starts_in).isoformat(),
        "minutes": 60,
        "level": "gentle",
        "language": "en",
        "seats": 8,
        "link": LINK,
        **changes,
    }


def create(client: TestClient, headers: Headers, **changes: Any) -> Any:
    return client.post("/yoga-classes", json=asked(**changes), headers=headers)


def made(client: TestClient, headers: Headers, **changes: Any) -> dict[str, Any]:
    answer = create(client, headers, **changes)
    assert answer.status_code == 201, answer.text
    return dict(answer.json())


def change(client: TestClient, headers: Headers, class_id: str, **changes: Any) -> Any:
    body = asked(**changes)
    if changes.get("link", "") is None:
        del body["link"]
    return client.put(f"/yoga-classes/{class_id}", json=body, headers=headers)


def error(answer: Any, status: int, code: str = "invalid_request") -> str:
    assert answer.status_code == status, answer.text
    detail = answer.json()["error"]
    assert detail["code"] == code
    return str(detail["message"])


def book(client: TestClient, headers: Headers, class_id: str) -> Any:
    return client.put(f"/yoga-classes/{class_id}/booking", headers=headers)


def booked(client: TestClient, headers: Headers, class_id: str) -> None:
    answer = book(client, headers, class_id)
    assert answer.status_code == 204, answer.text


def unbook(client: TestClient, headers: Headers, class_id: str) -> Any:
    return client.delete(f"/yoga-classes/{class_id}/booking", headers=headers)


def detail(client: TestClient, headers: Headers, class_id: str) -> dict[str, Any]:
    answer = client.get(f"/yoga-classes/{class_id}", headers=headers)
    assert answer.status_code == 200, answer.text
    return dict(YogaClassBody.model_validate(answer.json()).model_dump(mode="json"))


def listed(client: TestClient, headers: Headers) -> list[dict[str, Any]]:
    answer = client.get("/yoga-classes", headers=headers)
    assert answer.status_code == 200, answer.text
    YogaClassesBody.model_validate(answer.json())
    return list(answer.json()["classes"])


def mine(client: TestClient, headers: Headers) -> dict[str, list[dict[str, Any]]]:
    answer = client.get("/me/yoga-classes", headers=headers)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def titles(classes: list[dict[str, Any]]) -> list[str]:
    return [one["title"] for one in classes]


def block(client: TestClient, who: Headers, whom: Headers) -> None:
    whom_id = client.get("/me", headers=whom).json()["public_id"]
    answer = client.put(f"/users/{whom_id}/block", headers=who)
    assert answer.status_code == 204, answer.text


def rows(database: Database, query: str, *values: Any) -> list[dict[str, Any]]:
    with database.connect() as conn:
        return [dict(row) for row in conn.execute(query, values).fetchall()]


def user_id(database: Database, name: str) -> int:
    (row,) = rows(database, "SELECT id FROM users WHERE username = %s", name)
    return int(row["id"])


# --- Off while nobody is a teacher ---


def test_nobody_publishes_while_no_account_is_a_teacher(
    client: TestClient, database: Database
) -> None:
    bob = signed_up(client, "bob")
    assert error(create(client, bob), 403, "http_error") == NOT_A_TEACHER
    assert rows(database, "SELECT 1 FROM yoga_classes") == []
    assert listed(client, bob) == []
    assert mine(client, bob) == {"booked": [], "teaching": []}
    answer = client.get("/me/yoga-teacher", headers=bob)
    assert answer.json() == {"teacher": False, "about": None}


def test_a_teacher_reads_it_is_one(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada", about="Hatha since 2012.")
    answer = client.get("/me/yoga-teacher", headers=ada)
    assert answer.status_code == 200
    assert YogaTeacherMeBody.model_validate(answer.json()).teacher
    # The day the papers were checked stays on the server.
    assert answer.json() == {"teacher": True, "about": "Hatha since 2012."}


# --- A class ---


def test_a_teacher_publishes_a_class_and_the_others_read_it(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada", about="Hatha since 2012.")
    bob = signed_up(client, "bob")
    answer = create(client, ada)
    assert answer.status_code == 201, answer.text
    lesson = answer.json()
    assert UUID(lesson["id"])
    ada_id = client.get("/me", headers=ada).json()["public_id"]
    assert lesson == {
        "id": lesson["id"],
        "title": "Morning flow",
        "about": "Slow and steady.\nBring a mat.",
        "starts_at": "2026-12-04T12:00:00Z",
        "minutes": 60,
        "level": "gentle",
        "language": "en",
        "seats": 8,
        "booked": 0,
        "seats_left": 8,
        "status": "upcoming",
        "teacher": {
            "public_id": ada_id,
            "username": "ada",
            "photo": None,
            "photo_url": None,
            "about": "Hatha since 2012.",
        },
        "i_booked": False,
        "mine": True,
        "link_opens_at": "2026-12-04T11:45:00Z",
        "link": None,
    }
    # The link is not in the answer of who wrote it either, a day before.
    assert LINK not in answer.text
    seen = detail(client, bob, lesson["id"])
    assert seen == {**lesson, "mine": False}
    assert listed(client, bob) == [seen]
    assert listed(client, ada) == [lesson]


def test_times_are_instants_answered_in_utc(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    lesson = made(client, ada, starts_at="2026-12-10T19:30:00+01:00")
    assert lesson["starts_at"] == "2026-12-10T18:30:00Z"
    assert lesson["link_opens_at"] == "2026-12-10T18:15:00Z"
    (row,) = rows(database, "SELECT starts_at FROM yoga_classes")
    assert row["starts_at"] == datetime(2026, 12, 10, 18, 30, tzinfo=UTC)
    # A time without its offset is no instant.
    error(create(client, ada, starts_at="2026-12-10T19:30:00"), 422)


@pytest.mark.parametrize(
    ("changes", "wrong"),
    [
        ({"title": ""}, TITLE_WRONG),
        ({"title": "   "}, TITLE_WRONG),
        ({"title": "x" * (MAX_TITLE + 1)}, TITLE_WRONG),
        ({"title": "two\nlines"}, TITLE_WRONG),
        ({"about": "x" * (MAX_ABOUT + 1)}, ABOUT_WRONG),
        ({"about": "a\x00b"}, ABOUT_WRONG),
        ({"starts_in": 29 * MINUTE}, WHEN_WRONG),
        ({"starts_in": 60 * DAY + MINUTE}, WHEN_WRONG),
        ({"minutes": 14}, None),
        ({"minutes": 181}, None),
        ({"seats": 0}, None),
        ({"seats": MAX_SEATS + 1}, None),
        ({"level": "hard"}, None),
        ({"language": "pt"}, None),
        ({"price": 10}, None),
    ],
)
def test_the_limits_of_a_class(
    client: TestClient,
    database: Database,
    wall: WallClock,
    changes: dict[str, Any],
    wrong: str | None,
) -> None:
    ada = teacher(client, database, wall, "ada")
    message = error(create(client, ada, **changes), 422)
    if wrong is not None:
        assert message == wrong
    assert rows(database, "SELECT 1 FROM yoga_classes") == []


def test_the_widest_class_is_taken(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    lesson = made(
        client,
        ada,
        title="  " + "x" * MAX_TITLE + "  ",
        about=None,
        starts_in=60 * DAY,
        minutes=180,
        seats=MAX_SEATS,
        level="intense",
        language="it",
        link="https://" + "a" * (MAX_LINK - len("https://")),
    )
    assert lesson["title"] == "x" * MAX_TITLE
    assert lesson["about"] is None
    one = made(client, ada, starts_in=30 * MINUTE, minutes=15, seats=1, about="  ")
    assert (one["seats"], one["about"]) == (1, None)


@pytest.mark.parametrize(
    "link",
    [
        "http://meet.example.com/ada",
        "meet.example.com/ada",
        "ftp://meet.example.com/ada",
        "HTTPS://meet.example.com/ada",
        "https://",
        "https:///ada",
        "https://meet.example.com/a da",
        "https://meet.example.com/a\nda",
        "javascript:alert(1)",
        "https://" + "a" * (MAX_LINK - len("https://") + 1),
        "",
    ],
)
def test_the_link_is_https_only(
    client: TestClient, database: Database, wall: WallClock, link: str
) -> None:
    ada = teacher(client, database, wall, "ada")
    assert error(create(client, ada, link=link), 422) == LINK_WRONG
    lesson = made(client, ada)
    assert error(change(client, ada, lesson["id"], link=link), 422) == LINK_WRONG
    assert [r["link"] for r in rows(database, "SELECT link FROM yoga_classes")] == [
        LINK
    ]


def test_the_database_refuses_a_link_that_is_not_https(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    made(client, ada)
    with pytest.raises(pg_errors.CheckViolation), database.connect() as conn:
        conn.execute("UPDATE yoga_classes SET link = 'http://meet.example.com/ada'")


@pytest.mark.parametrize("field", ["title", "about"])
def test_the_texts_pass_the_filter_of_the_comments(
    client: TestClient, database: Database, wall: WallClock, field: str
) -> None:
    ada = teacher(client, database, wall, "ada")
    error(create(client, ada, **{field: "che merda"}), 422, "comment_rejected")
    lesson = made(client, ada)
    answer = change(client, ada, lesson["id"], **{field: "che merda"})
    error(answer, 422, "comment_rejected")


def test_a_teacher_has_twenty_classes_to_come_at_most(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    first = made(client, ada, starts_in=HOUR)
    for n in range(1, MAX_UPCOMING):
        made(client, ada, starts_in=DAY + n * HOUR)
    assert error(create(client, ada), 422) == TOO_MANY
    # One cancelled makes room for one.
    assert client.delete(f"/yoga-classes/{first['id']}", headers=ada).status_code == 204
    made(client, ada)
    assert error(create(client, ada), 422) == TOO_MANY


# --- Only a teacher, and only its own ---


def test_only_its_teacher_changes_and_cancels_a_class(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    cleo = teacher(client, database, wall, "cleo")
    bob = signed_up(client, "bob")
    lesson = made(client, ada)
    path = f"/yoga-classes/{lesson['id']}"
    # Who is not a teacher: 403.
    assert error(change(client, bob, lesson["id"]), 403, "http_error") == NOT_A_TEACHER
    answer = client.delete(path, headers=bob)
    assert error(answer, 403, "http_error") == NOT_A_TEACHER
    # Another teacher: 404, as for a class that is not there.
    answer = change(client, cleo, lesson["id"], title="Cleo's now")
    assert error(answer, 404, "http_error") == NO_CLASS
    assert error(client.delete(path, headers=cleo), 404, "http_error") == NO_CLASS
    for other in (bob, cleo):
        answer = client.get(f"{path}/bookings", headers=other)
        assert error(answer, 404, "http_error") == NO_CLASS
    assert detail(client, bob, lesson["id"]) == {**lesson, "mine": False}
    # No class with that id.
    for answer in (
        change(client, ada, str(NOBODY)),
        client.delete(f"/yoga-classes/{NOBODY}", headers=ada),
        client.get(f"/yoga-classes/{NOBODY}", headers=ada),
        client.get(f"/yoga-classes/{NOBODY}/bookings", headers=ada),
        book(client, bob, str(NOBODY)),
        unbook(client, bob, str(NOBODY)),
    ):
        assert error(answer, 404, "http_error") == NO_CLASS


def test_a_teacher_switched_off_publishes_no_more(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    lesson = made(client, ada)
    with database.connect() as conn:
        conn.execute("DELETE FROM yoga_teachers")
    assert error(create(client, ada), 403, "http_error") == NOT_A_TEACHER
    assert error(change(client, ada, lesson["id"]), 403, "http_error") == NOT_A_TEACHER
    answer = client.delete(f"/yoga-classes/{lesson['id']}", headers=ada)
    assert error(answer, 403, "http_error") == NOT_A_TEACHER


def test_a_class_changes_before_its_start(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob, dan = signed_up(client, "bob"), signed_up(client, "dan")
    lesson = made(client, ada, starts_in=2 * HOUR)
    for who in (bob, dan):
        booked(client, who, lesson["id"])
    wall.t = NOW + HOUR + 40 * MINUTE
    # The same time, twenty minutes from now, is not checked again; the
    # link left out stays.
    answer = change(
        client,
        ada,
        lesson["id"],
        starts_in=2 * HOUR,
        title="Evening flow",
        about=None,
        minutes=45,
        level="moderate",
        language="de",
        seats=2,
        link=None,
    )
    assert answer.status_code == 200, answer.text
    assert answer.json() == {
        **lesson,
        "title": "Evening flow",
        "about": None,
        "minutes": 45,
        "level": "moderate",
        "language": "de",
        "seats": 2,
        "booked": 2,
        "seats_left": 0,
    }
    assert [r["link"] for r in rows(database, "SELECT link FROM yoga_classes")] == [
        LINK
    ]
    # The seats are never fewer than who booked.
    answer = change(client, ada, lesson["id"], starts_in=2 * HOUR, seats=1)
    assert error(answer, 422) == SEATS_TAKEN
    # A new time is from 30 minutes from now.
    answer = change(client, ada, lesson["id"], starts_in=2 * HOUR + 9 * MINUTE)
    assert error(answer, 422) == WHEN_WRONG
    other = "https://meet.example.com/another-room"
    answer = change(client, ada, lesson["id"], starts_in=3 * HOUR, link=other)
    assert answer.status_code == 200, answer.text
    assert answer.json()["starts_at"] == "2026-12-03T15:00:00Z"
    assert rows(database, "SELECT link FROM yoga_classes") == [{"link": other}]
    # Once started, nothing changes and nothing is cancelled.
    wall.t = NOW + 3 * HOUR
    assert error(change(client, ada, lesson["id"], starts_in=5 * HOUR), 422) == STARTED
    answer = client.delete(f"/yoga-classes/{lesson['id']}", headers=ada)
    assert error(answer, 422) == STARTED


def test_a_class_cancelled_stays_to_read_and_out_of_the_list(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob, dan = signed_up(client, "bob"), signed_up(client, "dan")
    lesson = made(client, ada, starts_in=2 * HOUR)
    booked(client, bob, lesson["id"])
    path = f"/yoga-classes/{lesson['id']}"
    assert client.delete(path, headers=ada).status_code == 204
    # Twice is once.
    assert client.delete(path, headers=ada).status_code == 204
    assert listed(client, bob) == []
    assert detail(client, bob, lesson["id"])["status"] == "cancelled"
    assert detail(client, dan, lesson["id"])["status"] == "cancelled"
    # Who booked learns it in «Today»; the teacher's list lets it go.
    assert [c["status"] for c in mine(client, bob)["booked"]] == ["cancelled"]
    assert mine(client, ada)["teaching"] == []
    assert error(book(client, dan, lesson["id"]), 422) == CANCELLED
    assert error(change(client, ada, lesson["id"]), 422) == CANCELLED
    # No link for a class cancelled, also when it would have been on.
    wall.t = NOW + 2 * HOUR
    for who in (ada, bob):
        assert detail(client, who, lesson["id"])["link"] is None
    # «Cancel booking» still frees the seat.
    assert unbook(client, bob, lesson["id"]).status_code == 204
    assert mine(client, bob)["booked"] == []


# --- The seats ---


def test_a_seat_is_booked_once_and_given_back(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob = signed_up(client, "bob")
    lesson = made(client, ada, seats=3, starts_in=2 * HOUR)
    assert book(client, bob, lesson["id"]).status_code == 204
    assert book(client, bob, lesson["id"]).status_code == 204
    seen = detail(client, bob, lesson["id"])
    assert (seen["booked"], seen["seats_left"], seen["i_booked"]) == (1, 2, True)
    assert detail(client, ada, lesson["id"])["i_booked"] is False
    assert unbook(client, bob, lesson["id"]).status_code == 204
    assert unbook(client, bob, lesson["id"]).status_code == 204
    seen = detail(client, bob, lesson["id"])
    assert (seen["booked"], seen["seats_left"], seen["i_booked"]) == (0, 3, False)
    # The teacher holds the class.
    assert error(book(client, ada, lesson["id"]), 422) == TEACHER_HOLDS
    # From the start on, no new booking.
    wall.t = NOW + 2 * HOUR
    assert error(book(client, bob, lesson["id"]), 422) == BOOK_BEFORE
    assert rows(database, "SELECT 1 FROM yoga_class_bookings") == []


def test_a_full_class_answers_409(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob, cleo, dan = (signed_up(client, n) for n in ("bob", "cleo", "dan"))
    lesson = made(client, ada, seats=2)
    booked(client, bob, lesson["id"])
    booked(client, cleo, lesson["id"])
    assert error(book(client, dan, lesson["id"]), 409, "http_error") == FULL
    # Who has a seat already keeps it, also when the class is full.
    assert book(client, bob, lesson["id"]).status_code == 204
    seen = detail(client, dan, lesson["id"])
    assert (seen["booked"], seen["seats_left"], seen["i_booked"]) == (2, 0, False)
    # A seat given back is free for the next.
    assert unbook(client, cleo, lesson["id"]).status_code == 204
    booked(client, dan, lesson["id"])
    assert error(book(client, cleo, lesson["id"]), 409, "http_error") == FULL


def _queued(database_url: str, waiting: int) -> None:
    """Returns once `waiting` sessions of this database wait for a lock."""
    deadline = time.monotonic() + QUEUE_S
    with psycopg.connect(database_url, autocommit=True) as conn:
        while True:
            row = conn.execute(
                "SELECT count(*) FROM pg_stat_activity"
                " WHERE datname = current_database() AND wait_event_type = 'Lock'"
            ).fetchone()
            assert row is not None
            if row[0] == waiting:
                return
            assert time.monotonic() < deadline, f"{row[0]} waiting, not {waiting}"
            time.sleep(0.02)


def test_two_at_once_for_the_last_seat_get_one(
    client: TestClient, database: Database, database_url: str, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    signed_up(client, "bob")
    signed_up(client, "cleo")
    lesson = made(client, ada, seats=1)
    classes = YogaClasses(database, wall)
    results: list[int] = []

    def ask(name: str) -> None:
        try:
            classes.book(user_id(database, name), UUID(lesson["id"]))
            results.append(204)
        except AccountError as refused:
            results.append(refused.status)

    threads = [threading.Thread(target=ask, args=(n,)) for n in ("bob", "cleo")]
    # The class's row is held: both bookings stop at it before they count
    # the seats, and go on one after the other once it is let go. A booking
    # that did not lock the row would never queue here.
    with psycopg.connect(database_url) as holder:
        holder.execute(
            "SELECT 1 FROM yoga_classes WHERE id = %s FOR UPDATE", (lesson["id"],)
        )
        for thread in threads:
            thread.start()
        _queued(database_url, 2)
    for thread in threads:
        thread.join(QUEUE_S)
        assert not thread.is_alive()
    assert sorted(results) == [204, 409]
    assert len(rows(database, "SELECT 1 FROM yoga_class_bookings")) == 1
    assert detail(client, ada, lesson["id"])["seats_left"] == 0


# --- The link ---


def test_the_link_is_for_who_booked_and_the_teacher_shortly_before_to_the_end(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob, cleo = signed_up(client, "bob"), signed_up(client, "cleo")
    lesson = made(client, ada, starts_in=2 * HOUR, minutes=60)
    booked(client, bob, lesson["id"])
    start = NOW + 2 * HOUR
    end = start + 60 * MINUTE
    assert timedelta(minutes=15) == LINK_BEFORE
    for at, opened in [
        (NOW, False),
        (start - LINK_BEFORE - SECOND, False),
        (start - LINK_BEFORE, True),
        (start, True),
        (end - SECOND, True),
        (end, False),
        (end + DAY, False),
    ]:
        wall.t = at
        expected = LINK if opened else None
        for who in (ada, bob):
            assert detail(client, who, lesson["id"])["link"] == expected, at
        # Who did not book never reads it, wherever the class is answered.
        assert detail(client, cleo, lesson["id"])["link"] is None, at
        for one in listed(client, cleo):
            assert one["link"] is None, at
        assert LINK not in client.get("/yoga-classes", headers=cleo).text
        assert LINK not in client.get("/me/yoga-classes", headers=cleo).text
        # The lists say the same as the class alone.
        for one in listed(client, bob) + mine(client, bob)["booked"]:
            assert one["link"] == expected, at
        for one in listed(client, ada) + mine(client, ada)["teaching"]:
            assert one["link"] == expected, at
    # The seat given back, the link goes with it.
    wall.t = start
    assert detail(client, bob, lesson["id"])["link"] == LINK
    assert unbook(client, bob, lesson["id"]).status_code == 204
    assert detail(client, bob, lesson["id"])["link"] is None


def test_the_link_is_in_no_answer_of_who_writes_it_before_its_time(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    answer = create(client, ada, starts_in=HOUR)
    assert answer.status_code == 201 and LINK not in answer.text
    changed = change(client, ada, answer.json()["id"], starts_in=HOUR, title="Flow")
    assert changed.status_code == 200 and LINK not in changed.text
    # Fifteen minutes before, the teacher reads it back.
    wall.t = NOW + 45 * MINUTE
    assert detail(client, ada, answer.json()["id"])["link"] == LINK


# --- What the teacher reads of who booked ---


def test_the_teacher_reads_name_and_picture_of_who_booked_never_the_email(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob, cleo = signed_up(client, "bob"), signed_up(client, "cleo")
    lesson = made(client, ada)
    booked(client, cleo, lesson["id"])
    wall.t += MINUTE
    booked(client, bob, lesson["id"])
    answer = client.get(f"/yoga-classes/{lesson['id']}/bookings", headers=ada)
    assert answer.status_code == 200, answer.text
    body = YogaClassBookingsBody.model_validate(answer.json())
    assert body.total == 2
    # In the order they booked.
    assert [person.username for person in body.people] == ["cleo", "bob"]
    for person in answer.json()["people"]:
        assert set(person) == {"public_id", "username", "photo", "photo_url"}
    assert "@" not in answer.text and "email" not in answer.text
    # Nor anywhere a class is answered.
    for path in ("/yoga-classes", "/me/yoga-classes", f"/yoga-classes/{lesson['id']}"):
        text = client.get(path, headers=ada).text
        assert "@" not in text and "email" not in text, path


def test_a_block_either_way_hides_the_class_and_who_booked(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob, cleo, dan = (signed_up(client, n) for n in ("bob", "cleo", "dan"))
    lesson = made(client, ada)
    for who in (bob, cleo, dan):
        booked(client, who, lesson["id"])
    block(client, bob, ada)
    block(client, ada, cleo)
    for who in (bob, cleo):
        answer = client.get(f"/yoga-classes/{lesson['id']}", headers=who)
        assert error(answer, 404, "http_error") == NO_CLASS
        assert listed(client, who) == []
        assert mine(client, who)["booked"] == []
        assert error(book(client, who, lesson["id"]), 404, "http_error") == NO_CLASS
    answer = client.get(f"/yoga-classes/{lesson['id']}/bookings", headers=ada)
    assert [p["username"] for p in answer.json()["people"]] == ["dan"]
    assert answer.json()["total"] == 1
    # A seat taken stays taken until it is given back.
    assert detail(client, dan, lesson["id"])["booked"] == 3


# --- The lists ---


def test_the_list_is_the_classes_to_come_the_nearest_first(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    cleo = teacher(client, database, wall, "cleo")
    bob = signed_up(client, "bob")
    made(client, ada, title="Tomorrow", starts_in=DAY)
    made(client, cleo, title="Soon", starts_in=HOUR, minutes=30)
    made(client, ada, title="Next week", starts_in=7 * DAY)
    gone = made(client, cleo, title="Gone", starts_in=2 * HOUR)
    assert client.delete(f"/yoga-classes/{gone['id']}", headers=cleo).status_code == 204
    assert titles(listed(client, bob)) == ["Soon", "Tomorrow", "Next week"]
    # Under way, it is still there; over, it is not.
    wall.t = NOW + HOUR + 29 * MINUTE
    assert [(c["title"], c["status"]) for c in listed(client, bob)][0] == (
        "Soon",
        "live",
    )
    wall.t = NOW + HOUR + 30 * MINUTE
    assert titles(listed(client, bob)) == ["Tomorrow", "Next week"]
    soon = rows(database, "SELECT id FROM yoga_classes WHERE title = 'Soon'")[0]["id"]
    assert detail(client, bob, str(soon))["status"] == "over"


def test_my_classes_are_the_booked_and_the_ones_i_hold(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    cleo = teacher(client, database, wall, "cleo")
    first = made(client, ada, title="First", starts_in=HOUR, minutes=30)
    second = made(client, ada, title="Second", starts_in=DAY)
    made(client, ada, title="Third", starts_in=2 * DAY)
    hers = made(client, cleo, title="Cleo's", starts_in=3 * HOUR)
    # A teacher books the class of another as anyone.
    for lesson in (first, second):
        booked(client, cleo, lesson["id"])
    theirs = mine(client, cleo)
    assert titles(theirs["booked"]) == ["First", "Second"]
    assert all(one["i_booked"] and not one["mine"] for one in theirs["booked"])
    assert titles(theirs["teaching"]) == ["Cleo's"]
    assert theirs["teaching"][0]["id"] == hers["id"]
    assert titles(mine(client, ada)["teaching"]) == ["First", "Second", "Third"]
    assert mine(client, ada)["booked"] == []
    wall.t = NOW + HOUR + 30 * MINUTE
    assert titles(mine(client, cleo)["booked"]) == ["Second"]
    assert titles(mine(client, ada)["teaching"]) == ["Second", "Third"]


# --- The account deleted ---


def test_deleting_an_account_takes_its_classes_and_its_bookings(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    cleo = teacher(client, database, wall, "cleo")
    bob, dan = signed_up(client, "bob"), signed_up(client, "dan")
    adas = made(client, ada, title="Ada's", seats=1)
    cleos = made(client, cleo, title="Cleo's", seats=1)
    booked(client, bob, adas["id"])
    booked(client, bob, cleos["id"])
    assert error(book(client, dan, cleos["id"]), 409, "http_error") == FULL
    # Who booked goes: the seat is free again.
    assert client.delete("/me", headers=bob).status_code == 204
    assert rows(database, "SELECT 1 FROM yoga_class_bookings") == []
    booked(client, dan, cleos["id"])
    booked(client, dan, adas["id"])
    # The teacher goes: its row, its classes and their bookings with it.
    assert client.delete("/me", headers=ada).status_code == 204
    assert titles(rows(database, "SELECT title FROM yoga_classes")) == ["Cleo's"]
    assert [
        r["class_id"]
        for r in rows(database, "SELECT class_id FROM yoga_class_bookings")
    ] == [UUID(cleos["id"])]
    assert len(rows(database, "SELECT 1 FROM yoga_teachers")) == 1
    answer = client.get(f"/yoga-classes/{adas['id']}", headers=dan)
    assert error(answer, 404, "http_error") == NO_CLASS
    assert titles(mine(client, dan)["booked"]) == ["Cleo's"]


# --- A token, a database ---

ENDPOINTS = [
    ("GET", "/yoga-classes"),
    ("POST", "/yoga-classes"),
    ("GET", f"/yoga-classes/{NOBODY}"),
    ("PUT", f"/yoga-classes/{NOBODY}"),
    ("DELETE", f"/yoga-classes/{NOBODY}"),
    ("PUT", f"/yoga-classes/{NOBODY}/booking"),
    ("DELETE", f"/yoga-classes/{NOBODY}/booking"),
    ("GET", f"/yoga-classes/{NOBODY}/bookings"),
    ("GET", "/me/yoga-classes"),
    ("GET", "/me/yoga-teacher"),
]


def _asked(method: str) -> dict[str, Any]:
    return {"json": asked()} if method in ("POST", "PUT") else {}


def test_every_endpoint_needs_an_account(client: TestClient) -> None:
    for method, path in ENDPOINTS:
        for headers in ({}, {"Authorization": "Bearer not-a-token"}):
            answer = client.request(method, path, headers=headers, **_asked(method))
            error(answer, 401, "not_signed_in")


def test_without_a_database_the_classes_are_unavailable() -> None:
    client = TestClient(create_app(FileSource(Path("unused.graphml"))))
    for method, path in ENDPOINTS:
        headers = {"Authorization": "Bearer x"}
        answer = client.request(method, path, headers=headers, **_asked(method))
        error(answer, 503, "accounts_unavailable")


def test_the_request_is_the_body_the_api_reads() -> None:
    body = YogaClassRequestBody.model_validate(asked())
    assert body.starts_at == NOW + DAY
    assert body.link == LINK


def _example(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def test_the_examples_of_the_app_are_the_bodies() -> None:
    """packages/shared-types holds what the app's tests read."""
    one = _example("yoga-class.json")
    assert set(one) == set(YogaClassBody.model_fields)
    YogaClassBody.model_validate(one)
    YogaClassesBody.model_validate(_example("yoga-classes.json"))
    mine_ = _example("my-yoga-classes.json")
    assert set(mine_) == set(MyYogaClassesBody.model_fields)
    MyYogaClassesBody.model_validate(mine_)
    me = _example("yoga-teacher-me.json")
    assert set(me) == set(YogaTeacherMeBody.model_fields)
    YogaTeacherMeBody.model_validate(me)
    asked = YogaClassRequestBody.model_validate(_example("yoga-class-request.json"))
    assert asked.starts_at.utcoffset() == HOUR
    people = _example("yoga-class-bookings.json")
    assert set(people) == set(YogaClassBookingsBody.model_fields)
    assert YogaClassBookingsBody.model_validate(people).total == len(people["people"])


def test_the_app_knows_the_same_limits() -> None:
    source = TYPES_TS.read_text(encoding="utf-8")
    for name, value in (
        ("YOGA_CLASS_TITLE_MAX", MAX_TITLE),
        ("YOGA_CLASS_ABOUT_MAX", MAX_ABOUT),
        ("YOGA_CLASS_LINK_MAX", MAX_LINK),
        ("YOGA_CLASS_MINUTES_MIN", MIN_MINUTES),
        ("YOGA_CLASS_MINUTES_MAX", MAX_MINUTES),
        ("YOGA_CLASS_SEATS_MAX", MAX_SEATS),
        ("YOGA_CLASS_LINK_BEFORE_MIN", LINK_BEFORE // MINUTE),
    ):
        assert f"export const {name} = {value};" in source, name


# --- The phone's key (TASK-569 part D, ADR-0445) ---


def test_the_same_key_again_is_the_same_class(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    first = made(client, ada, client_key="class-key-0001")
    again = create(client, ada, client_key="class-key-0001")
    assert again.status_code == 201, again.text
    assert again.json() == first
    assert titles(mine(client, ada)["teaching"]) == ["Morning flow"]
    # Another key, or none, is another class, as before.
    made(client, ada, client_key="class-key-0002")
    made(client, ada)
    assert len(mine(client, ada)["teaching"]) == 3


def test_the_key_is_one_teacher_s(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    bob = teacher(client, database, wall, "bob")
    hers = made(client, ada, client_key="class-key-same")
    his = made(client, bob, client_key="class-key-same")
    assert hers["id"] != his["id"]


def test_a_try_again_is_answered_also_once_too_close_to_start(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    # The class was made; the answer was lost; the try again comes when the
    # start is nearer than a new class may be: it is the class, not a 422.
    ada = teacher(client, database, wall, "ada")
    first = made(client, ada, starts_in=HOUR, client_key="class-key-late")
    wall.t = NOW + HOUR - MINUTE
    again = create(client, ada, starts_in=HOUR, client_key="class-key-late")
    assert again.status_code == 201, again.text
    assert again.json()["id"] == first["id"]


def test_a_class_key_not_of_letters_and_digits_is_refused(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = teacher(client, database, wall, "ada")
    for key in ("short", "with space 1", "x" * 65):
        assert create(client, ada, client_key=key).status_code == 422
