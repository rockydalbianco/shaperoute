"""A throwaway PostgreSQL with PostGIS for the tests that need one (TASK-114,
docs/DATABASE.md: a real database, no fakes).

SHAPEROUTE_TEST_DATABASE_URL points at a server to use, as a user that may
create databases. Otherwise the tests start the postgis/postgis image with
docker, once per run, and remove it at the end. Each test gets a database of
its own, dropped after it: `database_url` is created empty, for the tests that
build an old state and migrate it; `migrated_database_url` is a copy of a
database migrated once per run (TASK-559 C1b), for the tests that only need
the schema as it is now. One test never gets both: they would be two
databases, and a check on one would say nothing of the other.

Without docker and without the variable, the database tests are skipped on a
PC and fail in CI (CI=true): a database left out must not look green.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import time
import uuid
from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
import pytest
from psycopg import sql

from shaperoute_api.db import Database

URL_VARIABLE = "SHAPEROUTE_TEST_DATABASE_URL"
IMAGE = "postgis/postgis:16-3.4"
PASSWORD = "test-only"
START_TIMEOUT_S = 120

# The server only ever holds throwaway databases (TASK-559 C1a): its data
# lives in memory and it never waits for the disk. Durability is all these
# settings give up; SQL behaves exactly the same. Each test creates a
# database and applies every migration, so the disk waits were most of the
# API suite's time in CI.
THROWAWAY_SETTINGS = (
    "-c", "fsync=off",
    "-c", "synchronous_commit=off",
    "-c", "full_page_writes=off",
)  # fmt: skip
DATA_DIR = "/var/lib/postgresql/data"

EMPTY = "database_url"
MIGRATED = "migrated_database_url"


def _docker_server() -> Iterator[str]:
    container = subprocess.run(
        [
            "docker", "run", "-d", "--rm",
            "-e", f"POSTGRES_PASSWORD={PASSWORD}",
            "-p", "127.0.0.1::5432",
            "--tmpfs", DATA_DIR,
            IMAGE,
            *THROWAWAY_SETTINGS,
        ],
        check=True, capture_output=True, text=True,
    ).stdout.strip()  # fmt: skip
    try:
        port = (
            subprocess.run(
                ["docker", "port", container, "5432"],
                check=True,
                capture_output=True,
                text=True,
            )
            .stdout.split(":")[-1]
            .strip()
        )
        url = f"postgresql://postgres:{PASSWORD}@127.0.0.1:{port}/postgres"
        _wait_for(url)
        yield url
    finally:
        subprocess.run(_removal(container), capture_output=True)


def _removal(container: str) -> list[str]:
    # -v drops the image's anonymous PGDATA volume too: without it every run
    # left one behind and filled the Mac's docker disk (TASK-274). --rm does
    # the same only when the container stops on its own.
    return ["docker", "rm", "-f", "-v", container]


def _wait_for(url: str) -> None:
    # The image first initialises on a Unix socket only: TCP answers once the
    # real server is up.
    deadline = time.monotonic() + START_TIMEOUT_S
    while True:
        try:
            with psycopg.connect(url, connect_timeout=2) as conn:
                conn.execute("SELECT 1")
            return
        except psycopg.OperationalError:
            if time.monotonic() > deadline:
                raise
            time.sleep(0.5)


@pytest.fixture(scope="session")
def database_server() -> Iterator[str]:
    """The address of a server whose user may create databases."""
    given = os.environ.get(URL_VARIABLE, "").strip()
    if given:
        yield given
        return
    if shutil.which("docker") is None:
        why = f"no database: set {URL_VARIABLE} or install docker"
        if os.environ.get("CI"):
            pytest.fail(why)
        pytest.skip(why)
    yield from _docker_server()


def database_settings(admin: psycopg.Connection, name: str) -> list[str]:
    """The settings given to database `name` itself, for every role, as
    "key=value", sorted."""
    row = admin.execute(
        "SELECT s.setconfig FROM pg_db_role_setting s"
        " JOIN pg_database d ON d.oid = s.setdatabase"
        " WHERE d.datname = %s AND s.setrole = 0",
        (name,),
    ).fetchone()
    return sorted(row[0]) if row else []


@contextmanager
def _throwaway(server: str, template: str | None = None) -> Iterator[str]:
    """A database of its own, copied from `template` when given, dropped
    after the test."""
    name = f"test_{uuid.uuid4().hex[:12]}"
    create = sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name))
    if template is not None:
        # FILE_COPY copies the template's files as they are, without writing
        # them to the WAL: the faster way for a copy that never needs to
        # survive a crash.
        create = sql.SQL("CREATE DATABASE {} TEMPLATE {} STRATEGY FILE_COPY").format(
            sql.Identifier(name), sql.Identifier(template)
        )
    with psycopg.connect(server, autocommit=True) as admin:
        admin.execute(create)
        if template is not None:
            # A copy does not get the template's own settings (ALTER DATABASE
            # ... SET, as migration 0104's jit = off): they are set again.
            for setting in database_settings(admin, template):
                key, value = setting.split("=", 1)
                admin.execute(
                    sql.SQL("ALTER DATABASE {} SET {} = {}").format(
                        sql.Identifier(name), sql.Identifier(key), sql.Literal(value)
                    )
                )
    url = psycopg.conninfo.make_conninfo(server, dbname=name)
    try:
        yield url
    finally:
        with psycopg.connect(server, autocommit=True) as admin:
            admin.execute(
                sql.SQL("DROP DATABASE {} WITH (FORCE)").format(sql.Identifier(name))
            )


@pytest.fixture
def database_url(database_server: str) -> Iterator[str]:
    """An empty database for one test, dropped after it."""
    with _throwaway(database_server) as url:
        yield url


@pytest.fixture(scope="session")
def migrated_template(database_server: str) -> Iterator[str]:
    """The name of a database with every migration applied, once per run.

    Never handed to a test: it is only copied, and a copy cannot be made
    while anyone is connected to it."""
    with _throwaway(database_server) as url:
        Database(url).migrate()
        yield psycopg.conninfo.conninfo_to_dict(url)["dbname"]


@pytest.fixture
def migrated_database_url(
    database_server: str, migrated_template: str
) -> Iterator[str]:
    """A database for one test with every migration already applied, dropped
    after it. Database(url).migrate() on it applies nothing."""
    with _throwaway(database_server, template=migrated_template) as url:
        yield url


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    both = [
        item.nodeid
        for item in items
        if {EMPTY, MIGRATED} <= set(getattr(item, "fixturenames", ()))
    ]
    if both:
        raise pytest.UsageError(
            f"These tests get both {EMPTY} and {MIGRATED}, two different "
            f"databases; give each one of them only: {', '.join(both)}"
        )
