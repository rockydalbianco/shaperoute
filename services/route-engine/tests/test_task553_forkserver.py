"""Nearby starts from workers born with the engine (TASK-553 part M-c).

On Linux, the server's system, the workers come from a process that
already imported route_engine.nearby_starts; elsewhere, and on the phone,
they start as before from a new interpreter. The plans themselves are
checked by the proof of the API (services/api/tests/test_same_routes.py).
"""

from __future__ import annotations

import multiprocessing
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

# What this module found when a process first imported it: in a worker
# born from the fork server, the engine was there already.
BORN_WITH = {name: name in sys.modules for name in ("route_engine.nearby_starts",)}

from route_engine import nearby_starts  # noqa: E402
from route_engine.nearby_starts import _start_context, _Workers  # noqa: E402

ENGINE = Path(__file__).resolve().parents[1]
FORKSERVER = "forkserver" in multiprocessing.get_all_start_methods()


def _born_with(pipe: Any) -> None:
    pipe.send(BORN_WITH)


def _ask(context: Any) -> dict[str, bool]:
    ours, theirs = context.Pipe()
    process = context.Process(target=_born_with, args=(theirs,), daemon=True)
    process.start()
    theirs.close()
    try:
        answer: dict[str, bool] = ours.recv()
    finally:
        process.join(10)
    return answer


def _forkserver() -> Any:
    context = multiprocessing.get_context("forkserver")
    context.set_forkserver_preload(["route_engine.nearby_starts"])
    return context


@pytest.mark.parametrize(
    ("platform", "method"),
    [
        ("linux", "forkserver"),
        ("darwin", "spawn"),
        ("win32", "spawn"),
        ("emscripten", "spawn"),  # the phone, in Pyodide
    ],
)
def test_how_the_workers_start(
    platform: str, method: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(nearby_starts.sys, "platform", platform)
    assert _start_context().get_start_method() == method


def test_importing_the_module_starts_nothing() -> None:
    done = subprocess.run(
        [
            sys.executable,
            "-c",
            "import route_engine.nearby_starts, multiprocessing.forkserver as f;"
            "print(f._forkserver._forkserver_pid, f._forkserver._preload_modules)",
        ],
        capture_output=True,
        text=True,
        check=True,
        cwd=ENGINE,
        env={"PYTHONPATH": str(ENGINE), "PATH": ""},
    )
    assert done.stdout.strip() == "None ['__main__']"


@pytest.mark.skipif(not FORKSERVER, reason="no fork server on this system")
def test_a_worker_is_born_with_the_engine() -> None:
    assert _ask(_forkserver()) == {"route_engine.nearby_starts": True}


def test_a_worker_of_before_imports_it() -> None:
    spawned = multiprocessing.get_context("spawn")
    assert _ask(spawned) == {"route_engine.nearby_starts": False}


class _Echo:
    """A job that answers where it was asked to start."""

    def here(self, start: Any, source: Any) -> str:
        return f"from {start} with {source}"


@pytest.mark.skipif(not FORKSERVER, reason="no fork server on this system")
def test_workers_from_the_fork_server_answer_and_stop(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(nearby_starts, "_start_context", _forkserver)
    starts = [(46.0, 11.0), (46.1, 11.1), (46.2, 11.2)]
    workers = _Workers(_Echo(), starts, "zone")  # type: ignore[arg-type]
    try:
        for i, start in enumerate(starts):
            outcome = workers.outcome(i, 30.0)
            assert outcome is not None
            assert outcome[0] == f"from {start} with zone"
    finally:
        workers.stop()
