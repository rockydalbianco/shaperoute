"""The command that switches an account on or off as a yoga teacher, in a
real PostgreSQL (TASK-548 part A, ADR-0432): on writes the day the papers
were checked and nothing of the papers; off cancels the classes to come and
keeps the ones held; each may run twice; no account, no e-mail printed, no
database."""

from __future__ import annotations

import io
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_yoga_classes import (  # noqa: F401
    DAY,
    HOUR,
    MINUTE,
    NOW,
    WallClock,
    booked,
    client,
    create,
    database,
    detail,
    error,
    listed,
    made,
    mine,
    rows,
    signed_up,
    wall,
)

from shaperoute_api import yoga_teachers
from shaperoute_api.db import DATABASE_VARIABLE, Database
from shaperoute_api.yoga_classes import MAX_ABOUT, NOT_A_TEACHER


def run(db: Database, clock: WallClock, *argv: str) -> tuple[int, str]:
    """The command's exit code and what it printed."""
    out = io.StringIO()
    code = yoga_teachers.main(list(argv), database=db, now=clock, out=out)
    return code, out.getvalue()


def teachers(db: Database) -> list[dict[str, Any]]:
    return rows(
        db,
        "SELECT u.username, t.verified_at, t.about FROM yoga_teachers t"
        " JOIN users u ON u.id = t.user_id ORDER BY u.username",
    )


