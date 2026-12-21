"""uvicorn keeps an idle connection longer than Caddy does (TASK-555 part
D3): the closing is always Caddy's, and a POST is never sent on a
connection the API is closing (a 502 Caddy does not try again)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from test_warm_zones import FakeProcesses

from shaperoute_api import __main__ as entry

# reverse_proxy's default keepalive towards the API (deploy/Caddyfile sets none).
CADDY_IDLE_S = 120


def test_the_api_keeps_an_idle_connection_longer_than_caddy(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: dict[str, Any] = {}

    def run(app: Any, host: str, port: int, **options: Any) -> None:
        asked.update(options, port=port)

    monkeypatch.setattr(entry.uvicorn, "run", run)
    # No route workers started for this.
    monkeypatch.setattr(entry, "RouteProcesses", FakeProcesses)
    monkeypatch.delenv("SHAPEROUTE_DATABASE_URL", raising=False)
    entry.main(["--cache-dir", str(tmp_path), "--no-insights"])
    assert asked["port"] == entry.DEFAULT_PORT
    assert asked["timeout_keep_alive"] == entry.KEEP_ALIVE_S
    assert entry.KEEP_ALIVE_S > CADDY_IDLE_S
