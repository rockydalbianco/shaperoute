"""A copy of one's own data, asked from Settings, «Download my data»
(TASK-574 part A, ADR-0447, docs/API.md, «Accounts»).

The privacy page promised «ask us for a copy of your data»; the user chose a
button in the app, the archive made in a queue on the server (2026-12-05).

What goes in, read from the database's own catalog (`pg_constraint`), so a
table added later is copied without a line here:
- every table with a column that points at `users`, its rows where one of
  the account's *own* columns (USER_COLUMNS) is the account;
- every table with no column on `users`, its rows under a row already
  copied (the photos of one's drawings, the sets of one's gym sessions, the
  points of one's live shares), as deep as the keys go;
- the messages of one's conversations and of the chats of one's groups,
  the others' too (the user's choice of 2026-12-05), of a group's chat only
  those one reads there (TASK-706): their text, date and username, never
  their email, phone or anything else of theirs (EXTRA);
- a GPX for each run; the photos as JPEG files; the photos and videos one
  sent in the messages, from the disk.

Never in a copy: a password, a session, a phone's token, a Strava or Apple
key, the subject of a sign-in with Apple or Google (SECRET_COLUMNS,
SKIPPED_TABLES). Every column that points at another person shows that
person's username, never their id. A test fails when a table gains a column
on `users` that is in neither list (tests/test_data_copy.py).

The ZIP is written as it is read, a table at a time, to a file beside the
other media (data/media/copies, never served but by GET /me/data-copy/file
to its owner), renamed into place when whole. A ZIP takes one open member
at a time, so the JSON of a table waits in a file with no name while its
photos go in (Archive.beside, TASK-706). Past MAX_COPY_GB the photos
and videos left are left out, named in manifest.json; the data and the
GPX always go in. Past MAX_ALL_GB of copies on the disk, the next copy
waits for room. A copy is kept KEPT_DAYS, an account asks for one a day.
"""

from __future__ import annotations

import json
import logging
import os
import shutil
import tempfile
import threading
import time
import uuid
import zipfile
from collections.abc import AsyncIterator, Callable, Iterator, Mapping
from contextlib import asynccontextmanager, contextmanager
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from datetime import time as time_of_day
from decimal import Decimal
from pathlib import Path
from typing import IO, Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from psycopg import sql
from psycopg_pool import PoolClosed
from pydantic import BaseModel

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    UserBody,
    current_user,
)
from shaperoute_api.db import Database, DictConnection
from shaperoute_api.group_chat import seen_media_sql
from shaperoute_api.media_files import MediaFolder, cap_bytes
from shaperoute_api.push import Pusher, PushEvent

log = logging.getLogger(__name__)

FOLDER = "copies"
MESSAGES_FOLDER = "messages"
KEPT_DAYS = 7
ONE_A_DAY = timedelta(days=1)
MAX_COPY_VARIABLE = "SHAPEROUTE_DATA_COPY_MAX_GB"
MAX_COPY_GB = 2.0
MAX_ALL_VARIABLE = "SHAPEROUTE_DATA_COPIES_MAX_GB"
MAX_ALL_GB = 10.0
# How often the worker looks at the queue when nobody woke it, and how
# often it takes away the copies past their days.
LOOK_EVERY_S = 60.0
SWEEP_EVERY_S = 3600.0
BATCH_ROWS = 500
# The same for a table with a column of these types, which may hold a photo
# of up to 2 MB or a route of thousands of points: a batch is in memory
# whole, on a server without swap.
HEAVY_ROWS = 5
HEAVY_KINDS = frozenset({"bytea", "geometry", "geography", "jsonb"})

ONE_A_DAY_MESSAGE = "A copy of your data can be asked once a day."
NO_COPY = "There is no copy of your data ready."
NO_FOLDER = "Copies of data are not made on this server."

# --- What goes in ---

Own = Literal["own", "other"]

