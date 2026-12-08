"""The FIT course for a watch draws no route (TASK-599, ADR-0465): the
engine's fingerprint, which keeps the routes drawn, leaves it out."""

from __future__ import annotations

import shutil
from pathlib import Path

import route_engine

from shaperoute_api.route_store import NOT_ROUTES, engine_fingerprint

ENGINE = Path(route_engine.__file__).parent


def _copy(to: Path) -> Path:
    folder = to / "route_engine"
    shutil.copytree(ENGINE, folder, ignore=shutil.ignore_patterns("__pycache__"))
    return folder


def test_the_course_is_not_a_route() -> None:
    assert "export_fit.py" in NOT_ROUTES
    assert (ENGINE / "export_fit.py").is_file()


def test_the_fingerprint_is_the_engine_without_the_course(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    (folder / "export_fit.py").unlink()

    assert engine_fingerprint(folder) == engine_fingerprint()


def test_a_change_to_the_course_keeps_the_fingerprint(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    before = engine_fingerprint(folder)

    with (folder / "export_fit.py").open("a", encoding="utf-8") as file:
        file.write("\n# another course\n")

    assert engine_fingerprint(folder) == before
