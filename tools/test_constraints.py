"""The exact versions of constraints.txt (TASK-577, ADR-0451): every
third-party dependency of the three pyproject.toml has its `==` line, inside
the range its pyproject.toml allows; the Dockerfile and every pip install of
CI use the file; CI runs the Python minor of the server's image. Standard
library only."""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONSTRAINTS = ROOT / "constraints.txt"
PACKAGES = ("route-engine", "ai", "api")
OURS = {"route-engine", "shaperoute-ai", "shaperoute-api"}
OPERATORS = ("==", "!=", ">=", "<=", ">", "<")


def normal(name: str) -> str:
    """A package name as pip compares them (PEP 503)."""
    return re.sub(r"[-_.]+", "-", name).lower()


def version(text: str) -> tuple[int, ...]:
    return tuple(int(part) for part in text.strip().split("."))


def pins() -> dict[str, str]:
    found: dict[str, str] = {}
    for line in CONSTRAINTS.read_text("utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        name, sep, exact = line.partition("==")
        assert sep and exact, f"not an exact pin: {line}"
        assert normal(name) not in found, f"twice: {name}"
        found[normal(name)] = exact.strip()
    return found


def requirements() -> list[str]:
    """Every dependency of the three packages, `dev` too, but ours."""
    found: list[str] = []
    for package in PACKAGES:
        with (ROOT / "services" / package / "pyproject.toml").open("rb") as file:
            project = tomllib.load(file)["project"]
        for requirement in [
            *project["dependencies"],
            *project.get("optional-dependencies", {}).get("dev", []),
        ]:
            if normal(split(requirement)[0]) not in OURS:
                found.append(requirement)
    return found


def split(requirement: str) -> tuple[str, list[tuple[str, str]]]:
    """`psycopg[binary,pool]>=3.2,<4` -> ("psycopg", [(">=", "3.2"), ("<", "4")])."""
    match = re.fullmatch(r"\s*([A-Za-z0-9_.-]+)(\[[^\]]*\])?\s*(.*)", requirement)
    assert match, requirement
    specifiers: list[tuple[str, str]] = []
    for part in filter(None, (p.strip() for p in match.group(3).split(","))):
        operator = next(op for op in OPERATORS if part.startswith(op))
        specifiers.append((operator, part[len(operator) :]))
    return match.group(1), specifiers


def allows(specifiers: list[tuple[str, str]], exact: str) -> bool:
    have = version(exact)
    checks = {
        "==": lambda v: have == v,
        "!=": lambda v: have != v,
        ">=": lambda v: have >= v,
        "<=": lambda v: have <= v,
        ">": lambda v: have > v,
        "<": lambda v: have < v,
    }
    return all(checks[op](version(v)) for op, v in specifiers)


def test_every_dependency_is_pinned_inside_its_range() -> None:
    exact = pins()
    missing, outside = [], []
    for requirement in requirements():
        name, specifiers = split(requirement)
        if normal(name) not in exact:
            missing.append(name)
        elif not allows(specifiers, exact[normal(name)]):
            outside.append(f"{requirement} vs {exact[normal(name)]}")
    assert missing == []
    assert outside == []


def test_the_range_check() -> None:
    name, specifiers = split("psycopg[binary,pool]>=3.2,<4")
    assert name == "psycopg"
    assert allows(specifiers, "3.3.9")
    assert not allows(specifiers, "4.0.0")
    assert not allows(split("fastapi>=0.141,<1")[1], "0.140.9")
    assert allows(split("black>=26.10,<27")[1], "26.10.1")
    assert not allows(split("black>=26.10,<27")[1], "27.1.0")


def test_the_image_installs_with_the_constraints() -> None:
    dockerfile = (ROOT / "Dockerfile").read_text("utf-8")
    assert "COPY constraints.txt ./" in dockerfile
    assert "pip install -c constraints.txt -r /tmp/requirements.txt" in dockerfile
    assert "!constraints.txt" in (ROOT / ".dockerignore").read_text("utf-8")


def test_every_pip_install_of_ci_uses_the_constraints() -> None:
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text("utf-8")
    installs = re.findall(r"^\s+pip install (?!--upgrade pip).*$", ci, re.MULTILINE)
    assert installs
    assert [line for line in installs if "-c " not in line] == []


def test_ci_runs_the_python_of_the_image() -> None:
    dockerfile = (ROOT / "Dockerfile").read_text("utf-8")
    image = re.search(r"^FROM python:(\d+)\.(\d+)\.\d+-slim$", dockerfile, re.M)
    assert image, "the image's Python names its patch"
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text("utf-8")
    used = set(re.findall(r'python-version: "([\d.]+)"', ci))
    assert used == {f"{image.group(1)}.{image.group(2)}"}


# --- tools/freeze_check.py, the image's pip freeze against the file ---


def test_a_freeze_at_the_pinned_versions_passes() -> None:
    from freeze_check import faults

    pinned = "# comment\nnumpy==2.5.5\nPyJWT==2.15.1\n"
    assert faults(pinned, "numpy==2.5.5\npyjwt==2.15.1\n") == []
    assert faults(pinned, "numpy==2.5.6\n") == [
        "numpy==2.5.6: constraints.txt says 2.5.5"
    ]
    assert faults(pinned, "scipy==1.0\n") == ["scipy==1.0: not in constraints.txt"]


def test_the_packages_that_draw_the_routes_are_pinned() -> None:
    """The packages the engine and the API stand on, by name."""
    from freeze_check import exact

    pinned = exact(CONSTRAINTS.read_text("utf-8"))
    for name in ("numpy", "networkx", "osmnx", "shapely", "pyproj", "fastapi"):
        assert name in pinned
