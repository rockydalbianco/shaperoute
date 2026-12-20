"""Deterministic tests for the weekly restore check of deploy/backup.sh
(TASK-577): `day` copies, and on BACKUP_CHECK_DAY restores the copy just
written into a scratch database. No database: stand-ins for the PostgreSQL
client write down what they are asked."""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "deploy" / "backup.sh"

pytestmark = pytest.mark.skipif(shutil.which("bash") is None, reason="needs bash")

# Each stand-in notes its name and arguments; pg_dump writes its --file;
# FAIL names the one that fails; psql answers its queries.
STAND_IN = """#!/bin/sh
echo "$(basename "$0") $*" >> "$CALLS"
[ "$(basename "$0")" = "$FAIL" ] && exit 1
case "$(basename "$0")" in
pg_dump)
    for arg in "$@"; do
        case "$arg" in --file=*) echo dump > "${arg#--file=}" ;; esac
    done
    ;;
psql)
    case "$*" in *users*) echo 3 ;; *) echo 0001,0002 ;; esac
    ;;
esac
"""


def _day(
    tmp_path: Path, weekday: str, check_day: str | None = None, fail: str = ""
) -> tuple[subprocess.CompletedProcess[str], list[str]]:
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir(exist_ok=True)
    for name in ("pg_dump", "dropdb", "createdb", "pg_restore", "psql"):
        (bin_dir / name).write_text(STAND_IN)
        (bin_dir / name).chmod(0o755)
    calls = tmp_path / "calls"
    calls.write_text("")
    backups = tmp_path / "backups"
    backups.mkdir(exist_ok=True)
    env = {
        **os.environ,
        "PATH": f"{bin_dir}{os.pathsep}{os.environ['PATH']}",
        "BACKUP_DIR": str(backups),
        "BACKUP_WEEKDAY": weekday,
        "CALLS": str(calls),
        "FAIL": fail,
    }
    if check_day is not None:
        env["BACKUP_CHECK_DAY"] = check_day
    result = subprocess.run(
        ["bash", str(SCRIPT), "day"], env=env, capture_output=True, text=True
    )
    tools = [line.split()[0] for line in calls.read_text().splitlines()]
    return result, tools


def test_a_weekday_only_copies(tmp_path: Path) -> None:
    result, tools = _day(tmp_path, weekday="3")
    assert result.returncode == 0, result.stderr
    assert tools == ["pg_dump"]
    assert len(list((tmp_path / "backups").glob("shaperoute-*.dump"))) == 1


def test_sunday_copies_then_restores_the_copy(tmp_path: Path) -> None:
    result, tools = _day(tmp_path, weekday="7")
    assert result.returncode == 0, result.stderr
    # The scratch database goes at the end, after the counts.
    assert tools == [
        "pg_dump",
        "dropdb",
        "createdb",
        "pg_restore",
        "psql",
        "psql",
        "dropdb",
    ]
    calls = (tmp_path / "calls").read_text().splitlines()
    copy = next((tmp_path / "backups").glob("shaperoute-*.dump"))
    restore = f"pg_restore --no-owner --exit-on-error --dbname=restore_check {copy}"
    assert restore in calls
    assert calls[-1] == "dropdb restore_check"
    assert "restores; 3 accounts, migrations 0001,0002" in result.stdout


def test_the_day_of_the_check_can_be_chosen(tmp_path: Path) -> None:
    result, tools = _day(tmp_path, weekday="2", check_day="2")
    assert result.returncode == 0, result.stderr
    assert "pg_restore" in tools


def test_a_failed_copy_is_not_checked(tmp_path: Path) -> None:
    result, tools = _day(tmp_path, weekday="7", fail="pg_dump")
    assert result.returncode != 0
    assert tools == ["pg_dump"]


def test_a_copy_that_does_not_restore_fails_the_day(tmp_path: Path) -> None:
    result, tools = _day(tmp_path, weekday="7", fail="pg_restore")
    assert result.returncode != 0
    assert "psql" not in tools
    assert "restores" not in result.stdout
