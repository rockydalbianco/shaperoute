"""The throwaway PostgreSQL of the tests really runs without waiting for the
disk (TASK-559 C1a): if the settings stopped reaching the server, the API
suite would quietly go back to being twice as slow in CI. And the migrated
copy each test gets (C1b) is the schema as it is now, its own for each test."""

from __future__ import annotations

import os

import psycopg
import pytest
from conftest import URL_VARIABLE, _throwaway, database_settings

from shaperoute_api.db import Database, migrations


def test_the_docker_server_never_waits_for_the_disk(database_server: str) -> None:
    if os.environ.get(URL_VARIABLE, "").strip():
        pytest.skip(f"{URL_VARIABLE} names a server of its own: its settings stay")
    with psycopg.connect(database_server) as conn:
        settings = {
            name: conn.execute(f"SHOW {name}").fetchone()[0]
            for name in ("fsync", "synchronous_commit", "full_page_writes")
        }
        data_directory = conn.execute("SHOW data_directory").fetchone()[0]
    assert settings == {
        "fsync": "off",
        "synchronous_commit": "off",
        "full_page_writes": "off",
    }
    assert data_directory == "/var/lib/postgresql/data"


def test_the_migrated_copy_has_every_migration_and_nothing_left_to_apply(
    migrated_database_url: str,
) -> None:
    with psycopg.connect(migrated_database_url) as conn:
        applied = [
            row[0]
            for row in conn.execute(
                "SELECT version FROM schema_migrations ORDER BY version"
            )
        ]
    assert applied == sorted(path.stem for path in migrations())
    assert Database(migrated_database_url).migrate() == []


def test_what_a_test_writes_never_reaches_the_next_copy(
    migrated_database_url: str, database_server: str, migrated_template: str
) -> None:
    with psycopg.connect(migrated_database_url) as conn:
        conn.execute("CREATE TABLE written_by_this_test (id int)")
    with _throwaway(database_server, template=migrated_template) as next_copy:
        with psycopg.connect(next_copy) as conn:
            found = conn.execute(
                "SELECT to_regclass('written_by_this_test')"
            ).fetchone()[0]
    assert found is None


def test_the_copy_has_the_model_s_own_settings(
    migrated_database_url: str, database_server: str, migrated_template: str
) -> None:
    copy = psycopg.conninfo.conninfo_to_dict(migrated_database_url)["dbname"]
    with psycopg.connect(database_server, autocommit=True) as admin:
        model = database_settings(admin, migrated_template)
        assert model, "the migrations give the database settings of its own (0104)"
        assert database_settings(admin, copy) == model
