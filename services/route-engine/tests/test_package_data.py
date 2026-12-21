"""Every data file of the engine goes with an installed package (TASK-577).

CI installs the engine editable and the image runs it from its sources, so a
data file missing from `[tool.setuptools.package-data]` works everywhere
here and is missing only from a wheel (`pip install services/route-engine`):
letters_block.json was. This checks the globs of pyproject.toml against the
files, without installing anything.
"""

from __future__ import annotations

import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "route_engine"


def package_data() -> dict[str, list[str]]:
    with (ROOT / "pyproject.toml").open("rb") as file:
        found = tomllib.load(file)["tool"]["setuptools"]["package-data"]
    assert isinstance(found, dict)
    return found


def packaged(path: Path, globs: dict[str, list[str]]) -> bool:
    """Whether a glob of the package that holds `path` (the nearest folder
    with an __init__.py) covers it."""
    folder = path.parent
    while not (folder / "__init__.py").exists():
        folder = folder.parent
    name = ".".join(folder.relative_to(ROOT).parts)
    relative = path.relative_to(folder)
    return any(relative.match(glob) for glob in globs.get(name, []))


def data_files() -> list[Path]:
    return sorted(
        path
        for path in PACKAGE.rglob("*")
        if path.is_file()
        and path.suffix not in {".py", ".pyc"}
        and not path.name.startswith(".")
    )


def test_every_data_file_is_in_the_package_data() -> None:
    globs = package_data()
    files = data_files()
    assert PACKAGE / "letters_block.json" in files
    missing = [str(p.relative_to(ROOT)) for p in files if not packaged(p, globs)]
    assert missing == []


def test_a_file_outside_the_globs_is_found() -> None:
    globs = {"route_engine": ["letters.json"]}
    assert packaged(PACKAGE / "letters.json", globs)
    assert not packaged(PACKAGE / "letters_block.json", globs)
    outline = next((PACKAGE / "shapes" / "outlines").glob("*.json"))
    assert not packaged(outline, globs)
    assert packaged(outline, {"route_engine.shapes": ["outlines/*.json"]})
