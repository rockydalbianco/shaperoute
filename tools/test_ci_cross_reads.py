"""The guard of CROSS_READS in tools/ci_changes.py (TASK-559 C2, ADR-0437).

A pull request that changes only the app's own files runs only the mobile job.
That is safe only while CROSS_READS lists every file of the app that the
other jobs read: the Python of services/ and tools/, and the Docker image.
This test reads that Python (its syntax tree: comments and docstrings, which
only name files for people, do not count), follows `Path / "a" / "b"` chains
through the module's own constants, and reads the Dockerfile and
.dockerignore. Every app path found must be covered by CROSS_READS, and every
entry of CROSS_READS must still exist: the list cannot fall behind the code.

What it cannot see: a path built in one module from a constant imported from
another, or from a variable. For those, main still runs everything.

Standard library only, as the rest of tools/.
"""

from __future__ import annotations

import ast
import functools
import re
from pathlib import Path

import pytest
from ci_changes import APP, CROSS_READS, is_cross_read

REPO_ROOT = Path(__file__).resolve().parent.parent
PYTHON_ROOTS = ("services", "tools")
DOCKER_FILES = ("Dockerfile", ".dockerignore")

# The files that handle app paths as data, not as files to read.
NOT_READERS = (
    "tools/ci_changes.py",
    "tools/test_ci_changes.py",
    "tools/test_ci_cross_reads.py",
)

# Folders that are not the repository's Python: virtual environments, caches.
SKIPPED_PARTS = {"node_modules", "__pycache__", "site-packages", "build", "dist"}

# A part of a chain that is not a string: a variable, a call.
UNKNOWN = "?"

APP_PATH = re.compile(r"(?:^|[/\s\"'(=])(apps/[^\s\"'),:;*]*)")


def _docstrings(tree: ast.AST) -> set[int]:
    found = set()
    for node in ast.walk(tree):
        if isinstance(
            node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
        ):
            body = node.body
            if (
                body
                and isinstance(body[0], ast.Expr)
                and isinstance(body[0].value, ast.Constant)
                and isinstance(body[0].value.value, str)
            ):
                found.add(id(body[0].value))
    return found


def _is_division(node: ast.AST) -> bool:
    return isinstance(node, ast.BinOp) and isinstance(node.op, ast.Div)


def _parts(node: ast.AST, names: dict[str, list[str]]) -> list[str]:
    """The parts of a `a / "b" / "c"` chain: strings as they are, the
    module's own path constants resolved, anything else UNKNOWN."""
    if _is_division(node):
        assert isinstance(node, ast.BinOp)
        return _parts(node.left, names) + _parts(node.right, names)
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return [node.value]
    if isinstance(node, ast.Name) and node.id in names:
        return names[node.id]
    return [UNKNOWN]


def _leftmost_name(node: ast.AST) -> str | None:
    while _is_division(node):
        assert isinstance(node, ast.BinOp)
        node = node.left
    return node.id if isinstance(node, ast.Name) else None


def app_paths_in_python(source: str) -> set[str]:
    """The app paths a Python source names outside its docstrings: a folder
    read through a variable part ends with "/"."""
    tree = ast.parse(source)
    docstrings = _docstrings(tree)
    # The module's path constants, `NAME = <chain>`, in order.
    names: dict[str, list[str]] = {}
    constants: dict[str, ast.AST] = {}
    for statement in tree.body:
        if (
            isinstance(statement, ast.Assign)
            and len(statement.targets) == 1
            and isinstance(statement.targets[0], ast.Name)
            and _is_division(statement.value)
        ):
            names[statement.targets[0].id] = _parts(statement.value, names)
            constants[statement.targets[0].id] = statement.value
    # Inner pieces of a chain are read with the whole chain; a constant that
    # starts other chains is read through them, not as a folder of its own.
    inner: set[int] = set()
    bases: set[str] = set()
    for node in ast.walk(tree):
        if _is_division(node):
            assert isinstance(node, ast.BinOp)
            inner.update((id(node.left), id(node.right)))
            base = _leftmost_name(node)
            if base is not None:
                bases.add(base)
    as_bases = {id(constants[name]) for name in bases if name in constants}
    found: set[str] = set()
    for node in ast.walk(tree):
        if id(node) in inner or id(node) in as_bases or id(node) in docstrings:
            continue
        if _is_division(node):
            parts = _parts(node, names)
        elif isinstance(node, ast.Constant) and isinstance(node.value, str):
            parts = [node.value]
        else:
            continue
        found.update(_app_paths("/".join(parts)))
    return found


def _app_paths(text: str) -> set[str]:
    found = set()
    for match in APP_PATH.finditer(text):
        path = match.group(1)
        if f"/{UNKNOWN}" in path:
            # Up to the first part that is not known: that whole folder.
            path = path[: path.index(f"/{UNKNOWN}")] + "/"
        found.add(path.rstrip("."))
    return found


def app_paths_in_docker(text: str) -> set[str]:
    return {path for path in _app_paths(text.replace("!", " ")) if path}


def python_files() -> list[Path]:
    files = []
    for root in PYTHON_ROOTS:
        for path in (REPO_ROOT / root).rglob("*.py"):
            parts = path.relative_to(REPO_ROOT).parts
            if any(part.startswith(".") or part in SKIPPED_PARTS for part in parts):
                continue
            if path.relative_to(REPO_ROOT).as_posix() in NOT_READERS:
                continue
            files.append(path)
    return sorted(files)


