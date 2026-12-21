"""Deploys change only what their step says (TASK-577): every image of
deploy/compose.yaml pulled from a registry names its version or its digest,
the Caddy that CI validates with is the one compose names, and the folders'
owner is fixed only where it is wrong. Standard library only: the file is
read as text, line by line."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMPOSE = ROOT / "deploy" / "compose.yaml"
CI = ROOT / ".github" / "workflows" / "ci.yml"
# Built on the server from this repository, never pulled.
BUILT_HERE = {"shaperoute-api", "shaperoute-offsite"}


def images() -> list[str]:
    return re.findall(r"^\s+image:\s*(\S+)\s*$", COMPOSE.read_text(), re.MULTILINE)


def pinned(image: str) -> bool:
    """A digest, or a tag with a digit in it and not `latest`."""
    if "@sha256:" in image:
        return re.fullmatch(r"[^@]+@sha256:[0-9a-f]{64}", image) is not None
    name, _, tag = image.rpartition(":")
    return bool(name) and tag != "latest" and any(c.isdigit() for c in tag)


def test_every_pulled_image_is_pinned() -> None:
    found = images()
    assert {"busybox:1.36", "postgis/postgis:16-3.4"} <= set(found)
    loose = [i for i in found if i not in BUILT_HERE and not pinned(i)]
    assert loose == []


def test_what_counts_as_pinned() -> None:
    assert pinned("caddy:2.6")
    assert pinned("ollama/ollama@sha256:" + "a" * 64)
    assert not pinned("ollama/ollama")
    assert not pinned("ollama/ollama:latest")
    assert not pinned("caddy:alpine")
    assert not pinned("ollama/ollama@sha256:abc")


def test_ci_validates_with_the_caddy_of_compose() -> None:
    caddy = next(i for i in images() if i.startswith("caddy:"))
    used = set(re.findall(r"\bcaddy:[\w.-]+", CI.read_text()))
    assert used == {caddy}


def test_the_owner_is_fixed_only_where_it_is_wrong() -> None:
    text = COMPOSE.read_text()
    assert "chown -R" not in text
    assert "find /data \\( ! -user 10001 -o ! -group 10001 \\)" in text
