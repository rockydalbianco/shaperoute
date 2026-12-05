"""The engine stays a pure library (TASK-575 A, CLAUDE.md «Confini dei moduli»).

``route_engine`` imports nothing from ``shaperoute_api`` or ``shaperoute_ai``,
and no engine test can open a connection without ``@pytest.mark.network``.
"""

from __future__ import annotations

import ast
import socket
import subprocess
import sys
from pathlib import Path

import pytest

ENGINE = Path(__file__).resolve().parents[1] / "route_engine"
FORBIDDEN = ("shaperoute_api", "shaperoute_ai")


def imported_modules(source: str) -> list[str]:
    """Every absolute module name a source file imports."""
    names: list[str] = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            names.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            names.append(node.module)
    return names


def forbidden_in(source: str) -> list[str]:
    return [
        name for name in imported_modules(source) if name.split(".")[0] in FORBIDDEN
    ]


def test_no_engine_file_imports_api_or_ai() -> None:
    files = sorted(ENGINE.rglob("*.py"))
    assert files, ENGINE
    found = {
        str(path.relative_to(ENGINE)): names
        for path in files
        if (names := forbidden_in(path.read_text(encoding="utf-8")))
    }
    assert found == {}


def test_the_check_sees_every_import_form() -> None:
    source = (
        "import shaperoute_api\n"
        "import shaperoute_ai.readings as r\n"
        "from shaperoute_api.schemas import RouteBody\n"
        "from . import shaperoute_api\n"
        "def f():\n    import shaperoute_ai\n"
    )
    assert forbidden_in(source) == [
        "shaperoute_api",
        "shaperoute_ai.readings",
        "shaperoute_api.schemas",
        "shaperoute_ai",
    ]


def test_importing_the_engine_loads_neither_api_nor_ai() -> None:
    code = (
        "import sys, route_engine, route_engine.__main__\n"
        f"print([m for m in sys.modules if m.split('.')[0] in {FORBIDDEN!r}])\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=ENGINE.parent,
        capture_output=True,
        text=True,
        timeout=120,
        check=True,
    )
    assert result.stdout.strip() == "[]"


def test_a_connection_out_fails_without_the_network_mark() -> None:
    with pytest.raises(RuntimeError, match="mark the test @pytest.mark.network"):
        socket.create_connection(("192.0.2.1", 80), timeout=1)
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        with pytest.raises(RuntimeError, match="without network"):
            sock.connect(("192.0.2.1", 80))


def test_loopback_and_unix_sockets_still_work() -> None:
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.bind(("127.0.0.1", 0))
    server.listen(1)
    try:
        with socket.create_connection(server.getsockname(), timeout=5):
            pass
    finally:
        server.close()
    left, right = socket.socketpair()
    left.close()
    right.close()