# Every column that points at `users`, and whose it says the row is:
# "own", a row of the account's when the column is the account; "other",
# the other person of a row (who one blocked, who acted on a notification
# one got): never a reason to copy a row, shown as a username.
USER_COLUMNS: Mapping[tuple[str, str], Own] = {
    ("blocks", "blocker_id"): "own",
    ("blocks", "blocked_id"): "other",
    ("comment_reactions", "user_id"): "own",
    ("comments", "user_id"): "own",
    ("comments", "mention_user_id"): "other",
    ("contest_entries", "user_id"): "own",
    ("contests", "winner_user_id"): "own",
    ("conversation_members", "user_id"): "own",
    ("conversation_members", "other_id"): "other",
    ("conversations", "high_id"): "own",
    ("conversations", "low_id"): "own",
    ("drawing_tags", "user_id"): "own",
    ("drawings", "user_id"): "own",
    ("email_notices", "recipient_id"): "own",
    ("email_notices", "actor_id"): "other",
    ("favorites", "user_id"): "own",
    ("feedback", "user_id"): "own",
    ("follows", "follower_id"): "own",
    ("follows", "followed_id"): "own",
    ("game_challenges", "created_by"): "own",
    ("game_contributions", "user_id"): "own",
    ("game_personal", "user_id"): "own",
    ("game_pieces", "holder_id"): "own",
    ("game_prefs", "user_id"): "own",
    ("game_runs", "user_id"): "own",
    ("game_team_members", "user_id"): "own",
    ("game_teams", "owner_id"): "own",
    ("game_unlocks", "user_id"): "own",
    ("gear", "user_id"): "own",
    ("group_invites", "user_id"): "own",
    ("group_invites", "invited_by"): "own",
    ("group_members", "user_id"): "own",
    ("group_messages", "sender_id"): "own",
    ("group_requests", "user_id"): "own",
    ("group_run_attended", "user_id"): "own",
    ("group_run_attended_asked", "user_id"): "own",
    ("group_run_attended_no", "user_id"): "own",
    ("group_run_going", "user_id"): "own",
    ("group_run_invites", "user_id"): "own",
    ("group_run_rides", "user_id"): "own",
    ("group_run_series", "owner_id"): "own",
    ("group_runs", "owner_id"): "own",
    ("group_shape_pieces", "done_by"): "own",
    ("group_shape_pieces", "holder_id"): "own",
    ("group_shapes", "created_by"): "own",
    ("gym_plans", "user_id"): "own",
    ("live_bells", "of_user_id"): "other",
    ("live_bells", "user_id"): "own",
    ("live_cheer_prefs", "user_id"): "own",
    ("live_cheers", "from_user_id"): "own",
    ("live_cheers", "to_user_id"): "own",
    ("live_map_prefs", "user_id"): "own",
    ("live_share_recipients", "user_id"): "own",
    ("live_shares", "user_id"): "own",
    ("message_media", "owner_id"): "own",
    ("messages", "sender_id"): "own",
    ("notifications", "recipient_id"): "own",
    ("notifications", "actor_id"): "other",
    ("planned_live_reminders", "user_id"): "own",
    ("planned_lives", "owner_id"): "own",
    ("profile_photos", "user_id"): "own",
    ("reactions", "user_id"): "own",
    ("reports", "reporter_id"): "own",
    ("resort_follows", "user_id"): "own",
    ("runs", "user_id"): "own",
    ("safety_checkin_contacts", "contact_user_id"): "other",
    ("safety_contacts", "owner_id"): "own",
    ("safety_contacts", "contact_user_id"): "other",
    ("safety_notices", "owner_id"): "own",
    ("sleep_nights", "user_id"): "own",
    ("strava_accounts", "user_id"): "own",
    ("stretch_routines", "user_id"): "own",
    ("user_identities", "user_id"): "own",
    ("vo2max", "user_id"): "own",
    ("yoga_class_bookings", "user_id"): "own",
    ("yoga_classes", "teacher_id"): "own",
    ("yoga_teachers", "user_id"): "own",
}

# Tables with a column on `users` left out whole, and why.
SKIPPED_TABLES: Mapping[str, str] = {
    "sessions": "the keys of the signed-in phones",
    "push_tokens": "the phones' notification tokens",
    "strava_states": "a key of a Strava sign-in under way",
    "data_copies": "the copies themselves",
}

