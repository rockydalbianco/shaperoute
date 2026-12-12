"""Deterministic tests of tools/ci_api_times.py (TASK-606 part B): the times
of a run's logs summed by file, from `gh run view --log` and from pytest's
own output. No network, no pytest run inside the test."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from ci_api_times import file_seconds, from_api_tests, main, table

GH = "api-tests (2)\tTest\t2026-12-12T10:00:00.1234567Z "


def test_every_phase_of_a_test_counts_for_its_file() -> None:
    lines = [
        "============ slowest durations ============",
        "12.50s call     tests/test_groups.py::test_owner[a::b]",
        "0.40s setup    tests/test_groups.py::test_owner[a::b]",
        "0.10s teardown tests/test_groups.py::test_owner[a::b]",
        "0.00s call     tests/test_pure.py::TestThing::test_one",
        "3.00s setup    tests/deep/test_c.py::test_two",
        "(0 durations < 0s hidden.)",
        "=== 3 passed in 16.00s ===",
    ]
    assert file_seconds(lines) == pytest.approx(
        {
            "tests/test_groups.py": 13.0,
            "tests/test_pure.py": 0.0,
            "tests/deep/test_c.py": 3.0,
        }
    )


def test_only_the_lines_of_the_api_shards_count_in_a_run_log() -> None:
    lines = [
        GH + "2.00s call     tests/test_a.py::test_x",
        "api-tests (5)\tTest\t2026-12-12T10:00Z 1.00s call  tests/test_a.py::test_y",
        "route-engine\tTest\t2026-12-12T10:00Z 9.00s call  tests/test_a.py::test_z",
        "mobile\tJest\t2026-12-12T10:00:00Z PASS src/x.test.ts (5.1 s)",
    ]
    assert from_api_tests(lines[0])
    assert not from_api_tests(lines[2])
    assert file_seconds(lines) == pytest.approx({"tests/test_a.py": 3.0})


def test_the_summary_and_the_slowest_lines_without_a_test_are_left_out() -> None:
    lines = [
        GH + "= 812 passed, 3 deselected in 690.12s (0:11:30) =",
        GH + "12.3s elapsed",
        GH + "Finished in 4.00s call",
    ]
    assert file_seconds(lines) == {}


def test_the_table_is_sorted_and_to_the_hundredth() -> None:
    assert table({"tests/test_b.py": 2.004, "tests/test_a.py": 1.0}, "42") == {
        "run": "42",
        "seconds": {"tests/test_a.py": 1.0, "tests/test_b.py": 2.0},
    }


def test_main_writes_the_table_from_several_logs(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    first = tmp_path / "one.log"
    first.write_text(GH + "60.00s call     tests/test_a.py::test_x\n", encoding="utf-8")
    second = tmp_path / "two.log"
    second.write_text(
        GH
        + "30.00s call     tests/test_a.py::test_y\n"
        + GH
        + "30.00s call     tests/test_b.py::test_z\n",
        encoding="utf-8",
    )
    out = tmp_path / "times.json"
    assert main([str(first), str(second), "--run", "7", "--out", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8")) == {
        "run": "7",
        "seconds": {"tests/test_a.py": 90.0, "tests/test_b.py": 30.0},
    }
    assert "2 files, 2.0 minutes of tests" in capsys.readouterr().out


def test_main_refuses_a_log_without_times(tmp_path: Path) -> None:
    log = tmp_path / "ci.log"
    log.write_text("mobile\tJest\tnothing here\n", encoding="utf-8")
    out = tmp_path / "times.json"
    assert main([str(log), "--run", "7", "--out", str(out)]) == 1
    assert not out.exists()
