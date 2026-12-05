"""The throwaway PostgreSQL of the tests really runs without waiting for the
disk (TASK-559 C1a): if the settings stopped reaching the server, the API
suite would quietly go back to being twice as slow in CI."""

from __future__ import annotations

import os

import psycopg
import pytest
from conftest import URL_VARIABLE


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