# Columns never copied, whatever the row.
SECRET_COLUMNS: Mapping[str, frozenset[str]] = {
    "users": frozenset({"password_hash"}),
    "live_shares": frozenset({"token_hash"}),
    # A cheer (TASK-592): the live it went to, which the map never gives to
    # who is not a follower, and when its owner was told, which would say
    # whether the cheers were muted.
    "live_cheers": frozenset({"share_id", "alerted_at"}),
    # The contacts' link of a safety check-in (TASK-597), as the share's.
    "safety_checkins": frozenset({"alert_token_hash"}),
    # That a contact said no: to its owner it reads as not answered yet
    # (safety_checkins.py), in the app and here (UNSEEN too).
    "safety_contacts": frozenset({"declined_at", "removed_at"}),
    # The server's own marks of the sending: empty for who is kept apart,
    # which nobody is told.
    "safety_checkin_contacts": frozenset({"bell_at", "ok_told_at"}),
    "strava_accounts": frozenset({"access_token", "refresh_token"}),
    "user_identities": frozenset({"subject", "apple_refresh_token"}),
}

# Rows of others in the copy, beside the account's own (the user's choice
# of 2026-12-05): the messages of the conversations and of the chats of the
# groups one is in, and those groups; and rows of the account's own found
# through another table. %(me)s is the account.
EXTRA: Mapping[str, str] = {
    "messages": (
        "conversation_id IN (SELECT conversation_id FROM conversation_members"
        " WHERE user_id = %(me)s)"
    ),
    # Only what the chat shows the account now (docs/GRUPPI.md §15, the
    # user's choice of 2026-12-02): since it joined, none hidden from a
    # report, none of a member kept apart, none of a group whose admin is.
    # Its own are always in: `sender_id` is "own" above.
    "group_messages": seen_media_sql("%(me)s", "group_messages.id"),
    "groups": "id IN (SELECT group_id FROM group_members WHERE user_id = %(me)s)",
    # The contacts chosen for each safety check-in of the account's shares,
    # the addresses typed for it among them (TASK-597 part A3): its own,
    # though the table's only column on `users` is the contact's.
    "safety_checkin_contacts": (
        "share_id IN (SELECT id FROM live_shares WHERE user_id = %(me)s)"
    ),
}

# The rows of a table that are never copied, by what the others have: a safety
# contact who said no and whom its owner took out of the list, kept only so
# that nobody asks them again (TASK-597 part A5).
UNSEEN: Mapping[str, str] = {"safety_contacts": "removed_at IS NULL"}

# The tables copied in an order of their own, as the app lists them: a
# «no» rewrites its row, and PostgreSQL may then give it after the later
# ones, which would tell it from no answer (TASK-597 part A5).
ORDERED: Mapping[str, str] = {"safety_contacts": "created_at, id"}

# The account's own row: never through a column, the table has none.
USERS = "users"


@dataclass(frozen=True)
class ForeignKey:
    table: str
    column: str
    parent: str
    parent_column: str


@dataclass(frozen=True)
class Column:
    name: str
    kind: str  # the type's name: bytea, geometry, geography, or anything


@dataclass
class Catalog:
    """The tables, their columns and their one-column foreign keys, as the
    database says them."""

    columns: dict[str, list[Column]]
    keys: list[ForeignKey]

    def user_columns(self, table: str) -> list[str]:
        return [k.column for k in self.keys if k.table == table and k.parent == USERS]

    def parents(self, table: str) -> list[ForeignKey]:
        return [k for k in self.keys if k.table == table and k.parent != USERS]


def read_catalog(conn: DictConnection) -> Catalog:
    columns: dict[str, list[Column]] = {}
    for row in conn.execute(
        "SELECT c.relname AS table, a.attname AS column, t.typname AS kind"
        " FROM pg_class c"
        " JOIN pg_namespace n ON n.oid = c.relnamespace"
        " JOIN pg_attribute a ON a.attrelid = c.oid"
        " JOIN pg_type t ON t.oid = a.atttypid"
        " WHERE n.nspname = current_schema() AND c.relkind = 'r'"
        " AND a.attnum > 0 AND NOT a.attisdropped"
        " AND c.relname NOT IN ('schema_migrations', 'spatial_ref_sys')"
        " ORDER BY c.relname, a.attnum"
    ).fetchall():
        columns.setdefault(row["table"], []).append(Column(row["column"], row["kind"]))
    keys = [
        ForeignKey(row["table"], row["column"], row["parent"], row["parent_column"])
        for row in conn.execute(
            "SELECT c.relname AS table, a.attname AS column,"
            " p.relname AS parent, pa.attname AS parent_column"
            " FROM pg_constraint k"
            " JOIN pg_class c ON c.oid = k.conrelid"
            " JOIN pg_namespace n ON n.oid = c.relnamespace"
            " JOIN pg_class p ON p.oid = k.confrelid"
            " JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]"
            " JOIN pg_attribute pa ON pa.attrelid = k.confrelid"
            "  AND pa.attnum = k.confkey[1]"
            " WHERE k.contype = 'f' AND cardinality(k.conkey) = 1"
            " AND n.nspname = current_schema()"
            " ORDER BY c.relname, a.attname"
        ).fetchall()
    ]
    return Catalog(columns, keys)


