"""The whole schema's foreign keys, read from the migrated database
(TASK-573 part A, ADR-0450).

Two rules that the per-feature tests cannot see, because each looks at its
own tables only:

- every foreign key to `users` deletes or empties its rows when the account
  is deleted (ON DELETE CASCADE or SET NULL), so `DELETE /me` never fails
  on a table someone forgot;
- every foreign key has an index whose first columns are the key's columns,
  so deleting the parent row (a run, a post, an account) finds the rows that
  point at it through the index instead of reading the whole table.

A new migration that breaks either rule fails here, with the table and the
columns to fix in the message.
"""

from __future__ import annotations

import pytest

from shaperoute_api.db import Database

# Foreign keys left without an index on purpose, as "table(columns)", each
# with its reason. Empty: every key has its index (migration 0112).
UNINDEXED_ON_PURPOSE: dict[str, str] = {}

# Every foreign key of the public schema, with its columns in key order and
# whether an index starts with exactly those columns. pg_index.indkey is an
# int2vector numbered from 0; its slice is renumbered from 1, as conkey is.
KEYS_SQL = """
SELECT
    c.conrelid::regclass::text AS table_name,
    c.confrelid::regclass::text AS parent,
    c.confdeltype AS on_delete,
    array(
        SELECT a.attname::text
        FROM unnest(c.conkey) WITH ORDINALITY AS k (attnum, n)
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
        ORDER BY k.n
    ) AS columns,
    EXISTS (
        SELECT 1 FROM pg_index i
        WHERE i.indrelid = c.conrelid
          AND (i.indkey::int2[])[0:cardinality(c.conkey) - 1] = c.conkey
    ) AS indexed
FROM pg_constraint c
WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
ORDER BY 1, 4
"""


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


def keys(database: Database) -> list[dict[str, object]]:
    with database.connect() as conn:
        return [dict(row) for row in conn.execute(KEYS_SQL).fetchall()]


def named(key: dict[str, object]) -> str:
    columns = key["columns"]
    assert isinstance(columns, list)
    return f"{key['table_name']}({', '.join(columns)})"


def test_the_schema_has_foreign_keys_to_read(database: Database) -> None:
    """The query reads what it should: a schema this size has well over a
    hundred keys, and the ones of 0001 are there."""
    found = keys(database)
    assert len(found) > 100
    assert {
        "table_name": "sessions",
        "parent": "users",
        "on_delete": "c",
        "columns": ["user_id"],
        "indexed": True,
    } in found


def test_every_key_to_users_goes_with_the_account(database: Database) -> None:
    kept = [
        f"{named(key)} ON DELETE {key['on_delete']}"
        for key in keys(database)
        if key["parent"] == "users" and key["on_delete"] not in ("c", "n")
    ]
    assert not kept, (
        "Foreign keys to users that would stop or outlive DELETE /me; give"
        f" them ON DELETE CASCADE or SET NULL: {kept}"
    )


def test_every_foreign_key_has_an_index(database: Database) -> None:
    missing = sorted(
        named(key)
        for key in keys(database)
        if not key["indexed"] and named(key) not in UNINDEXED_ON_PURPOSE
    )
    assert not missing, (
        "Foreign keys with no index that starts with their columns: deleting"
        " the parent row reads the whole table once per row. Add a"
        f" CREATE INDEX in the next migration: {missing}"
    )


def test_the_keys_left_unindexed_still_exist(database: Database) -> None:
    """An exception for a key that is gone, or now indexed, is removed."""
    unindexed = {named(key) for key in keys(database) if not key["indexed"]}
    assert set(UNINDEXED_ON_PURPOSE) <= unindexed
