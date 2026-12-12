"""The sails of TASK-533 change no other route kept (ADR-0448, part G2a): the
engine's fingerprint, which keeps the routes and the examples drawn, leaves
the files that draw only under sail out, and no module that draws other
routes imports them. A sail kept has a fingerprint of its own, with those
files, as a swim (test_swim_fingerprint.py)."""

from __future__ import annotations

import ast
import shutil
from pathlib import Path

import route_engine
from route_engine.models import RouteRequest

from shaperoute_api.paddle_examples import engine_files
from shaperoute_api.route_store import (
    NOT_ROUTES,
    SAIL_ONLY,
    SAILING,
    SWIM_ONLY,
    RouteStore,
    code_fingerprint,
    engine_fingerprint,
)

ENGINE = Path(route_engine.__file__).parent
# The command line draws a sail too (`--activity sailing`); the API never
# imports it, so it draws none of the routes kept.
COMMAND_LINE = "__main__.py"


def _copy(to: Path) -> Path:
    folder = to / "route_engine"
    shutil.copytree(ENGINE, folder, ignore=shutil.ignore_patterns("__pycache__"))
    return folder


def _imported(path: Path) -> set[str]:
    """The modules of route_engine that `path` imports."""
    found: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text("utf-8"))):
        if isinstance(node, ast.Import):
            found.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            if node.level > 0:
                module = f"route_engine.{module}".rstrip(".")
            found.add(module)
            found.update(f"{module}.{alias.name}" for alias in node.names)
    return found


def test_the_sail_files_are_files_of_the_engine() -> None:
    # A name that is no file would leave nothing out.
    for name in SAIL_ONLY:
        assert (ENGINE / name).is_file(), name
    assert not SAIL_ONLY & SWIM_ONLY


def test_the_fingerprint_is_the_engine_without_the_sails(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    for name in SAIL_ONLY:
        (folder / name).unlink()

    assert engine_fingerprint(folder) == engine_fingerprint()
    assert engine_fingerprint(folder, swims=True) == engine_fingerprint(swims=True)


def test_a_change_to_a_sail_keeps_the_other_fingerprints(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    before = engine_fingerprint(folder)
    swims = engine_fingerprint(folder, swims=True)

    for name in SAIL_ONLY:
        with (folder / name).open("a", encoding="utf-8") as file:
            file.write("\n# another band\n")

    assert engine_fingerprint(folder) == before
    assert engine_fingerprint(folder, swims=True) == swims


def test_no_module_that_draws_other_routes_imports_a_sail() -> None:
    # If one did, the sails would draw the routes kept: take it out of
    # SAIL_ONLY.
    sails = {f"route_engine.{name.removesuffix('.py')}" for name in SAIL_ONLY}
    for path in sorted(ENGINE.rglob("*.py")):
        name = path.relative_to(ENGINE).as_posix()
        if name in NOT_ROUTES | SAIL_ONLY or name == COMMAND_LINE:
            continue
        assert not _imported(path) & sails, name


def test_a_sail_kept_has_a_fingerprint_with_the_sails(tmp_path: Path) -> None:
    # The files as they are (code_fingerprint): through SAME_ROUTES_AS the
    # sails and every other route resolve today to one earlier engine.
    folder = _copy(tmp_path)
    before = code_fingerprint(folder, sails=True)
    assert before != code_fingerprint(folder)
    with (folder / "sail_water.py").open("a", encoding="utf-8") as file:
        file.write("\n# another band\n")
    assert code_fingerprint(folder, sails=True) != before
    assert engine_fingerprint(folder, sails=True) != engine_fingerprint(folder)


def test_the_paddling_examples_are_drawn_without_the_sails() -> None:
    # The app's paddling examples say the engine that drew them
    # (paddle_examples.engine_fingerprint): the sails are not part of it.
    files = {path.relative_to(ENGINE).as_posix() for path in engine_files()}
    assert not files & SAIL_ONLY


def test_a_sail_is_kept_by_the_sails_fingerprint(tmp_path: Path) -> None:
    # The store keeps a sail by the engine with the sails' files: a change
    # to the sails' band draws it again, the paddle stays kept. (Today both
    # resolve to one earlier engine through SAME_ROUTES_AS; the activity in
    # the key keeps them apart.)
    store = RouteStore(tmp_path)
    start = (45.4612, 10.5503)
    sail = RouteRequest(start=start, shape="circle", distance_m=5_556, activity=SAILING)
    paddle = RouteRequest(
        start=start, shape="circle", distance_m=2_000, activity="paddling"
    )
    assert store._engine_of(sail) == engine_fingerprint(sails=True)
    assert store._engine_of(paddle) == engine_fingerprint()