def unclassified(catalog: Catalog) -> list[tuple[str, str]]:
    """The columns on `users` that USER_COLUMNS does not name, in tables
    not skipped: what the test fails on."""
    return sorted(
        (k.table, k.column)
        for k in catalog.keys
        if k.parent == USERS
        and k.table not in SKIPPED_TABLES
        and (k.table, k.column) not in USER_COLUMNS
    )


def conditions(catalog: Catalog) -> dict[str, sql.Composable]:
    """For each table copied, the WHERE that picks the account's rows."""
    found: dict[str, sql.Composable | None] = {}

    def condition(table: str, seen: frozenset[str]) -> sql.Composable | None:
        if table in found:
            return found[table]
        if table == USERS:
            return sql.SQL("id = %(me)s")
        if table in SKIPPED_TABLES or table in seen:
            return None
        parts: list[sql.Composable] = []
        users = catalog.user_columns(table)
        for column in users:
            if USER_COLUMNS.get((table, column)) == "own":
                parts.append(sql.SQL("{} = %(me)s").format(sql.Identifier(column)))
        if table in EXTRA:
            parts.append(sql.SQL(EXTRA[table]))  # type: ignore[arg-type]
        if not users:
            # No column on `users`: the rows under the rows copied.
            for key in catalog.parents(table):
                above = condition(key.parent, seen | {table})
                if above is None or key.parent == USERS:
                    continue
                parts.append(
                    sql.SQL("{} IN (SELECT {} FROM {} WHERE {})").format(
                        sql.Identifier(key.column),
                        sql.Identifier(key.parent_column),
                        sql.Identifier(key.parent),
                        above,
                    )
                )
        made = sql.SQL(" OR ").join(parts) if parts else None
        if made is not None and table in UNSEEN:
            seen_only = sql.SQL(UNSEEN[table])  # type: ignore[arg-type]
            made = sql.SQL("({}) AND {}").format(made, seen_only)
        if not seen:
            found[table] = made
        return made

    tables = sorted(catalog.columns)
    picked = {table: condition(table, frozenset()) for table in tables}
    return {table: made for table, made in picked.items() if made is not None}


# --- The archive ---


@dataclass
class Written:
    """What a copy holds, for manifest.json."""

    tables: dict[str, int] = field(default_factory=dict)
    runs: int = 0
    files: int = 0
    left_out: list[str] = field(default_factory=list)


def _plain(value: Any) -> Any:
    if isinstance(value, datetime | date | time_of_day):
        return value.isoformat()
    if isinstance(value, UUID | Decimal | timedelta):
        return str(value)
    raise TypeError(f"not JSON: {type(value).__name__}")


class Archive:
    """One copy being written: a ZIP on its way to `path`, and how large it
    may grow before the photos and videos left stay out."""

    def __init__(self, path: Path, most_bytes: int) -> None:
        self.path = path
        self.aside = path.with_name(f".{path.name}.{uuid.uuid4().hex}.part")
        self.most_bytes = most_bytes
        self.written = Written()
        path.parent.mkdir(parents=True, exist_ok=True)
        self.zip = zipfile.ZipFile(self.aside, "w", zipfile.ZIP_DEFLATED)

    def size(self) -> int:
        return os.path.getsize(self.aside)

    def member(self, name: str) -> IO[bytes]:
        """A member written straight into the ZIP: nothing else goes in until
        it is closed."""
        return self.zip.open(name, "w", force_zip64=True)

    @contextmanager
    def beside(self, name: str) -> Iterator[IO[bytes]]:
        """A member written while photos go in: kept in a file with no name
        beside the ZIP, copied into it at the end. An error on the way ends
        the whole copy (build), and nothing of that file is left."""
        with tempfile.TemporaryFile(dir=self.aside.parent) as waiting:
            yield waiting
            waiting.seek(0)
            with self.member(name) as out:
                shutil.copyfileobj(waiting, out)

    def add_file(self, name: str, data: bytes) -> bool:
        """A photo, unless the copy is full: then only its name, in the
        manifest."""
        if self.size() + len(data) > self.most_bytes:
            self.written.left_out.append(name)
            return False
        # Photos and videos are compressed already.
        self.zip.writestr(name, data, compress_type=zipfile.ZIP_STORED)
        self.written.files += 1
        return True

    def add_path(self, name: str, source: Path) -> None:
        try:
            size = source.stat().st_size
        except OSError:
            return
        if self.size() + size > self.most_bytes:
            self.written.left_out.append(name)
            return
        self.zip.write(source, name, compress_type=zipfile.ZIP_STORED)
        self.written.files += 1

    def finish(self) -> int:
        manifest = {
            "tables": self.written.tables,
            "runs": self.written.runs,
            "files": self.written.files,
            "left_out": self.written.left_out,
        }
        self.zip.writestr("manifest.json", json.dumps(manifest, indent=1))
        self.zip.close()
        os.replace(self.aside, self.path)
        return self.path.stat().st_size

    def drop(self) -> None:
        try:
            self.zip.close()
        finally:
            self.aside.unlink(missing_ok=True)


