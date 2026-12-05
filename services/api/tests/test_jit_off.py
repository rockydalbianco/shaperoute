"""PostgreSQL's JIT is off for the whole database after the migrations
(TASK-555 part A, migration 0104): a connection opened after them plans
without it, with no SET of its own."""

from __future__ import annotations

import psycopg
from test_personal_bests import database  # noqa: F401  (the bests' fixture)

from shaperoute_api.db import Database


def test_a_new_connection_has_the_jit_off(database: Database) -> None:  # noqa: F811
    with psycopg.connect(database.url) as conn:
        row = conn.execute("SHOW jit").fetchone()
    assert row is not None
    assert row[0] == "off"


def test_the_setting_is_the_database_s_own(database: Database) -> None:  # noqa: F811
    with psycopg.connect(database.url) as conn:
        row = conn.execute(
            "SELECT s.setconfig FROM pg_db_role_setting s"
            " JOIN pg_database d ON d.oid = s.setdatabase"
            " WHERE d.datname = current_database() AND s.setrole = 0"
        ).fetchone()
    assert row is not None
    assert "jit=off" in row[0]