def test_on_writes_the_day_and_the_two_lines(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    assert error(create(client, ada), 403, "http_error") == NOT_A_TEACHER
    code, said = run(database, wall, "on", "ada", "--about", " Hatha since 2012. ")
    assert (code, said) == (
        0,
        "yoga_teachers: ada is a teacher, verified on 2026-12-03\n",
    )
    assert teachers(database) == [
        {"username": "ada", "verified_at": NOW, "about": "Hatha since 2012."}
    ]
    assert made(client, ada)["teacher"]["about"] == "Hatha since 2012."


def test_on_twice_keeps_the_day_and_changes_only_what_it_is_given(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    signed_up(client, "ada")
    assert run(database, wall, "on", "ada", "--about", "Hatha.")[0] == 0
    wall.t = NOW + 3 * DAY
    again = "yoga_teachers: ada was a teacher already, verified on 2026-12-03\n"
    assert run(database, wall, "on", "ada") == (0, again)
    assert teachers(database) == [
        {"username": "ada", "verified_at": NOW, "about": "Hatha."}
    ]
    assert run(database, wall, "on", "ada", "--about", "Yin.") == (0, again)
    assert teachers(database)[0]["about"] == "Yin."
    assert run(database, wall, "on", "ada", "--about", "") == (0, again)
    assert teachers(database) == [
        {"username": "ada", "verified_at": NOW, "about": None}
    ]
    code, said = run(database, wall, "on", "ada", "--verified-on", "2026-12-05")
    assert (code, said) == (
        0,
        "yoga_teachers: ada was a teacher already, verified on 2026-12-05\n",
    )
    assert teachers(database)[0]["verified_at"] == datetime(2026, 12, 5, tzinfo=UTC)


def test_on_with_the_day_the_papers_were_checked(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    signed_up(client, "Ada_Yoga")
    # The name as typed, in any case; as written in the answer.
    code, said = run(database, wall, "on", "ada_yoga", "--verified-on", "2026-11-28")
    assert (code, said) == (
        0,
        "yoga_teachers: Ada_Yoga is a teacher, verified on 2026-11-28\n",
    )
    assert teachers(database) == [
        {
            "username": "Ada_Yoga",
            "verified_at": datetime(2026, 11, 28, tzinfo=UTC),
            "about": None,
        }
    ]


@pytest.mark.parametrize(
    ("argv", "why"),
    [
        (("on", "nobody"), "no account named nobody"),
        (("off", "nobody"), "no account named nobody"),
        (("on", "ada", "--verified-on", "3 December"), "--verified-on is a day"),
        (("on", "ada", "--verified-on", "2026-12-04"), "--verified-on is today or"),
        (
            ("on", "ada", "--about", "x" * (MAX_ABOUT + 1)),
            f"--about is {MAX_ABOUT} characters at most",
        ),
        (("on", "ada", "--about", "a\x00b"), "--about is"),
    ],
)
def test_what_is_refused_writes_nothing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    capsys: pytest.CaptureFixture[str],
    argv: tuple[str, ...],
    why: str,
) -> None:
    signed_up(client, "ada")
    assert run(database, wall, *argv) == (1, "")
    assert capsys.readouterr().err.startswith(f"yoga_teachers: {why}")
    assert teachers(database) == []


def test_off_cancels_the_classes_to_come_and_keeps_the_ones_held(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    ada, cleo, bob = (signed_up(client, n) for n in ("ada", "cleo", "bob"))
    for name in ("ada", "cleo"):
        assert run(database, wall, "on", name)[0] == 0
    held = made(client, ada, title="Held", starts_in=HOUR, minutes=30)
    live = made(client, ada, title="Live", starts_in=3 * HOUR, minutes=60)
    soon = made(client, ada, title="Soon", starts_in=5 * HOUR)
    later = made(client, ada, title="Later", starts_in=DAY)
    gone = made(client, ada, title="Gone", starts_in=2 * DAY)
    cleos = made(client, cleo, title="Cleo's", starts_in=6 * HOUR)
    for lesson in (soon, cleos):
        booked(client, bob, lesson["id"])
    assert client.delete(f"/yoga-classes/{gone['id']}", headers=ada).status_code == 204
    wall.t = NOW + 3 * HOUR + 10 * MINUTE
    code, said = run(database, wall, "off", "ada")
    assert (code, said) == (
        0,
        "yoga_teachers: ada is no longer a teacher, 2 class(es) to come cancelled\n",
    )
    assert [t["username"] for t in teachers(database)] == ["cleo"]
    assert {
        row["title"]: row["cancelled_at"]
        for row in rows(database, "SELECT title, cancelled_at FROM yoga_classes")
    } == {
        "Held": None,
        "Live": None,
        "Soon": wall.t,
        "Later": wall.t,
        # Cancelled by the teacher two hours before: as it was.
        "Gone": NOW,
        "Cleo's": None,
    }
    # Who booked reads it; the other teacher's class is as before.
    assert [(c["title"], c["status"]) for c in mine(client, bob)["booked"]] == [
        ("Soon", "cancelled"),
        ("Cleo's", "upcoming"),
    ]
    assert [c["title"] for c in listed(client, bob)] == ["Live", "Cleo's"]
    assert detail(client, bob, held["id"])["status"] == "over"
    assert detail(client, bob, live["id"])["teacher"]["about"] is None
    assert detail(client, bob, later["id"])["status"] == "cancelled"
    assert error(create(client, ada), 403, "http_error") == NOT_A_TEACHER
    # Twice: nothing left to do.
    assert run(database, wall, "off", "ada") == (
        0,
        "yoga_teachers: ada was not a teacher, 0 class(es) to come cancelled\n",
    )
    # On again, the cancelled classes stay cancelled.
    assert run(database, wall, "on", "ada")[0] == 0
    assert detail(client, bob, later["id"])["status"] == "cancelled"
    made(client, ada, title="New", starts_in=2 * DAY)


def test_list_reads_the_teachers_and_prints_no_email(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> None:
    assert run(database, wall, "list") == (0, "yoga_teachers: 0 teacher(s)\n")
    cleo, ada = signed_up(client, "cleo"), signed_up(client, "Ada")
    signed_up(client, "bob")
    said = [
        run(database, wall, "on", "cleo", "--verified-on", "2026-11-30")[1],
        run(database, wall, "on", "ada")[1],
    ]
    made(client, ada, starts_in=HOUR, minutes=30)
    made(client, ada, starts_in=DAY)
    gone = made(client, cleo)
    assert client.delete(f"/yoga-classes/{gone['id']}", headers=cleo).status_code == 204
    wall.t = NOW + 2 * HOUR
    before = rows(database, "SELECT * FROM yoga_teachers ORDER BY user_id")
    code, listing = run(database, wall, "list")
    assert (code, listing) == (
        0,
        "yoga_teachers: 2 teacher(s)\n"
        "yoga_teachers: Ada, verified on 2026-12-03, 1 class(es) to come\n"
        "yoga_teachers: cleo, verified on 2026-11-30, 0 class(es) to come\n",
    )
    assert rows(database, "SELECT * FROM yoga_teachers ORDER BY user_id") == before
    said += [listing, run(database, wall, "off", "cleo")[1]]
    assert all("@" not in line for line in said)


def test_the_papers_of_a_teacher_are_never_kept(
    database: Database,  # noqa: F811
) -> None:
    columns = rows(
        database,
        "SELECT column_name FROM information_schema.columns"
        " WHERE table_name = 'yoga_teachers' ORDER BY ordinal_position",
    )
    assert [c["column_name"] for c in columns] == ["user_id", "verified_at", "about"]


def test_without_a_database_the_command_says_so(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv(DATABASE_VARIABLE, raising=False)
    assert yoga_teachers.main(["list"]) == 2
    captured = capsys.readouterr()
    assert captured.out == ""
    assert captured.err == "yoga_teachers: SHAPEROUTE_DATABASE_URL is not set\n"