class Names:
    """The usernames of the people a copy names, read once each."""

    def __init__(self, conn: DictConnection) -> None:
        self.conn = conn
        self.known: dict[int, str] = {}

    def of(self, user_id: int | None) -> str | None:
        if user_id is None:
            return None
        if user_id not in self.known:
            row = self.conn.execute(
                "SELECT username FROM users WHERE id = %s", (user_id,)
            ).fetchone()
            self.known[user_id] = row["username"] if row else "deleted"
        return self.known[user_id]


def _select(table: str, columns: list[Column]) -> sql.Composable:
    secret = SECRET_COLUMNS.get(table, frozenset())
    shown: list[sql.Composable] = []
    for column in columns:
        if column.name in secret:
            continue
        name = sql.Identifier(column.name)
        if column.kind in ("geometry", "geography"):
            shown.append(sql.SQL("ST_AsGeoJSON({})::json AS {}").format(name, name))
        else:
            shown.append(name)
    return sql.SQL(", ").join(shown)


def write_table(
    conn: DictConnection,
    archive: Archive,
    catalog: Catalog,
    table: str,
    where: sql.Composable,
    me: int,
    names: Names,
) -> None:
    columns = catalog.columns[table]
    if not any(c.name not in SECRET_COLUMNS.get(table, frozenset()) for c in columns):
        return
    users = set(catalog.user_columns(table))
    photos = {c.name for c in columns if c.kind == "bytea"} - SECRET_COLUMNS.get(
        table, frozenset()
    )
    heavy = any(c.kind in HEAVY_KINDS for c in columns)
    query = sql.SQL("SELECT {} FROM {} WHERE {}").format(
        _select(table, columns), sql.Identifier(table), where
    )
    if table in ORDERED:
        order = sql.SQL(ORDERED[table])  # type: ignore[arg-type]
        query = sql.SQL("{} ORDER BY {}").format(query, order)
    count = 0
    with archive.beside(f"data/{table}.json") as out:
        out.write(b"[")
        with conn.cursor(name=f"copy_{table}") as cursor:
            cursor.execute(query, {"me": me})
            while rows := cursor.fetchmany(HEAVY_ROWS if heavy else BATCH_ROWS):
                for row in rows:
                    shown = dict(row)
                    for column in users & shown.keys():
                        shown[column] = names.of(shown[column])
                    for column in photos & shown.keys():
                        data = shown[column]
                        if data is None:
                            continue
                        name = f"photos/{table}/{count + 1}-{column}.jpg"
                        shown[column] = (
                            name if archive.add_file(name, bytes(data)) else None
                        )
                    out.write(b",\n" if count else b"\n")
                    out.write(json.dumps(shown, default=_plain).encode())
                    count += 1
        out.write(b"\n]\n")
    archive.written.tables[table] = count


def _gpx_point(lat: float, lon: float, at: datetime) -> str:
    when = at.strftime("%Y-%m-%dT%H:%M:%SZ")
    return f'<trkpt lat="{lat:.7f}" lon="{lon:.7f}"><time>{when}</time></trkpt>'


