"""Who may publish yoga classes: an account switched on or off as a teacher,
by hand (TASK-548 part A, ADR-0432, docs/API.md «Yoga classes»).

    python -m shaperoute_api.yoga_teachers list
    python -m shaperoute_api.yoga_teachers on USERNAME [--about TEXT]
        [--verified-on YYYY-MM-DD]
    python -m shaperoute_api.yoga_teachers off USERNAME

Run on the server, inside the Coordinatore's step and with the user's yes
for each teacher: the user checked the teacher's identity document, teacher
certificate and insurance by e-mail. None of them is kept: `on` writes only
the day they were checked (today, or `--verified-on`) and the two lines
about the teacher shown on the page of a class (`--about`).

`off` takes the row away and cancels the teacher's classes not started yet:
who booked reads «cancelled» on the class. The classes already held stay.

Each command may run twice. `on` again leaves the day as it was and changes
only what it is given (`--about ""` takes the two lines away); `off` again
finds nothing to do. `list` only reads. The account is named by its
username, never by its e-mail, and no e-mail is printed.
"""

from __future__ import annotations

import argparse
import sys
import unicodedata
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import TextIO

from shaperoute_api.db import Database, DictConnection
from shaperoute_api.yoga_classes import MAX_ABOUT

NAME = "yoga_teachers"


class Refused(ValueError):
    """What the command was asked cannot be done: said, and nothing written."""


@dataclass(frozen=True)
class Teacher:
    username: str
    verified_at: datetime
    about: str | None
    upcoming: int


@dataclass(frozen=True)
class SwitchedOn:
    username: str
    verified_at: datetime
    # False: a teacher already before this run.
    new: bool


@dataclass(frozen=True)
class SwitchedOff:
    username: str
    # False: not a teacher before this run.
    was_teacher: bool
    cancelled: int


def checked_about(about: str) -> str | None:
    """The two lines as kept, None when empty; Refused past MAX_ABOUT or
    with a control character."""
    text = about.strip()
    if not text:
        return None
    if len(text) > MAX_ABOUT or any(
        unicodedata.category(c) == "Cc" and c != "\n" for c in text
    ):
        raise Refused(f"--about is {MAX_ABOUT} characters at most")
    return text


def checked_day(day: str, now: datetime) -> datetime:
    """The day the papers were checked, at midnight UTC; Refused when it is
    not a day, or is after today."""
    try:
        found = date.fromisoformat(day)
    except ValueError:
        raise Refused("--verified-on is a day, as 2026-12-03") from None
    if found > now.astimezone(UTC).date():
        raise Refused("--verified-on is today or a day before")
    return datetime(found.year, found.month, found.day, tzinfo=UTC)


def _account(conn: DictConnection, username: str) -> tuple[int, str]:
    """The users.id and the username as written; Refused for none.
    Usernames are unique in lower case."""
    row = conn.execute(
        "SELECT id, username FROM users WHERE lower(username) = lower(%s)",
        (username.strip(),),
    ).fetchone()
    if row is None:
        raise Refused(f"no account named {username.strip()}")
    return int(row["id"]), str(row["username"])


def teachers(database: Database, now: datetime) -> list[Teacher]:
    """The teachers, by name, with their classes not over: read only."""
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT u.username, t.verified_at, t.about,"
            " (SELECT count(*) FROM yoga_classes c WHERE c.teacher_id = t.user_id"
            " AND c.cancelled_at IS NULL"
            " AND c.starts_at + make_interval(mins => c.minutes) > %s) AS upcoming"
            " FROM yoga_teachers t JOIN users u ON u.id = t.user_id"
            " ORDER BY lower(u.username)",
            (now,),
        ).fetchall()
    return [
        Teacher(row["username"], row["verified_at"], row["about"], row["upcoming"])
        for row in rows
    ]