def covered(path: str) -> bool:
    """A file is covered by an entry; a folder only by an entry that holds
    all of it."""
    if not path.startswith(APP):
        # Another app, or apps/ itself: ci_changes runs everything for it.
        return True
    if path.endswith("/") or (REPO_ROOT / path).is_dir():
        folder = path.rstrip("/") + "/"
        return any(
            entry.endswith("/") and folder.startswith(entry) for entry in CROSS_READS
        )
    return is_cross_read(path)


@functools.cache
def every_app_path() -> dict[str, tuple[str, ...]]:
    """Each app path the other jobs read, with the files that name it. Read
    once for every test."""
    found: dict[str, list[str]] = {}
    for path in python_files():
        name = path.relative_to(REPO_ROOT).as_posix()
        for app_path in app_paths_in_python(path.read_text(encoding="utf-8")):
            found.setdefault(app_path, []).append(name)
    for docker in DOCKER_FILES:
        text = (REPO_ROOT / docker).read_text(encoding="utf-8")
        for app_path in app_paths_in_docker(text):
            found.setdefault(app_path, []).append(docker)
    return {path: tuple(readers) for path, readers in found.items()}


def test_every_app_file_read_by_another_job_is_in_cross_reads() -> None:
    missing = {
        path: readers
        for path, readers in sorted(every_app_path().items())
        if not covered(path)
    }
    assert not missing, (
        "add these to CROSS_READS in tools/ci_changes.py (a folder ends with /): "
        + "; ".join(
            f"{path} (read by {', '.join(readers)})"
            for path, readers in missing.items()
        )
    )


def test_python_and_docker_do_read_app_files() -> None:
    """If the reading broke, the test above would pass on nothing."""
    found = every_app_path()
    assert "apps/mobile/src/paddle/lakes.json" in found
    assert "Dockerfile" in found["apps/mobile/src/paddle/lakes.json"]
    assert len(found) >= 10


@pytest.mark.parametrize("entry", CROSS_READS)
def test_every_entry_of_cross_reads_exists(entry: str) -> None:
    path = REPO_ROOT / entry
    assert path.is_dir() if entry.endswith("/") else path.is_file(), entry


@pytest.mark.parametrize("entry", CROSS_READS)
def test_every_entry_of_cross_reads_is_still_read(entry: str) -> None:
    found = every_app_path()
    if entry.endswith("/"):
        assert any((path.rstrip("/") + "/").startswith(entry) for path in found), entry
    else:
        assert entry in found, entry


# The reading itself, on made-up sources.


def test_a_chain_of_parts_is_one_path() -> None:
    source = (
        "from pathlib import Path\n"
        'OUT = Path("x") / "apps" / "mobile" / "src" / "a.json"\n'
    )
    assert app_paths_in_python(source) == {"apps/mobile/src/a.json"}


def test_a_constant_that_starts_other_chains_is_followed() -> None:
    source = (
        'ROOT = Path(".")\n'
        'APPDIR = ROOT / "apps" / "mobile"\n'
        'def f():\n    return APPDIR / "src" / "b.ts"\n'
    )
    assert app_paths_in_python(source) == {"apps/mobile/src/b.ts"}


def test_a_variable_part_reads_the_whole_folder() -> None:
    source = 'def f(name):\n    return ROOT / "apps" / "mobile" / "assets" / name\n'
    assert app_paths_in_python(source) == {"apps/mobile/assets/"}


def test_a_constant_used_on_its_own_is_a_folder_read() -> None:
    source = (
        'PADDLE = ROOT / "apps" / "mobile" / "src" / "paddle"\n'
        'files = PADDLE.glob("*")\n'
    )
    assert app_paths_in_python(source) == {"apps/mobile/src/paddle"}
    assert not covered("apps/mobile/src/paddl")


def test_a_plain_string_counts() -> None:
    source = 'OUT = Path("apps/mobile/src/air/egm96Grid.ts")\n'
    assert app_paths_in_python(source) == {"apps/mobile/src/air/egm96Grid.ts"}


def test_docstrings_and_comments_do_not_count() -> None:
    source = (
        '"""Mirrors apps/mobile/src/a.ts."""\n'
        "# As apps/mobile/src/b.ts does.\n"
        'def f():\n    """Like apps/mobile/src/c.ts."""\n    return 1\n'
    )
    assert app_paths_in_python(source) == set()


def test_docker_lines() -> None:
    text = (
        "!apps/mobile/src/paddle/lakes.json\n"
        "COPY apps/mobile/src/x.json apps/mobile/src/\n"
    )
    assert app_paths_in_docker(text) == {
        "apps/mobile/src/paddle/lakes.json",
        "apps/mobile/src/x.json",
        "apps/mobile/src/",
    }


def test_a_folder_is_covered_only_by_a_folder_that_holds_it() -> None:
    assert covered("apps/mobile/src/paddle/")
    assert covered("apps/mobile/src/paddle/new.json")
    assert not covered("apps/mobile/src/")
    assert not covered("apps/mobile/src/explore/")
    assert covered("apps/mobile/src/explore/presets.ts")