def write_runs(conn: DictConnection, archive: Archive, me: int) -> None:
    """A GPX for each run, from its track: M is the seconds since the first
    point (migrations/0003_runs.sql)."""
    current: int | None = None
    out: IO[bytes] | None = None

    def close() -> None:
        if out is not None:
            out.write(b"</trkseg></trk></gpx>\n")
            out.close()

    with conn.cursor(name="copy_runs_gpx") as cursor:
        cursor.execute(
            "SELECT r.id, r.started_at, ST_Y(p.geom) AS lat, ST_X(p.geom) AS lon,"
            " ST_M(p.geom) AS m"
            " FROM runs r, ST_DumpPoints(r.track) p"
            " WHERE r.user_id = %(me)s ORDER BY r.id, p.path",
            {"me": me},
        )
        while rows := cursor.fetchmany(BATCH_ROWS * 4):
            for row in rows:
                if row["id"] != current:
                    close()
                    current = row["id"]
                    out = archive.member(f"runs/{current}.gpx")
                    out.write(
                        b'<?xml version="1.0" encoding="UTF-8"?>\n'
                        b'<gpx version="1.1" creator="MuW"'
                        b' xmlns="http://www.topografix.com/GPX/1/1">'
                        b"<trk><trkseg>"
                    )
                    archive.written.runs += 1
                assert out is not None
                at = row["started_at"] + timedelta(seconds=float(row["m"] or 0))
                out.write(_gpx_point(row["lat"], row["lon"], at).encode())
    close()


def write_message_media(
    conn: DictConnection, archive: Archive, me: int, folder: MediaFolder
) -> None:
    """The photos and videos one sent in the messages, as they are on disk."""
    ids = {
        str(row["id"])
        for row in conn.execute(
            "SELECT id FROM message_media WHERE owner_id = %s AND stored", (me,)
        ).fetchall()
    }
    if not ids:
        return
    for name, _ in sorted(folder.names()):
        if name.startswith("."):
            continue
        if name.split(".", 1)[0] in ids:
            archive.add_path(f"messages/{name}", folder.path(name))


def build(
    database: Database,
    me: int,
    path: Path,
    most_bytes: int,
    messages: MediaFolder | None,
) -> int:
    """The copy of the account `me`, written to `path`; its size."""
    archive = Archive(path, most_bytes)
    try:
        with database.connect() as conn:
            catalog = read_catalog(conn)
            names = Names(conn)
            for table, where in conditions(catalog).items():
                write_table(conn, archive, catalog, table, where, me, names)
            write_runs(conn, archive, me)
            if messages is not None:
                write_message_media(conn, archive, me, messages)
        return archive.finish()
    except BaseException:
        archive.drop()
        raise


# --- The queue ---

State = Literal["none", "preparing", "ready"]


class DataCopyBody(BaseModel):
    """GET /me/data-copy: where the account's copy is."""

    state: State
    # Once ready: its size and until when it can be downloaded.
    bytes: int | None = None
    expires_at: datetime | None = None


Ready = Callable[[int, str], None]


