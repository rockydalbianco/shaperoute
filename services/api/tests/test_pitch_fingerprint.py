"""Drawing on a pitch (TASK-552 part I, ADR-0436) changes no route kept: the
engine's fingerprint, which keeps the examples drawn, leaves its modules out
(route_store.PITCH_ONLY), as it does the snow's (test_snow_fingerprint.py),
and no module that draws other routes imports them."""

from __future__ import annotations

import ast
import shutil
from pathlib import Path

import route_engine

from shaperoute_api.paddle_examples import engine_files
from shaperoute_api.route_store import (
    ANCHORED_ONLY,
    DRAWN_WATER_ONLY,
    NOT_ROUTES,
    PITCH_ONLY,
    SAIL_ONLY,
    SNOW_ONLY,
    SWIM_ONLY,
    WALK_ONLY,
    engine_fingerprint,
)

ENGINE = Path(route_engine.__file__).parent
COMMAND_LINE = "__main__.py"


def _imported(path: Path) -> set[str]:
    """The modules of route_engine that `path` imports (as
    test_snow_fingerprint reads them; not imported from there: in CI the
    tests folder is not a package)."""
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


def _copy(to: Path) -> Path:
    folder = to / "route_engine"
    shutil.copytree(ENGINE, folder, ignore=shutil.ignore_patterns("__pycache__"))
    return folder


def test_the_files_exist_and_are_left_out() -> None:
    assert PITCH_ONLY == {"numbers.json", "numbers.py", "pitch_shape.py"}
    for name in PITCH_ONLY:
        assert (ENGINE / name).is_file(), name
    others = (
        NOT_ROUTES
        | SWIM_ONLY
        | SAIL_ONLY
        | ANCHORED_ONLY
        | DRAWN_WATER_ONLY
        | SNOW_ONLY
        | WALK_ONLY
    )
    assert not PITCH_ONLY & others


def test_the_fingerprint_is_the_engine_without_them(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    for name in PITCH_ONLY:
        (folder / name).unlink()
    assert engine_fingerprint(folder) == engine_fingerprint()
    assert engine_fingerprint(folder, swims=True) == engine_fingerprint(swims=True)
    assert engine_fingerprint(folder, sails=True) == engine_fingerprint(sails=True)


def test_a_change_to_them_keeps_the_fingerprint(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    before = engine_fingerprint(folder), engine_fingerprint(folder, swims=True)
    for name in ("numbers.py", "pitch_shape.py"):
        with (folder / name).open("a", encoding="utf-8") as file:
            file.write("\n# another pitch\n")
    numbers = folder / "numbers.json"
    numbers.write_text(
        numbers.read_text("utf-8").replace('"gap": 0.35', '"gap": 0.4'), "utf-8"
    )
    assert (
        engine_fingerprint(folder),
        engine_fingerprint(folder, swims=True),
    ) == before


def test_no_module_that_draws_other_routes_imports_them() -> None:
    # If one did, the pitch would draw the routes kept: take it out of
    # PITCH_ONLY.
    pitchy = {
        f"route_engine.{name.removesuffix('.py')}"
        for name in PITCH_ONLY
        if name.endswith(".py")
    }
    for path in sorted(ENGINE.rglob("*.py")):
        name = path.relative_to(ENGINE).as_posix()
        if name in PITCH_ONLY or name == COMMAND_LINE:
            continue
        assert not _imported(path) & pitchy, name


def test_the_paddling_examples_are_drawn_without_them() -> None:
    files = {path.relative_to(ENGINE).as_posix() for path in engine_files()}
    assert not files & PITCH_ONLY
