"""Which jobs of .github/workflows/ci.yml a pull request needs (TASK-393,
ADR-0331; per job since TASK-559 C2, ADR-0437).

Each job of ci.yml runs this first and its other steps only when its own
output is `true` in $GITHUB_OUTPUT (`engine`, `api`, `ai`, `mobile`,
`docker`; `code` is true when any is). The job always runs, under the same
name, and ends green when its steps are skipped: the required checks still
report. A pull request that changes only documents skips every job's tests;
one that changes only the app's own files (under apps/mobile/, none of them
read by Python or Docker: CROSS_READS) runs only `mobile`; anything else runs
everything. A push to main always runs everything.

On a pull request the checkout is GitHub's merge commit (fetch-depth 2): its
first parent is the base, so the diff between the two is exactly what the
pull request would change in main. Whenever the answer is not certain (no
merge commit, git fails, an empty diff) the answer is `code=true`.

Standard library only: it runs on the runner's own Python, before any setup.
"""

from __future__ import annotations

import os
import subprocess
import sys
from collections.abc import Iterable

# Markdown under these folders is read by a job: prettier checks apps/ and
# packages/, engine.zip takes every file of the route_engine package, and the
# others hold code. Anywhere else a .md file is only read by people.
CODE_ROOTS = ("apps/", "packages/", "services/", "tools/", "site/", "deploy/")

JOBS = ("engine", "api", "ai", "mobile", "docker")

# What only the mobile job reads: the app's own files.
APP = "apps/mobile/"

# The app's files that the other jobs read too: the Python of services/ and
# tools/ (generators whose tests compare the file they write, the API's water
# catalogues) and the Docker image (.dockerignore, Dockerfile). A change to
# one of these runs everything. tools/test_ci_cross_reads.py finds every app
# path that Python or Docker names and fails when one is not covered here, or
# when an entry no longer exists: keep it in step. A folder ends with "/".
CROSS_READS = (
    "apps/mobile/assets/engine/",
    "apps/mobile/assets/music/",
    "apps/mobile/assets/pictures/",
    "apps/mobile/assets/sounds/",
    "apps/mobile/assets/splash-logo-dark.png",
    "apps/mobile/assets/stretch/",
    "apps/mobile/assets/ui/scrim.png",
    "apps/mobile/src/air/egm96Grid.ts",
    "apps/mobile/src/explore/bikeIdeas.json",
    "apps/mobile/src/explore/presets.ts",
    "apps/mobile/src/explore/themedIdeas.json",
    "apps/mobile/src/feed/sampleFeed.json",
    "apps/mobile/src/mapdraw/catalogueShapes.json",
    "apps/mobile/src/nutrition/foodTable.ts",
    "apps/mobile/src/paddle/",
    "apps/mobile/src/route/samplePictures.json",
)


def is_document(path: str) -> bool:
    """docs/ is never read by ci.yml; a .md file elsewhere outside CODE_ROOTS
    (README.md, CLAUDE.md, samples/LOG.md, ...) neither."""
    if path.startswith("docs/"):
        return True
    return path.endswith(".md") and not path.startswith(CODE_ROOTS)


def touches_code(paths: Iterable[str]) -> bool:
    """True unless there are paths and every one is a document."""
    return bool(jobs_for(paths))


def is_cross_read(path: str) -> bool:
    return any(
        path.startswith(entry) if entry.endswith("/") else path == entry
        for entry in CROSS_READS
    )


def jobs_of(path: str) -> set[str]:
    """The jobs one changed path needs."""
    if is_document(path):
        return set()
    if path.startswith(APP) and not is_cross_read(path):
        return {"mobile"}
    return set(JOBS)


def jobs_for(paths: Iterable[str]) -> set[str]:
    """The jobs a set of changed paths needs: every job when there are none
    (nothing certain to go by)."""
    paths = [path for path in paths if path]
    if not paths:
        return set(JOBS)
    return set().union(*(jobs_of(path) for path in paths))


def git(*args: str) -> str:
    return subprocess.run(
        ["git", *args], check=True, capture_output=True, text=True
    ).stdout


def changed_paths(base: str, head: str) -> list[str]:
    """Every path that differs. No renames, so a file moved into docs/ also
    lists where it came from; -z, so no path comes back quoted."""
    out = git("diff", "--name-only", "--no-renames", "-z", base, head)
    return [path for path in out.split("\0") if path]


def pull_request_paths() -> list[str] | None:
    """The paths the merge commit at HEAD changes in its base, or None when
    HEAD is not a merge commit or git cannot tell."""
    try:
        git("rev-parse", "--verify", "--quiet", "HEAD^2")
        return changed_paths("HEAD^1", "HEAD")
    except (subprocess.CalledProcessError, OSError):
        return None


def outputs(jobs: set[str]) -> list[str]:
    """The lines for $GITHUB_OUTPUT: `code`, then one per job."""
    flag = {True: "true", False: "false"}
    return [f"code={flag[bool(jobs)]}"] + [f"{job}={flag[job in jobs]}" for job in JOBS]


def main() -> int:
    event = os.environ.get("GITHUB_EVENT_NAME", "")
    if event != "pull_request":
        jobs, why = set(JOBS), f"event {event or '(none)'}: everything runs"
    else:
        paths = pull_request_paths()
        if paths is None:
            jobs, why = set(JOBS), "no merge commit to compare: everything runs"
        else:
            jobs = jobs_for(paths)
            listed = "\n".join(
                f"  {path}  -> {', '.join(sorted(jobs_of(path))) or 'no job'}"
                for path in paths
            )
            why = f"{len(paths)} paths changed:\n{listed}"
            if not jobs:
                print("::notice::Only documents changed: the tests are skipped.")
            elif jobs == {"mobile"}:
                print("::notice::Only the app changed: only the mobile job runs.")
    print(why)
    lines = outputs(jobs)
    print("\n".join(lines))
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with open(output, "a", encoding="utf-8") as file:
            file.write("".join(line + "\n" for line in lines))
    return 0


if __name__ == "__main__":
    sys.exit(main())