class DataCopies:
    """The copies of the accounts: the rows, the files and the one worker
    that writes them, one at a time."""

    def __init__(
        self,
        database: Database,
        root: Path,
        now: Callable[[], datetime],
        most_bytes: int | None = None,
        most_all_bytes: int | None = None,
    ) -> None:
        self.database = database
        self.folder = MediaFolder(root / FOLDER)
        self.messages = MediaFolder(root / MESSAGES_FOLDER)
        self.now = now
        self.most_bytes = (
            cap_bytes(MAX_COPY_VARIABLE, MAX_COPY_GB)
            if most_bytes is None
            else most_bytes
        )
        self.most_all_bytes = (
            cap_bytes(MAX_ALL_VARIABLE, MAX_ALL_GB)
            if most_all_bytes is None
            else most_all_bytes
        )
        self.ready: Ready | None = None
        self.wake = threading.Event()

    def path(self, copy_id: str) -> Path:
        return self.folder.path(f"{copy_id}.zip")

    def ask(self, user_id: int) -> DataCopyBody:
        now = self.now()
        with self.database.connect() as conn:
            conn.execute("SELECT pg_advisory_xact_lock(574, %s)", (user_id,))
            last = conn.execute(
                "SELECT asked_at FROM data_copies WHERE user_id = %s"
                " ORDER BY asked_at DESC LIMIT 1",
                (user_id,),
            ).fetchone()
            if last is not None and now - last["asked_at"] < ONE_A_DAY:
                wait = ONE_A_DAY - (now - last["asked_at"])
                raise AccountError(
                    429,
                    "too_many_requests",
                    ONE_A_DAY_MESSAGE,
                    int(wait.total_seconds()) + 1,
                )
            conn.execute(
                "INSERT INTO data_copies (id, user_id, asked_at) VALUES (%s, %s, %s)",
                (uuid.uuid4(), user_id, now),
            )
        self.wake.set()
        return DataCopyBody(state="preparing")

    def _latest(self, user_id: int) -> dict[str, Any] | None:
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT id, ready_at, bytes, expires_at FROM data_copies"
                " WHERE user_id = %s ORDER BY asked_at DESC LIMIT 1",
                (user_id,),
            ).fetchone()
        return None if row is None else dict(row)

    def state(self, user_id: int) -> DataCopyBody:
        row = self._latest(user_id)
        if row is None:
            return DataCopyBody(state="none")
        if row["ready_at"] is None:
            return DataCopyBody(state="preparing")
        if row["expires_at"] <= self.now() or not self.path(str(row["id"])).is_file():
            return DataCopyBody(state="none")
        return DataCopyBody(
            state="ready", bytes=row["bytes"], expires_at=row["expires_at"]
        )

    def file_of(self, user_id: int) -> tuple[Path, datetime] | None:
        """The account's own ZIP, ready and not past its days."""
        row = self._latest(user_id)
        if row is None or row["ready_at"] is None or row["expires_at"] <= self.now():
            return None
        path = self.path(str(row["id"]))
        return (path, row["ready_at"]) if path.is_file() else None

    def _room(self) -> bool:
        used = sum(
            self.folder.path(name).stat().st_size
            for name, _ in self.folder.names()
            if not name.startswith(".")
        )
        return used + self.most_bytes <= self.most_all_bytes

    def make_next(self) -> bool:
        """The oldest copy waiting, written; whether there was one."""
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT id, user_id FROM data_copies WHERE ready_at IS NULL"
                " ORDER BY asked_at, id LIMIT 1"
            ).fetchone()
        if row is None:
            return False
        if not self._room():
            log.warning("data copies: no room on the disk, the queue waits")
            return False
        copy_id, user_id = str(row["id"]), int(row["user_id"])
        try:
            size = build(
                self.database,
                user_id,
                self.path(copy_id),
                self.most_bytes,
                self.messages,
            )
        except Exception:
            # Asked again by the account, not tried over and over.
            log.exception("data copies: the copy %s was not written", copy_id)
            with self.database.connect() as conn:
                conn.execute("DELETE FROM data_copies WHERE id = %s", (copy_id,))
            return True
        now = self.now()
        with self.database.connect() as conn:
            kept = conn.execute(
                "UPDATE data_copies SET ready_at = %s, bytes = %s, expires_at = %s"
                " WHERE id = %s RETURNING id",
                (now, size, now + timedelta(days=KEPT_DAYS), copy_id),
            ).fetchone()
        if kept is None:
            # The account went while its copy was written.
            self.folder.remove(f"{copy_id}.zip")
            return True
        if self.ready is not None:
            self.ready(user_id, copy_id)
        return True

    def sweep(self) -> int:
        """The rows past their days taken away, and every file no row keeps;
        how many files went."""
        with self.database.connect() as conn:
            gone = conn.execute(
                "DELETE FROM data_copies WHERE expires_at <= %s RETURNING id",
                (self.now(),),
            ).fetchall()
            rows = conn.execute(
                "SELECT id FROM data_copies WHERE ready_at IS NOT NULL"
            ).fetchall()
        for row in gone:
            self.folder.remove(f"{row['id']}.zip")
        # What is left: files of rows gone some other way (an account
        # deleted while its copy was written), after STRAY_AFTER_S.
        return len(gone) + self.folder.keep_only({str(row["id"]) for row in rows})

    def before_account_delete(self, user_id: int) -> None:
        """The account's files go at once, before its rows. Never raises."""
        try:
            with self.database.connect() as conn:
                rows = conn.execute(
                    "SELECT id FROM data_copies WHERE user_id = %s", (user_id,)
                ).fetchall()
            for row in rows:
                self.folder.remove(f"{row['id']}.zip")
        except Exception:
            log.exception("data copies: the files of an account deleted were kept")


