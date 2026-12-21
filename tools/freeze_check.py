"""Every package of a `pip freeze` at the version constraints.txt names
(TASK-577, ADR-0451): CI checks the API image with it, so an image built
from the Dockerfile installs what the server runs.

    python3 tools/freeze_check.py constraints.txt FREEZE

Exit 1, naming them, when a package is missing from constraints.txt or at
another version. Standard library only: it runs on the runner's Python.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path


def normal(name: str) -> str:
    """A package name as pip compares them (PEP 503)."""
    return re.sub(r"[-_.]+", "-", name).lower()


def exact(text: str) -> dict[str, str]:
    """`name==version` lines, comments and blanks left out."""
    found: dict[str, str] = {}
    for line in text.splitlines():
        line = line.split("#", 1)[0].strip()
        if "==" in line:
            name, _, version = line.partition("==")
            found[normal(name)] = version.strip()
    return found


def faults(constraints: str, freeze: str) -> list[str]:
    pinned = exact(constraints)
    found = []
    for name, version in sorted(exact(freeze).items()):
        if name not in pinned:
            found.append(f"{name}=={version}: not in constraints.txt")
        elif pinned[name] != version:
            found.append(f"{name}=={version}: constraints.txt says {pinned[name]}")
    return found


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print("usage: freeze_check.py CONSTRAINTS FREEZE", file=sys.stderr)
        return 2
    wrong = faults(Path(argv[1]).read_text("utf-8"), Path(argv[2]).read_text("utf-8"))
    for line in wrong:
        print(f"::error::{line}")
    if not wrong:
        print("every package at the version of constraints.txt")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
