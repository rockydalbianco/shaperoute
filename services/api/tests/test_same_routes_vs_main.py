"""The comparison of the job same-routes (TASK-577 B, ADR-0451), on made-up
proofs: tests/same_routes_vs_main.py."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
import same_routes_vs_main
from same_routes_vs_main import compare

ROUTES = {
    "running-town-heart-3km": "r",
    "cycling-town-heart-10km": "c",
    "paddling-lake-circle-2km": "p",
    "swimming-lake-star": "s",
}


def proof(engine: str, swims: str, paddle: str, **changed: str) -> dict[str, Any]:
    return {
        "fingerprints": {"engine": engine, "swims": swims, "paddle": paddle},
        "platform": "linux-x86_64",
        "routes": {**ROUTES, **changed},
    }


MAIN = proof("e1", "s1", "p1")


def test_nothing_moved_says_nothing() -> None:
    assert compare(MAIN, proof("e1", "s1", "p1"), {}) == ([], [])


def test_a_line_that_holds_is_a_note() -> None:
    faults, notes = compare(MAIN, proof("e2", "s1", "p1"), {"e2": "e1"})
    assert faults == []
    assert notes == [
        "the engine: e2 draws as e1 on linux-x86_64, as SAME_ROUTES_AS says"
    ]


def test_a_line_that_the_routes_contradict_is_a_fault() -> None:
    pr = proof("e2", "s1", "p1", **{"running-town-heart-3km": "x"})
    faults, notes = compare(MAIN, pr, {"e2": "e1"})
    assert notes == []
    assert faults == [
        "the engine: SAME_ROUTES_AS says e2 draws as e1, but on linux-x86_64"
        " these come out otherwise: running-town-heart-3km"
    ]


def test_a_line_to_an_earlier_fingerprint_of_the_chain_counts() -> None:
    """main's e1 is itself a line to e0; the pull request's line goes to e0
    straight: both reach e0, the claim is the same."""
    aliases = {"e1": "e0", "e2": "e0"}
    assert compare(MAIN, proof("e2", "s1", "p1"), aliases)[0] == []
    pr = proof("e2", "s1", "p1", **{"cycling-town-heart-10km": "y"})
    assert len(compare(MAIN, pr, aliases)[0]) == 1


@pytest.mark.parametrize(
    ("kind", "route", "moved", "earlier"),
    [
        ("swims", "swimming-lake-star", "s2", "s1"),
        ("paddle", "paddling-lake-circle-2km", "p2", "p1"),
    ],
)
def test_each_kind_is_held_to_its_own_routes(
    kind: str, route: str, moved: str, earlier: str
) -> None:
    pr = proof("e1", "s2", "p2", **{route: "changed"})
    faults, _ = compare(MAIN, pr, {"s2": "s1", "p2": "p1"})
    assert faults == [
        f"the {kind}: SAME_ROUTES_AS says {moved} draws as {earlier}, but on"
        f" linux-x86_64 these come out otherwise: {route}"
    ]


def test_a_run_drawn_otherwise_does_not_fault_a_line_of_the_swims() -> None:
    pr = proof("e2", "s2", "p1", **{"running-town-heart-3km": "x"})
    faults, notes = compare(MAIN, pr, {"s2": "s1"})
    assert faults == []
    assert notes[0].startswith("the engine: e1 -> e2 without a line")
    assert notes[0].endswith("drawn otherwise: running-town-heart-3km")
    assert notes[1] == (
        "the swims: s2 draws as s1 on linux-x86_64, as SAME_ROUTES_AS says"
    )


def test_a_change_of_behaviour_passes_and_lists_the_routes() -> None:
    pr = proof("e2", "s1", "p1", **{"cycling-town-heart-10km": "y"})
    faults, notes = compare(MAIN, pr, {})
    assert faults == []
    assert notes == [
        "the engine: e1 -> e2 without a line in SAME_ROUTES_AS, a change of"
        " behaviour; drawn otherwise: cycling-town-heart-10km"
    ]


def test_a_move_without_a_line_that_draws_the_same_says_so() -> None:
    faults, notes = compare(MAIN, proof("e2", "s1", "p1"), {})
    assert faults == []
    assert "a line could say so" in notes[0]


def test_proofs_of_two_platforms_are_refused() -> None:
    elsewhere = {**proof("e2", "s1", "p1"), "platform": "darwin-arm64"}
    with pytest.raises(ValueError, match="two platforms"):
        compare(MAIN, elsewhere, {})


def test_main_fails_on_a_fault_and_passes_otherwise(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    before, after = tmp_path / "main.json", tmp_path / "pr.json"
    before.write_text(json.dumps(MAIN), "utf-8")
    after.write_text(
        json.dumps(proof("e2", "s1", "p1", **{"running-town-heart-3km": "x"})),
        "utf-8",
    )
    argv = ["same_routes_vs_main.py", str(before), str(after)]
    monkeypatch.setattr(same_routes_vs_main, "SAME_ROUTES_AS", {"e2": "e1"})
    assert same_routes_vs_main.main(argv) == 1
    assert "::error::the engine: SAME_ROUTES_AS says" in capsys.readouterr().out
    monkeypatch.setattr(same_routes_vs_main, "SAME_ROUTES_AS", {})
    assert same_routes_vs_main.main(argv) == 0
    assert same_routes_vs_main.main(["x"]) == 2