class DataCopyRound:
    """The worker, in a thread of its own while the app serves (run_with:
    started and stopped around its lifespan, so it never meets a database
    already closed): the copies waiting one after the other, then a look
    every LOOK_EVERY_S or when one is asked; the sweep every SWEEP_EVERY_S.
    A pool closed under it all the same (an app stopped without its
    lifespan) ends the round quietly: that is a shutdown, not a failure."""

    def __init__(self, copies: DataCopies) -> None:
        self.copies = copies
        self.swept_s = 0.0
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run, name="data-copies", daemon=True
        )
        self._thread.start()
        log.info("data copies: the round started")

    def stop(self) -> None:
        """No more rounds; one under way ends before this returns."""
        self._stop.set()
        self.copies.wake.set()
        thread, self._thread = self._thread, None
        if thread is not None and thread is not threading.current_thread():
            thread.join()

    def run_with(self, app: FastAPI) -> None:
        """Started when the app starts serving, stopped before it closes
        what it opened (the database's pool among them)."""
        inner = app.router.lifespan_context

        @asynccontextmanager
        async def lifespan(app_: FastAPI) -> AsyncIterator[Any]:
            async with inner(app_) as state:
                self.start()
                try:
                    yield state
                finally:
                    self.stop()

        app.router.lifespan_context = lifespan

    def _run(self) -> None:
        while not self._stop.is_set():
            if not self.once():
                return
            self.copies.wake.wait(LOOK_EVERY_S)
            self.copies.wake.clear()

    def once(self) -> bool:
        """One look; False when the database's pool is closed: the round
        is over."""
        try:
            while not self._stop.is_set() and self.copies.make_next():
                pass
            if time.monotonic() - self.swept_s >= SWEEP_EVERY_S:
                self.swept_s = time.monotonic()
                removed = self.copies.sweep()
                if removed:
                    log.info("data copies: %d file(s) removed", removed)
        except PoolClosed:
            log.debug("data copies: the database is closed, the round ends")
            return False
        except Exception:
            log.exception("data copies: the round failed")
        return True


# --- The endpoints ---


def copies_of(request: Request) -> DataCopies:
    copies: DataCopies | None = getattr(request.app.state, "data_copies", None)
    if copies is None:
        raise HTTPException(404, NO_FOLDER)
    return copies


Copies = Annotated[DataCopies, Depends(copies_of)]
Me = Annotated[UserBody, Depends(current_user)]


def data_copy_routes() -> APIRouter:
    router = APIRouter(tags=["accounts"], responses=ACCOUNT_ERRORS)

    @router.post("/me/data-copy", status_code=202)
    def ask(copies: Copies, user: Me) -> DataCopyBody:
        return copies.ask(user.id)

    @router.get("/me/data-copy")
    def state(copies: Copies, user: Me) -> DataCopyBody:
        return copies.state(user.id)

    @router.get(
        "/me/data-copy/file",
        response_class=FileResponse,
        responses={200: {"content": {"application/zip": {}}}},
    )
    def file(copies: Copies, user: Me) -> FileResponse:
        found = copies.file_of(user.id)
        if found is None:
            raise HTTPException(404, NO_COPY)
        path, ready_at = found
        return FileResponse(
            path,
            media_type="application/zip",
            filename=f"muw-data-{ready_at.date().isoformat()}.zip",
            headers={"Cache-Control": "private, no-store"},
        )

    return router


def ready_push(app: FastAPI) -> Ready:
    """Tells an account its copy is ready, on its own phones (push.py's
    data_copy_ready). Without install_push, nothing."""

    def tell(user_id: int, copy_id: str) -> None:
        pusher: Pusher | None = getattr(app.state, "pusher", None)
        if pusher is not None:
            pusher.notify(PushEvent("data_copy_ready", user_id, user_id, key=copy_id))

    return tell


def install_data_copy(app: FastAPI, copies: DataCopies | None) -> None:
    """The copies of the data; after install_accounts and install_push. With
    no folder (None) the endpoints answer 404."""
    app.state.data_copies = copies
    if copies is not None:
        if copies.ready is None:
            copies.ready = ready_push(app)
        leaving: list[Callable[[int], None]] | None = getattr(
            app.state, "before_account_delete", None
        )
        if leaving is not None:
            leaving.append(copies.before_account_delete)
    app.include_router(data_copy_routes())


def data_copies_from(
    database: Database, root: Path, now: Callable[[], datetime]
) -> DataCopies:
    """The copies under `root`/copies, with the caps of the environment."""
    return DataCopies(database, root, now)