def switch_on(
    database: Database,
    username: str,
    now: datetime,
    about: str | None = None,
    verified_on: str | None = None,
) -> SwitchedOn:
    """The account may publish classes. Already a teacher, the day stays
    unless `verified_on` is given, the two lines unless `about` is."""
    lines = None if about is None else checked_about(about)
    day = None if verified_on is None else checked_day(verified_on, now)
    with database.connect() as conn:
        user_id, name = _account(conn, username)
        made = conn.execute(
            "INSERT INTO yoga_teachers (user_id, verified_at, about)"
            " VALUES (%s, %s, %s) ON CONFLICT (user_id) DO NOTHING RETURNING user_id",
            (user_id, now if day is None else day, lines),
        ).fetchone()
        if made is None:
            if day is not None:
                conn.execute(
                    "UPDATE yoga_teachers SET verified_at = %s WHERE user_id = %s",
                    (day, user_id),
                )
            if about is not None:
                conn.execute(
                    "UPDATE yoga_teachers SET about = %s WHERE user_id = %s",
                    (lines, user_id),
                )
        row = conn.execute(
            "SELECT verified_at FROM yoga_teachers WHERE user_id = %s", (user_id,)
        ).fetchone()
        assert row is not None
        return SwitchedOn(name, row["verified_at"], new=made is not None)


def switch_off(database: Database, username: str, now: datetime) -> SwitchedOff:
    """The account publishes no more, and its classes not started yet are
    cancelled. The row first, as the API locks it before a class."""
    with database.connect() as conn:
        user_id, name = _account(conn, username)
        gone = conn.execute(
            "DELETE FROM yoga_teachers WHERE user_id = %s RETURNING user_id",
            (user_id,),
        ).fetchone()
        cancelled = conn.execute(
            "UPDATE yoga_classes SET cancelled_at = %s WHERE teacher_id = %s"
            " AND cancelled_at IS NULL AND starts_at > %s RETURNING id",
            (now, user_id, now),
        ).fetchall()
        return SwitchedOff(name, gone is not None, len(cancelled))


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog=f"python -m shaperoute_api.{NAME}",
        description="Switch an account on or off as a yoga teacher.",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("list", help="the teachers, read only")
    on = commands.add_parser("on", help="the account may publish classes")
    on.add_argument("username")
    on.add_argument("--about", help=f"two lines about the teacher, {MAX_ABOUT} at most")
    on.add_argument(
        "--verified-on", help="the day the papers were checked, default today"
    )
    off = commands.add_parser("off", help="no more, and its next classes cancelled")
    off.add_argument("username")
    return parser


def _day(at: datetime) -> str:
    return at.astimezone(UTC).date().isoformat()


def main(
    argv: Sequence[str] | None = None,
    *,
    database: Database | None = None,
    now: Callable[[], datetime] | None = None,
    out: TextIO | None = None,
) -> int:
    """0 when done; 1 when refused (no such account, a wrong day or text);
    2 without a database. The keyword arguments are for the tests."""
    args = _parser().parse_args(argv)
    out = sys.stdout if out is None else out
    if database is None:
        database = Database.from_env()
        if database is None:
            print(f"{NAME}: SHAPEROUTE_DATABASE_URL is not set", file=sys.stderr)
            return 2
    at = (now or (lambda: datetime.now(UTC)))()
    try:
        if args.command == "list":
            found = teachers(database, at)
            print(f"{NAME}: {len(found)} teacher(s)", file=out)
            for one in found:
                print(
                    f"{NAME}: {one.username}, verified on {_day(one.verified_at)},"
                    f" {one.upcoming} class(es) to come",
                    file=out,
                )
        elif args.command == "on":
            on = switch_on(database, args.username, at, args.about, args.verified_on)
            state = "is a teacher" if on.new else "was a teacher already"
            print(
                f"{NAME}: {on.username} {state}, verified on {_day(on.verified_at)}",
                file=out,
            )
        else:
            off = switch_off(database, args.username, at)
            state = "is no longer a teacher" if off.was_teacher else "was not a teacher"
            print(
                f"{NAME}: {off.username} {state},"
                f" {off.cancelled} class(es) to come cancelled",
                file=out,
            )
    except Refused as refused:
        print(f"{NAME}: {refused}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
