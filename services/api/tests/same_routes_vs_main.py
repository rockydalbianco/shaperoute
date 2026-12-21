"""The same-routes proof checked on the CI's own machine (TASK-577 B,
ADR-0451).

Every proof in tests/fixtures/same_routes/ is made on the author's Mac, so in
CI test_the_engine_of_now_draws_what_its_proof_says always skips: the last
digits of a route are the platform's. Here the job `same-routes` of ci.yml
draws the fixed routes twice on one machine, with main's code and with the
pull request's (each with its own `python tests/test_same_routes.py`), and
this compares the two proofs, kind by kind (every route but a swim, the
swims, the paddling examples):

- a fingerprint the pull request did not move: nothing to say;
- moved, and SAME_ROUTES_AS says it draws what main's draws (the two reach
  the same fingerprint along its lines): every route of its kind must come
  out the same, or the run fails and names those that do not;
- moved without a line: a change of behaviour, whose routes the server draws
  again; the routes drawn otherwise are listed, and the run passes.

    python tests/same_routes_vs_main.py PROOF_OF_MAIN PROOF_OF_THE_PR

It is not a pytest file: tests/test_same_routes_vs_main.py tests it.
"""

from __future__ import annotations

import json
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from test_same_routes import KINDS, _of_kind

from shaperoute_api.route_store import SAME_ROUTES_AS, same_routes_as


def compare(
    main: Mapping[str, Any], pr: Mapping[str, Any], aliases: Mapping[str, str]
) -> tuple[list[str], list[str]]:
    """The faults (a line of `aliases` the routes contradict) and the notes
    (everything else worth saying) of the proof `pr` against `main`, both
    made on the same platform."""
    if main["platform"] != pr["platform"]:
        raise ValueError(
            f"proofs made on two platforms: {main['platform']}, {pr['platform']}"
        )
    platform = pr["platform"]
    faults: list[str] = []
    notes: list[str] = []
    for kind in KINDS:
        before, after = main["fingerprints"][kind], pr["fingerprints"][kind]
        if before == after:
            continue
        mine, theirs = _of_kind(kind, pr["routes"]), _of_kind(kind, main["routes"])
        apart = sorted(
            name
            for name in mine.keys() | theirs.keys()
            if mine.get(name) != theirs.get(name)
        )
        claimed = same_routes_as(after, dict(aliases)) == same_routes_as(
            before, dict(aliases)
        )
        if claimed and apart:
            faults.append(
                f"the {kind}: SAME_ROUTES_AS says {after} draws as {before}, "
                f"but on {platform} these come out otherwise: {', '.join(apart)}"
            )
        elif claimed:
            notes.append(
                f"the {kind}: {after} draws as {before} on {platform}, "
                "as SAME_ROUTES_AS says"
            )
        elif apart:
            notes.append(
                f"the {kind}: {before} -> {after} without a line in "
                f"SAME_ROUTES_AS, a change of behaviour; drawn otherwise: "
                f"{', '.join(apart)}"
            )
        else:
            notes.append(
                f"the {kind}: {before} -> {after} without a line in "
                f"SAME_ROUTES_AS, yet every route comes out the same on "
                f"{platform}: a line could say so, with the Mac's proofs"
            )
    return faults, notes


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(
            "usage: same_routes_vs_main.py PROOF_OF_MAIN PROOF_OF_THE_PR",
            file=sys.stderr,
        )
        return 2
    main_proof, pr_proof = (
        json.loads(Path(path).read_text("utf-8")) for path in argv[1:]
    )
    faults, notes = compare(main_proof, pr_proof, SAME_ROUTES_AS)
    if not faults and not notes:
        print("No fingerprint moved: the same engine as main's.")
    for note in notes:
        print(note)
    for fault in faults:
        print(f"::error::{fault}")
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
