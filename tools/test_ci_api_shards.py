"""Deterministic tests of tools/ci_api_shards.py (TASK-438): the split on
made-up files, on a small tree on disk, and on the API's real test files.
No network, no pytest run inside the test."""

from __future__ import annotations

import json
import warnings
from pathlib import Path

import pytest
from ci_api_shards import (
    API,
    TIMES,
    UNTIMED_WARNING,
    api_test_files,
    cases,
    collected_files,
    fingerprint,
    main,
    millis,
    not_covered,
    read_times,
    split,
    timed,
    untimed,
    weight,
    weights,
)


def tree(root: Path, files: dict[str, str]) -> Path:
    for name, text in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    return root


def some_tests(count: int) -> str:
    return "".join(f"def test_{index}():\n    pass\n\n" for index in range(count))


def test_a_file_weighs_its_test_functions() -> None:
    source = (
        "import pytest\n\n"
        "def helper():\n    pass\n\n"
        "def test_one():\n    pass\n\n"
        "async def test_two():\n    pass\n\n"
        "class TestThing:\n"
        "    def test_three(self):\n        pass\n\n"
        "    def not_a_test_(self):\n        pass\n"
    )
    assert weight(source) == 3


def test_a_file_without_test_functions_still_weighs_one() -> None:
    assert weight("") == 1
    assert weight("FIXTURE = 'def test_in_a_string'\n") == 1


def test_only_the_files_pytest_collects_are_listed(tmp_path: Path) -> None:
    api = tree(
        tmp_path,
        {
            "tests/test_b.py": some_tests(1),
            "tests/test_a.py": some_tests(2),
            "tests/deep/thing_test.py": some_tests(1),
            "tests/deep/test_c.py": some_tests(1),
            "tests/conftest.py": "",
            "tests/helpers.py": some_tests(4),
            "tests/fixtures/test_data.json": "{}",
            "shaperoute_api/test_not_here.py": some_tests(1),
        },
    )
    assert api_test_files(api) == [
        "tests/deep/test_c.py",
        "tests/deep/thing_test.py",
        "tests/test_a.py",
        "tests/test_b.py",
    ]
    assert weights(api)["tests/test_a.py"] == 2


def test_every_file_is_in_exactly_one_shard() -> None:
    sizes = {f"tests/test_{index:03}.py": 1 + index % 7 for index in range(50)}
    for count in range(1, 9):
        shards = split(sizes, count)
        assert len(shards) == count
        together = [name for shard in shards for name in shard]
        assert sorted(together) == sorted(sizes)
        assert len(together) == len(set(together))


def test_the_shards_are_balanced_by_weight() -> None:
    sizes = {"a": 9, "b": 5, "c": 4, "d": 3, "e": 2, "f": 1}
    shards = split(sizes, 2)
    # 9 | 5 → 9 | 5+4 → 9+3 | 9 → 12 | 9+2 → 12 | 11+1
    assert shards == [["a", "d"], ["b", "c", "e", "f"]]
    assert [sum(sizes[name] for name in shard) for shard in shards] == [12, 12]


def test_the_split_does_not_depend_on_the_order_given() -> None:
    sizes = {f"tests/test_{index:02}.py": 1 + (index * 5) % 11 for index in range(30)}
    backwards = dict(reversed(list(sizes.items())))
    assert split(sizes, 4) == split(backwards, 4)
    # Same weight: the name decides, so a tie never moves a file by chance.
    assert split({"b": 1, "a": 1, "c": 1}, 3) == [["a"], ["b"], ["c"]]


def test_no_shards_is_refused() -> None:
    with pytest.raises(ValueError):
        split({"a": 1}, 0)


def test_the_collected_files_come_from_the_test_ids() -> None:
    lines = [
        "tests/test_a.py::test_one",
        "tests/test_a.py::test_two[x::y]",
        "tests/deep/test_c.py::TestThing::test_three",
        "",
        "3/4 tests collected (1 deselected) in 0.10s",
    ]
    assert collected_files(lines) == {"tests/test_a.py", "tests/deep/test_c.py"}
    assert not_covered(lines, ["tests/test_a.py", "tests/deep/test_c.py"]) == []
    assert not_covered(lines, ["tests/test_a.py"]) == ["tests/deep/test_c.py"]


