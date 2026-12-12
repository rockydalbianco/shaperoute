"""The seconds each API test file took on a run of CI, for the split of
tools/ci_api_shards.py (TASK-606 part B): written to tools/ci_api_times.json.

The `Test` step of every `api-tests` job runs pytest with `--durations=0
--durations-min=0`, so its log lists the time of every phase of every test:

    12.34s call     tests/test_groups.py::test_a_group_has_its_owner[x]
    0.41s setup    tests/test_groups.py::test_a_group_has_its_owner[x]

A file weighs the sum of its tests' setup, call and teardown. Each shard
migrates its template database once, in the setup of its first test that
asks for it (ADR-0365): that setup goes to the file of that test, a few
seconds once in a shard; the next run's split may give it to another file.

    gh run view <run id> --log > ci.log
    python tools/ci_api_times.py ci.log --run <run id>

reads one or more logs, as `gh run view --log` writes them (job, step and
time before each line: only the lines of the `api-tests` jobs count) or as
pytest prints them, and writes the table. The run should be green and
whole: a file missing from it weighs, until the next table, its cases times
the average (ci_api_shards.py). Rewrite it when the check of the split warns
that too many files have no time.

Standard library only, as ci_api_shards.py.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections.abc import Iterable, Mapping
from pathlib import Path

from ci_api_shards import TIMES

DURATION = re.compile(
    r"(?<![\w.])(?P<seconds>\d+(?:\.\d+)?)s\s+(?:setup|call|teardown)\s+"
    r"(?P<file>tests/[^\s:]+\.py)::"
)

# `gh run view --log`: «job name<TAB>step name<TAB>time line».
JOB_PREFIX = "api-tests"


def from_api_tests(line: str) -> bool:
    """A line of an `api-tests` job, or a line with no job before it."""
    if "\t" not in line:
        return True
    return line.split("\t", 1)[0].startswith(JOB_PREFIX)


def file_seconds(lines: Iterable[str]) -> dict[str, float]:
    """The seconds of each test file: every phase of its tests, summed."""
    seconds: dict[str, float] = {}
    for line in lines:
        if not from_api_tests(line):
            continue
        found = DURATION.search(line)
        if found is None:
            continue
        name = found["file"]
        seconds[name] = seconds.get(name, 0.0) + float(found["seconds"])
    return seconds


def table(seconds: Mapping[str, float], run: str) -> dict[str, object]:
    """What the JSON holds: the run it comes from and the seconds by file,
    sorted and to the hundredth, so a new table is a readable diff."""
    return {
        "run": run,
        "seconds": {name: round(seconds[name], 2) for name in sorted(seconds)},
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("logs", type=Path, nargs="+", help="logs of one run")
    parser.add_argument("--run", required=True, help="the run's id, kept in the table")
    parser.add_argument("--out", type=Path, default=TIMES, help="where to write it")
    args = parser.parse_args(argv)

    seconds: dict[str, float] = {}
    for log in args.logs:
        lines = log.read_text(encoding="utf-8", errors="replace").splitlines()
        for name, value in file_seconds(lines).items():
            seconds[name] = seconds.get(name, 0.0) + value
    if not seconds:
        print(f"no test time in {', '.join(map(str, args.logs))}", file=sys.stderr)
        return 1
    args.out.write_text(
        json.dumps(table(seconds, args.run), indent=1) + "\n", encoding="utf-8"
    )
    total = sum(seconds.values())
    print(f"{len(seconds)} files, {total / 60:.1f} minutes of tests -> {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
