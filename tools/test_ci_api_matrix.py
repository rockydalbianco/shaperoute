"""The `api-tests` matrix of .github/workflows/ci.yml and the `api` job that
gathers it stay in step (TASK-606 part B): as many shards as fingerprint
keys, each key compared, and `api` red when a shard is missing, cancelled or
failed. Read as text with the standard library, as the other tools; no
network, no CI run."""

from __future__ import annotations

import re
from pathlib import Path

from ci_changes import JOBS, jobs_for

CI = Path(__file__).resolve().parent.parent / ".github" / "workflows" / "ci.yml"
JOB = re.compile(r"^  (?P<name>[A-Za-z0-9_-]+):\s*$", re.MULTILINE)


def job(name: str, text: str | None = None) -> str:
    """The lines of one job of ci.yml, up to the next job."""
    text = CI.read_text(encoding="utf-8") if text is None else text
    starts = [(found["name"], found.start()) for found in JOB.finditer(text)]
    for index, (found, start) in enumerate(starts):
        if found == name:
            end = starts[index + 1][1] if index + 1 < len(starts) else len(text)
            return text[start:end]
    raise AssertionError(f"no job {name} in {CI.name}")


def shards(text: str) -> list[int]:
    found = re.search(r"^\s+shard: \[(?P<list>[\d, ]+)\]\s*$", text, re.MULTILINE)
    assert found is not None, "no `shard: [...]` list"
    return [int(item) for item in found["list"].split(",")]


def numbers(pattern: str, text: str) -> list[int]:
    return sorted(int(found) for found in re.findall(pattern, text, re.MULTILINE))


def test_the_shards_are_one_to_n() -> None:
    listed = shards(job("api-tests"))
    assert listed == list(range(1, len(listed) + 1))
    assert len(listed) >= 2


def test_each_shard_leaves_its_fingerprint_and_api_reads_them_all() -> None:
    count = len(shards(job("api-tests")))
    every = list(range(1, count + 1))
    tests = job("api-tests")
    assert (
        numbers(r"^\s+fp_(\d+): \$\{\{ steps\.split\.outputs\.fp_\1 \}\}", tests)
        == every
    )
    gather = job("api")
    assert (
        numbers(r"^\s+FP_(\d+): \$\{\{ needs\.api-tests\.outputs\.fp_\1 \}\}", gather)
        == every
    )
    loop = re.search(r"for fp in (?P<list>.+?); do", gather)
    assert loop is not None
    assert numbers(r'"\$FP_(\d+)"', loop["list"]) == every
    compared = numbers(r'\[ "\$FP_(\d+)" != "\$FP_1" \]', gather)
    assert compared == every[1:]


def test_api_is_red_unless_every_shard_passed() -> None:
    """`always()`: with a shard failed or cancelled `api` still runs, and
    only `success` of the whole matrix passes: a skipped or cancelled shard
    gives another result."""
    gather = job("api")
    assert re.search(r"^\s+needs: api-tests\s*$", gather, re.MULTILINE)
    assert re.search(r"^\s+if: always\(\)\s*$", gather, re.MULTILINE)
    assert 'test "${{ needs.api-tests.result }}" = success' in gather


def test_the_tests_run_with_every_duration_for_the_table() -> None:
    assert "--durations=0 --durations-min=0" in job("api-tests")


def test_a_change_to_the_workflow_or_the_tools_runs_every_job() -> None:
    for path in (
        ".github/workflows/ci.yml",
        "tools/ci_api_shards.py",
        "tools/ci_api_times.json",
    ):
        assert jobs_for([path]) == set(JOBS), path


def test_the_reader_finds_jobs_in_a_small_workflow() -> None:
    text = (
        "jobs:\n"
        "  api-tests:\n"
        "    strategy:\n"
        "      matrix:\n"
        "        shard: [1, 2, 3]\n"
        "  api:\n"
        "    needs: api-tests\n"
    )
    assert shards(job("api-tests", text)) == [1, 2, 3]
    assert "needs: api-tests" in job("api", text)
    assert "shard" not in job("api", text)