def test_main_prints_one_shard(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(
        tmp_path,
        {
            "tests/test_a.py": some_tests(3),
            "tests/test_b.py": some_tests(2),
            "tests/test_c.py": some_tests(1),
        },
    )
    assert main(["--shard", "1", "--of", "2"], api) == 0
    assert capsys.readouterr().out == "tests/test_a.py\n"
    assert main(["--shard", "2", "--of", "2"], api) == 0
    assert capsys.readouterr().out == "tests/test_b.py\ntests/test_c.py\n"


def test_main_refuses_a_shard_that_would_be_empty_or_is_not_there(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(tmp_path, {"tests/test_a.py": some_tests(1)})
    # pytest without files would run the whole suite in that shard.
    assert main(["--shard", "1", "--of", "2"], api) == 1
    assert main(["--shard", "2", "--of", "1"], api) == 1
    assert main(["--shard", "0", "--of", "1"], api) == 1
    assert main(["--shard", "1", "--of", "0"], api) == 1
    assert capsys.readouterr().out == ""


def test_the_check_passes_when_every_collected_file_is_in_a_shard(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(
        tmp_path / "api",
        {"tests/test_a.py": some_tests(2), "tests/test_b.py": some_tests(1)},
    )
    listed = tmp_path / "collected.txt"
    listed.write_text(
        "tests/test_a.py::test_0\ntests/test_a.py::test_1\n"
        "tests/test_b.py::test_0\n\n3 tests collected in 0.01s\n",
        encoding="utf-8",
    )
    assert main(["--of", "2", "--check", str(listed)], api) == 0
    out = capsys.readouterr().out
    assert "3 tests collected from 2 files" in out
    assert "shard 2: 1 files, 1 test functions" in out


def test_the_check_fails_on_a_file_no_shard_runs(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(tmp_path / "api", {"tests/test_a.py": some_tests(1)})
    listed = tmp_path / "collected.txt"
    listed.write_text(
        "tests/test_a.py::test_0\ntests/checks.py::test_hidden\n", encoding="utf-8"
    )
    assert main(["--of", "1", "--check", str(listed)], api) == 1
    assert "tests/checks.py has tests that no shard runs" in capsys.readouterr().out


def test_the_check_fails_on_an_empty_listing(tmp_path: Path) -> None:
    api = tree(tmp_path / "api", {"tests/test_a.py": some_tests(1)})
    listed = tmp_path / "collected.txt"
    listed.write_text("ERROR: usage\n", encoding="utf-8")
    assert main(["--of", "1", "--check", str(listed)], api) == 1


def test_the_real_suite_splits_into_whole_shards() -> None:
    """Every test file of services/api, once, for any count the matrix of
    ci.yml may get, and no shard without files."""
    sizes = weights(API)
    assert len(sizes) > 100
    for count in range(1, 9):
        shards = split(sizes, count)
        together = [name for shard in shards for name in shard]
        assert sorted(together) == api_test_files(API)
        assert all(shards)


def test_the_cases_are_counted_per_file() -> None:
    lines = [
        "tests/test_a.py::test_one[1]",
        "tests/test_a.py::test_one[2]",
        "tests/test_a.py::test_one[x::y]",
        "tests/deep/test_c.py::TestThing::test_three",
        "",
        "4 tests collected in 0.10s",
    ]
    assert cases(lines) == {"tests/test_a.py": 3, "tests/deep/test_c.py": 1}


def test_with_the_listing_a_file_weighs_its_collected_tests(tmp_path: Path) -> None:
    api = tree(
        tmp_path,
        {
            # One parametrized function, five cases.
            "tests/test_a.py": some_tests(1),
            "tests/test_b.py": some_tests(3),
            # Nothing collected (every test deselected): still in a shard.
            "tests/test_c.py": some_tests(2),
        },
    )
    listing = [f"tests/test_a.py::test_0[{case}]" for case in range(5)] + [
        f"tests/test_b.py::test_{index}" for index in range(3)
    ]
    assert weights(api, listing) == {
        "tests/test_a.py": 5,
        "tests/test_b.py": 3,
        "tests/test_c.py": 1,
    }
    assert weights(api) == {
        "tests/test_a.py": 1,
        "tests/test_b.py": 3,
        "tests/test_c.py": 2,
    }


def test_main_splits_by_the_collected_tests(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(
        tmp_path / "api",
        {
            "tests/test_a.py": some_tests(1),
            "tests/test_b.py": some_tests(2),
            "tests/test_c.py": some_tests(3),
        },
    )
    listed = tmp_path / "collected.txt"
    listed.write_text(
        "".join(f"tests/test_a.py::test_0[{case}]\n" for case in range(9))
        + "tests/test_b.py::test_0\ntests/test_b.py::test_1\n"
        + "".join(f"tests/test_c.py::test_{index}\n" for index in range(3)),
        encoding="utf-8",
    )
    assert main(["--shard", "1", "--of", "2"], api) == 0
    assert capsys.readouterr().out == "tests/test_c.py\n"
    assert main(["--shard", "1", "--of", "2", "--collected", str(listed)], api) == 0
    assert capsys.readouterr().out == "tests/test_a.py\n"
    assert (
        main(["--of", "2", "--check", str(listed), "--collected", str(listed)], api)
        == 0
    )
    assert "shard 1: 1 files, 9 collected tests" in capsys.readouterr().out


def test_main_refuses_a_listing_without_tests(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(tmp_path / "api", {"tests/test_a.py": some_tests(1)})
    listed = tmp_path / "collected.txt"
    listed.write_text("ERROR: collection failed\n", encoding="utf-8")
    assert main(["--shard", "1", "--of", "1", "--collected", str(listed)], api) == 1
    assert "no test listed" in capsys.readouterr().out


def test_the_same_collection_gives_the_same_split_holding_every_file_once(
    tmp_path: Path,
) -> None:
    """What every shard job relies on: each one collects for itself, and
    from the same listing they must all get the same four lists."""
    files = {
        f"tests/test_{index:02d}.py": some_tests(1 + index % 4) for index in range(23)
    }
    api = tree(tmp_path, files)
    listing = [
        f"{name}::test_0[{case}]"
        for index, name in enumerate(files)
        for case in range(index % 7)
    ]
    first = split(weights(api, listing), 4)
    assert split(weights(api, list(reversed(listing))), 4) == first
    together = [name for shard in first for name in shard]
    assert sorted(together) == sorted(files)
    assert len(together) == len(set(together))
    assert fingerprint(first) == fingerprint(split(weights(api, listing), 4))


def test_the_fingerprint_changes_when_a_file_moves() -> None:
    shards = [["tests/test_a.py", "tests/test_b.py"], ["tests/test_c.py"]]
    moved = [["tests/test_a.py"], ["tests/test_b.py", "tests/test_c.py"]]
    assert len(fingerprint(shards)) == 64
    assert fingerprint(shards) != fingerprint(moved)
    assert fingerprint(shards) != fingerprint([shards[1], shards[0]])


def test_main_prints_the_fingerprint(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(
        tmp_path / "api",
        {"tests/test_a.py": some_tests(2), "tests/test_b.py": some_tests(1)},
    )
    listed = tmp_path / "collected.txt"
    listed.write_text(
        "tests/test_a.py::test_0\ntests/test_b.py::test_0\n", encoding="utf-8"
    )
    args = ["--of", "2", "--collected", str(listed), "--fingerprint"]
    assert main(args, api) == 0
    printed = capsys.readouterr().out.strip()
    assert printed == fingerprint([["tests/test_a.py"], ["tests/test_b.py"]])
    with pytest.raises(SystemExit):
        main(["--of", "2", "--shard", "1", "--fingerprint"], api)


# TASK-606 part B: the weights from the seconds of a measured run.


def times_file(path: Path, seconds: dict[str, float]) -> Path:
    path.write_text(json.dumps({"run": "1", "seconds": seconds}), encoding="utf-8")
    return path


def test_a_timed_file_weighs_its_milliseconds_and_a_new_one_its_cases() -> None:
    counted = {"tests/test_a.py": 10, "tests/test_b.py": 30, "tests/test_new.py": 4}
    seconds = {"tests/test_a.py": 100.0, "tests/test_b.py": 0.0004}
    files = [f"tests/test_{name}.py" for name in ("a", "b", "new", "z")]
    # 100 001 ms over 40 cases: 2500 ms a case for a file without a time;
    # one collecting nothing still weighs one case.
    assert timed(files, counted, seconds) == {
        "tests/test_a.py": 100_000,
        "tests/test_b.py": 1,
        "tests/test_new.py": 10_000,
        "tests/test_z.py": 2_500,
    }
    assert millis(0.0) == 1
    assert millis(1.25) == 1250


def test_without_a_timed_file_the_cases_weigh() -> None:
    counted = {"tests/test_a.py": 3}
    assert timed(["tests/test_a.py", "tests/test_b.py"], counted, {}) == {
        "tests/test_a.py": 3,
        "tests/test_b.py": 1,
    }
    other = {"tests/test_gone.py": 50.0}
    assert timed(["tests/test_a.py"], counted, other) == {"tests/test_a.py": 3}


def test_the_split_follows_the_seconds_not_the_cases(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    api = tree(
        tmp_path / "api",
        {f"tests/test_{name}.py": some_tests(1) for name in "abc"},
    )
    listed = tmp_path / "collected.txt"
    # Many cheap cases in a, one slow test in b and in c.
    listed.write_text(
        "".join(f"tests/test_a.py::test_0[{case}]\n" for case in range(60))
        + "tests/test_b.py::test_0\ntests/test_c.py::test_0\n",
        encoding="utf-8",
    )
    seconds = times_file(
        tmp_path / "times.json",
        {"tests/test_a.py": 1.0, "tests/test_b.py": 60.0, "tests/test_c.py": 60.0},
    )
    by_cases = ["--of", "2", "--collected", str(listed)]
    assert main(["--shard", "1", *by_cases], api, tmp_path / "none.json") == 0
    assert capsys.readouterr().out == "tests/test_a.py\n"
    assert main(["--shard", "1", *by_cases], api, seconds) == 0
    assert capsys.readouterr().out == "tests/test_a.py\ntests/test_b.py\n"
    assert main(["--of", "2", "--check", str(listed), *by_cases[2:]], api, seconds) == 0
    out = capsys.readouterr().out
    assert "shard 1: 2 files, 61000 ms measured or estimated" in out
    assert "3 of 3 files timed by times.json" in out
    assert "::warning::" not in out


def test_a_file_the_table_does_not_have_is_in_exactly_one_shard(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """A new or renamed file of tests never stays out of every shard, nor
    stops the split."""
    names = [f"tests/test_{index:02d}.py" for index in range(12)]
    api = tree(tmp_path / "api", {name: some_tests(1) for name in names})
    listed = tmp_path / "collected.txt"
    listed.write_text(
        "".join(f"{name}::test_0[{case}]\n" for name in names for case in range(3)),
        encoding="utf-8",
    )
    seconds = times_file(
        tmp_path / "times.json",
        {name: 10.0 + index for index, name in enumerate(names[:9])}
        | {"tests/test_renamed_away.py": 99.0},
    )
    base = ["--of", "4", "--collected", str(listed)]
    run = []
    for shard in range(1, 5):
        assert main(["--shard", str(shard), *base], api, seconds) == 0
        run += capsys.readouterr().out.split()
    assert sorted(run) == names
    assert main(["--check", str(listed), *base], api, seconds) == 0
    out = capsys.readouterr().out
    assert "9 of 12 files timed" in out
    # 3 of 12 without a time: 25 %, over the line, a warning and still green.
    assert "::warning::3 of 12 test files have no time" in out


def test_the_same_table_gives_the_same_split_in_every_shard(tmp_path: Path) -> None:
    files = {f"tests/test_{index:02d}.py": some_tests(1) for index in range(17)}
    api = tree(tmp_path, files)
    listing = [f"{name}::test_0[{case}]" for name in files for case in range(2)]
    seconds = {name: float(index % 5) for index, name in enumerate(files) if index % 3}
    first = split(weights(api, listing, seconds), 6)
    backwards = dict(reversed(seconds.items()))
    again = split(weights(api, list(reversed(listing)), backwards), 6)
    assert again == first
    assert sorted(name for shard in first for name in shard) == sorted(files)


def test_the_table_of_the_repository_is_readable_and_recent_enough() -> None:
    """The table of tools/ci_api_times.json: names of test files and
    seconds. An old table is not an error: it only warns, as the check in
    CI does, when more than a fifth of the suite has no time."""
    seconds = read_times(TIMES)
    for name, value in seconds.items():
        assert name.startswith("tests/") and name.endswith(".py"), name
        assert value >= 0, name
    files = api_test_files(API)
    without = untimed((f"{name}::test" for name in files), seconds)
    if len(without) > UNTIMED_WARNING * len(files):
        warnings.warn(
            f"{len(without)} of {len(files)} API test files have no time in"
            f" {TIMES.name}: write it again (python tools/ci_api_times.py)",
            stacklevel=1,
        )


def test_no_table_reads_as_no_times(tmp_path: Path) -> None:
    assert read_times(tmp_path / "missing.json") == {}
