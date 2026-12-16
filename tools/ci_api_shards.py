"""The API's test files split into shards, for the `api-tests` matrix of
.github/workflows/ci.yml (TASK-438).

The whole suite on one runner took 27 to 39 minutes, and no single file
weighs more than 5 % of it: the time is spread over every test. So the suite
runs in N jobs side by side, each on its own share of the test files, and
every file belongs to exactly one share.

    python tools/ci_api_shards.py --shard 2 --of 4 --collected collected.txt
        prints the files of the second of four shards, one per line, as
        paths relative to services/api (where pytest runs).

    python tools/ci_api_shards.py --of 4 --check collected.txt --collected collected.txt
        reads the output of `pytest --collect-only -q` and fails when pytest
        collects a test from a file that no shard runs.

    python tools/ci_api_shards.py --of 4 --collected collected.txt --fingerprint
        prints the sha256 of the whole split: every shard job prints it, and
        the `api` job fails unless all of them printed the same.

The split is a function of the files, of what pytest collects from them and
of tools/ci_api_times.json, all in the commit: no randomness. With --collected
(as in CI) a file weighs the seconds its tests took on a measured run of CI
(TASK-606 B: with the same number of cases in each of four shards, the
lightest took 12 minutes and the heaviest 20, as a test with a database costs
far more than one without). A file the table does not have, new or renamed,
weighs its collected cases times the table's seconds per case, so it is
always in a shard. Without a table, or none of its files collected, a file
weighs the tests pytest lists for it, every case of a parametrized test
included (TASK-559 C5b). Without --collected, as many `def test_` as it has.
Files go, heaviest first, to the lightest shard so far. Every shard job
collects the same commit with the same packages and reads the same table, so
each computes the same split.

The table is written by tools/ci_api_times.py from the logs of a run:

    gh run view <run id> --log > ci.log
    python tools/ci_api_times.py ci.log --run <run id>

Standard library only: it runs before anything is installed.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections.abc import Iterable, Mapping
from pathlib import Path

API = Path(__file__).resolve().parent.parent / "services" / "api"
TESTS = "tests"

# The names pytest collects by default (`python_files`): services/api's
# pyproject.toml does not change them.
PATTERNS = ("test_*.py", "*_test.py")

# The seconds each test file took on a measured run (ci_api_times.py).
TIMES = Path(__file__).resolve().parent / "ci_api_times.json"

# Above this share of collected files without a time, the check warns that
# the table is old: the split still holds every file, only less balanced.
UNTIMED_WARNING = 0.2

TEST_FUNCTION = re.compile(r"^[ \t]*(?:async[ \t]+)?def test_", re.MULTILINE)


def api_test_files(api: Path = API) -> list[str]:
    """Every test file under services/api/tests, as sorted posix paths
    relative to services/api."""
    found = {
        path.relative_to(api).as_posix()
        for pattern in PATTERNS
        for path in (api / TESTS).rglob(pattern)
        if path.is_file()
    }
    return sorted(found)


def weight(source: str) -> int:
    """How much a file counts: its test functions, never less than one. A
    parametrized test counts once: close enough to share the time out."""
    return max(1, len(TEST_FUNCTION.findall(source)))


def cases(lines: Iterable[str]) -> dict[str, int]:
    """How many tests `pytest --collect-only -q` lists for each file."""
    counted: dict[str, int] = {}
    for line in lines:
        if "::" in line:
            name = line.split("::", 1)[0].strip()
            counted[name] = counted.get(name, 0) + 1
    return counted


def read_times(path: Path = TIMES) -> dict[str, float]:
    """The seconds of each test file in the table; none without the file."""
    if not path.is_file():
        return {}
    table = json.loads(path.read_text(encoding="utf-8"))
    return {str(name): float(seconds) for name, seconds in table["seconds"].items()}


def millis(seconds: float) -> int:
    """Whole milliseconds, never less than one: integers keep the split the
    same on every machine."""
    return max(1, round(seconds * 1000))


def timed(
    files: Iterable[str], counted: Mapping[str, int], seconds: Mapping[str, float]
) -> dict[str, int]:
    """Every file's weight in milliseconds: its time in the table, or, for a
    file the table does not have, its cases times the table's milliseconds
    per case. Without a file of the table among them, its cases."""
    files = list(files)
    each = {name: max(1, counted.get(name, 0)) for name in files}
    known = [name for name in files if name in seconds]
    if not known:
        return each
    per_case = max(
        1,
        sum(millis(seconds[name]) for name in known)
        // sum(each[name] for name in known),
    )
    return {
        name: millis(seconds[name]) if name in seconds else each[name] * per_case
        for name in files
    }


def weights(
    api: Path = API,
    collected: Iterable[str] | None = None,
    seconds: Mapping[str, float] | None = None,
) -> dict[str, int]:
    """Every test file's weight. With the listing: in milliseconds from the
    table when it is given (see `timed`), otherwise the tests collected from
    it (never less than one). Without the listing: its test functions."""
    files = api_test_files(api)
    if collected is not None:
        counted = cases(collected)
        if seconds:
            return timed(files, counted, seconds)
        return {name: max(1, counted.get(name, 0)) for name in files}
    return {name: weight((api / name).read_text(encoding="utf-8")) for name in files}


def untimed(lines: Iterable[str], seconds: Mapping[str, float]) -> list[str]:
    """The files pytest collects tests from that the table has no time for."""
    return sorted(collected_files(lines) - set(seconds))


def split(sizes: Mapping[str, int], count: int) -> list[list[str]]:
    """`count` lists of files that together hold every file once. Heaviest
    first (then by name), each to the lightest shard so far (then the first):
    the same files and sizes always give the same shards."""
    if count < 1:
        raise ValueError(f"at least one shard, not {count}")
    shards: list[list[str]] = [[] for _ in range(count)]
    loads = [0] * count
    for name in sorted(sizes, key=lambda name: (-sizes[name], name)):
        lightest = min(range(count), key=lambda index: (loads[index], index))
        shards[lightest].append(name)
        loads[lightest] += sizes[name]
    return [sorted(shard) for shard in shards]


def fingerprint(shards: list[list[str]]) -> str:
    """The sha256 of the whole split: the same shards, in the same order,
    always give the same hex digest; any file moved gives another."""
    text = "\n\n".join("\n".join(shard) for shard in shards)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def collected_files(lines: Iterable[str]) -> set[str]:
    """The files of the tests listed by `pytest --collect-only -q`: one
    `tests/test_x.py::test_name` per line, then a summary without `::`."""
    return {line.split("::", 1)[0].strip() for line in lines if "::" in line}


def not_covered(lines: Iterable[str], files: Iterable[str]) -> list[str]:
    """The files pytest collects tests from that are in no shard."""
    return sorted(collected_files(lines) - set(files))


def main(argv: list[str] | None = None, api: Path = API, times: Path = TIMES) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--of", type=int, required=True, help="how many shards")
    parser.add_argument("--shard", type=int, help="which one, from 1")
    parser.add_argument("--check", type=Path, help="pytest --collect-only -q output")
    parser.add_argument(
        "--fingerprint",
        action="store_true",
        help="print the sha256 of the whole split",
    )
    parser.add_argument(
        "--collected",
        type=Path,
        help="pytest --collect-only -q output: weigh each file by its tests",
    )
    args = parser.parse_args(argv)
    modes = [args.shard is not None, args.check is not None, args.fingerprint]
    if sum(modes) != 1:
        parser.error("give --shard, --check or --fingerprint, one of the three")

    listing = None
    if args.collected is not None:
        listing = args.collected.read_text(encoding="utf-8").splitlines()
        if not cases(listing):
            # A failed collection would weigh every file the same.
            print(f"::error::no test listed in {args.collected}")
            return 1
    seconds = read_times(times) if listing is not None else {}
    sizes = weights(api, listing, seconds)
    if listing is None:
        unit = "test functions"
    elif seconds and set(seconds) & set(sizes):
        unit = "ms measured or estimated"
    else:
        unit = "collected tests"
    if args.of < 1 or args.of > len(sizes):
        # An empty shard would call pytest without files: the whole suite.
        print(f"{args.of} shards for {len(sizes)} test files", file=sys.stderr)
        return 1
    shards = split(sizes, args.of)

    if args.fingerprint:
        print(fingerprint(shards))
        return 0

    if args.check is not None:
        lines = args.check.read_text(encoding="utf-8").splitlines()
        tests = sum(1 for line in lines if "::" in line)
        missing = not_covered(lines, sizes)
        if missing or not tests:
            for name in missing:
                print(f"::error::{name} has tests that no shard runs")
            if not tests:
                print(f"::error::no test listed in {args.check}")
            return 1
        files = len(collected_files(lines))
        print(
            f"{tests} tests collected from {files} files;"
            f" {len(sizes)} test files in {args.of} shards, each file in one."
        )
        if listing is not None:
            without = untimed(lines, seconds)
            print(f"{files - len(without)} of {files} files timed by {times.name}")
            if len(without) > UNTIMED_WARNING * files:
                # The split still holds every file: only its balance suffers.
                print(
                    f"::warning::{len(without)} of {files} test files have no"
                    f" time in {times.name}: write it again from a recent run"
                    " (python tools/ci_api_times.py, TASK-606)"
                )
        for number, shard in enumerate(shards, start=1):
            load = sum(sizes[name] for name in shard)
            print(f"  shard {number}: {len(shard)} files, {load} {unit}")
        return 0

    if not 1 <= args.shard <= args.of:
        print(f"shard {args.shard} of {args.of}", file=sys.stderr)
        return 1
    print("\n".join(shards[args.shard - 1]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
