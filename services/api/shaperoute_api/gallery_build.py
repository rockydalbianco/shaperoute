"""Writes the public gallery of GPS art (TASK-596 part B, ADR-0462,
docs/API.md, «Gallery»):

    python -m shaperoute_api.gallery_build --out DIR [--no-ask] [--dry-run]
    python -m shaperoute_api.gallery_build --ask-only
    python -m shaperoute_api.gallery_build --find REF | --hide REF

One read of the drawings the gallery shows (gallery.GALLERY_SQL), newest
first; each made a card (gallery_page.card_of: the line cut, upright, with
no coordinate). The pages go to DIR/build-<time>/gallery/…, and DIR/current
is moved onto them with a rename, so nobody ever reads half a gallery; only
the build of `current` is kept. When the pages are byte for byte those of the
build before (DIR/fingerprint), nothing is written. Under
gallery_page.MIN_DRAWINGS drawings the build is empty: no page at all.

After the pages, the words, photos and hand drawings not asked about yet
are marked `waiting` and one email each asks whoever runs MuW
(gallery_review.py), at most MAX_ASKED a round and for at most ASK_SECONDS:
a slow email service never keeps a drawing taken out on the pages.
deploy/gallery.sh runs the two apart (--no-ask, then --ask-only), copying
the pages for the site in between: what readers get never waits for an
email, nor for one that fails.

--dry-run reads and counts, and writes, marks and sends nothing. --find
names the drawing behind the reference of a «Report» email, among all the
drawings; --hide takes it out of the gallery for good (kept_out), shape of
the catalogue or not, from the next build: only here, on the server, never
through the API. A drawing deleted with its activity and saved again is a
new one: for whoever insists, hide the account.

A SIGTERM (the `timeout` of gallery.sh) ends the program at once.

The server runs it every 5 minutes from deploy/gallery.sh (a timer of
docs/DEPLOY.md, part E, with the user's yes); until then only by hand.
The database comes only from SHAPEROUTE_DATABASE_URL; the emails from the
reports' variables (report_email.ReportSetup), off without them.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import shutil
import signal
import sys
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from shaperoute_api.activities import turn_kept
from shaperoute_api.db import Database
from shaperoute_api.drawings import WITH_RUN_SQL, _line
from shaperoute_api.gallery import CATALOG_SQL, GALLERY_CANDIDATE_SQL, GALLERY_SQL
from shaperoute_api.gallery_page import (
    MAX_PAGES,
    PER_PAGE,
    Card,
    Drawing,
    card_of,
    pages,
    ref_of,
)
from shaperoute_api.gallery_review import GalleryReviews
from shaperoute_api.report_email import ReportSetup

# The newest drawings read for a build: what the pages can show (a section
# lists at most PER_PAGE * MAX_PAGES), and as many more for the sections of
# the others. The rest stays unread, so a build takes as long with many
# drawings as with these.
MAX_READ = PER_PAGE * MAX_PAGES * 5
# What a card is made of, and nothing else: no title, no place, no time.
BUILD_SQL = (
    "SELECT d.id, u.username, r.shape, r.word, r.activity,"
    " coalesce(r.distance_m, 0) AS distance_m, r.route_rotation_deg,"
    " ST_AsGeoJSON(ST_Force2D(d.track), 15) AS track"
    f" FROM {WITH_RUN_SQL} JOIN users u ON u.id = d.user_id"
    f" WHERE {GALLERY_SQL}"
    " ORDER BY d.published_at DESC NULLS LAST, d.id LIMIT %(limit)s"
)
# The words, photos and hand drawings no one asked about yet.
TO_ASK_WHERE = (
    "d.gallery_review IS NULL AND NOT d.gallery_out"
    f" AND NOT coalesce({CATALOG_SQL}, false) AND {GALLERY_CANDIDATE_SQL}"
)
MAX_ASKED = 20
# The emails of a round stop asking after this long; the next round asks
# the rest. Well inside deploy/gallery.sh's limit, with the pages before.
ASK_SECONDS = 60
TO_ASK_SQL = (
    f"SELECT d.id FROM {WITH_RUN_SQL} WHERE {TO_ASK_WHERE}"
    " ORDER BY d.published_at NULLS LAST, d.id LIMIT %(limit)s"
)
COUNT_SQL = f"SELECT count(*) AS n FROM {WITH_RUN_SQL} WHERE {GALLERY_SQL}"
# All the drawings, for the reference of a «Report»: one the owner took out
# after it, or that left the gallery, is found too.
ALL_IDS_SQL = "SELECT id FROM drawings"
# What a reference is (gallery_page.ref_of): copied from an email, nothing else.
REF = re.compile(r"[0-9a-f]{12}")
# Taken out for good by whoever runs MuW: --hide.
HIDE_SQL = "UPDATE drawings SET gallery_review = 'kept_out' WHERE id = %s"
# Only the build `current` points at is kept (write): a drawing that left
# the gallery, or an account deleted, is in no other copy on the disk.
CURRENT = "current"
# Only folders this program named are ever removed.
BUILD_NAME = re.compile(r"build-\d{8}T\d{12}Z")
# A build stopped half way leaves its hidden folder: removed by the next.
STAGING_NAME = re.compile(r"\.build-\d{8}T\d{12}Z")
FINGERPRINT = "fingerprint"


@dataclass(frozen=True)
class Built:
    drawings: int
    cards: int
    files: int
    written: bool
    asked: int


def cards(conn: Connection[DictRow], now: datetime) -> list[Card]:
    found = []
    for row in conn.execute(BUILD_SQL, {"now": now, "limit": MAX_READ}):
        card = card_of(
            Drawing(
                drawing_id=row["id"],
                username=row["username"],
                shape=row["shape"],
                word=row["word"],
                activity=row["activity"],
                distance_m=row["distance_m"],
                rotation_deg=turn_kept(row["route_rotation_deg"]),
                track=_line(row["track"]),
            )
        )
        if card is not None:
            found.append(card)
    return found


def fingerprint(files: Mapping[str, str]) -> str:
    digest = hashlib.sha256()
    for path in sorted(files):
        digest.update(path.encode() + b"\0" + files[path].encode() + b"\0")
    return digest.hexdigest()


def write(out: Path, files: Mapping[str, str], now: datetime) -> bool:
    """The build in a folder of its own, then `current` moved onto it; False
    when nothing changed since the last build."""
    mark = fingerprint(files)
    kept = out / FINGERPRINT
    current = out / CURRENT
    # A link left hanging (its build gone) is no build: write one again.
    if current.exists() and kept.is_file() and kept.read_text() == mark:
        return False
    out.mkdir(parents=True, exist_ok=True)
    for left in out.iterdir():
        if STAGING_NAME.fullmatch(left.name) and left.is_dir():
            shutil.rmtree(left)
    name = f"build-{now.strftime('%Y%m%dT%H%M%S%fZ')}"
    folder = out / name
    staging = out / f".{name}"
    for path, content in files.items():
        target = staging / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
    staging.mkdir(parents=True, exist_ok=True)
    staging.rename(folder)
    link = out / f".{CURRENT}"
    if link.is_symlink() or link.exists():
        link.unlink()
    # Relative: it reads the same in the container and on the host.
    link.symlink_to(name)
    os.replace(link, current)
    kept.write_text(mark)
    # Every build but the one of `current`, whatever its name says of time.
    for old in out.iterdir():
        if BUILD_NAME.fullmatch(old.name) and old.name != name:
            shutil.rmtree(old)
    return True


def ask(
    conn: Connection[DictRow],
    reviews: GalleryReviews | None,
    dry_run: bool,
    clock: Callable[[], float] = time.monotonic,
) -> list[UUID]:
    """The drawings to ask about. Each is marked `waiting` only once its
    email went (GalleryReviews.ask): one not sent, one left when the round
    ran out of time (ASK_SECONDS), or a build that stops half way, is asked
    again by the next build. A dry run, or no email setup, sends and marks
    nothing. Returns the ids asked about (a dry run: those it would ask
    about)."""
    ids = [row["id"] for row in conn.execute(TO_ASK_SQL, {"limit": MAX_ASKED})]
    if dry_run or reviews is None:
        return ids if dry_run else []
    until = clock() + ASK_SECONDS
    asked = []
    for drawing_id in ids:
        if clock() >= until:
            break
        if reviews.ask(drawing_id):
            asked.append(drawing_id)
    return asked


def build(
    database: Database,
    out: Path | None,
    *,
    reviews: GalleryReviews | None = None,
    dry_run: bool = False,
    emails: bool = True,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    clock: Callable[[], float] = time.monotonic,
) -> Built:
    """The pages first, then the emails (none with `emails` False, as
    --no-ask): a drawing that left the gallery leaves it whatever the emails
    do."""
    moment = now()
    with database.connect() as conn:
        drawings = conn.execute(COUNT_SQL, {"now": moment}).fetchone()
        found = cards(conn, moment)
    files = pages(found)
    written = False
    if not dry_run and out is not None:
        written = write(out, files, moment)
    asked: list[UUID] = []
    if emails:
        with database.connect() as conn:
            asked = ask(conn, reviews, dry_run, clock)
    return Built(
        drawings=0 if drawings is None else drawings["n"],
        cards=len(found),
        files=len(files),
        written=written,
        asked=len(asked),
    )


def asked_round(
    database: Database,
    reviews: GalleryReviews | None,
    clock: Callable[[], float] = time.monotonic,
) -> int:
    """Only the emails (--ask-only), after the pages are online."""
    with database.connect() as conn:
        return len(ask(conn, reviews, False, clock))


def find(database: Database, ref: str) -> UUID | None:
    """The drawing behind a reference, among all the drawings."""
    with database.connect() as conn:
        for row in conn.execute(ALL_IDS_SQL):
            if ref_of(row["id"]) == ref:
                return UUID(str(row["id"]))
    return None


def hide(database: Database, ref: str) -> UUID | None:
    """Takes the drawing behind a reference out of the gallery for good
    (kept_out), from the next build; its owner sees it «kept out». None when
    no drawing has it."""
    found = find(database, ref)
    if found is not None:
        with database.connect() as conn:
            conn.execute(HIDE_SQL, (found,))
    return found


def reference(text: str) -> str:
    """A reference as gallery_page.ref_of makes it, and nothing else."""
    if not REF.fullmatch(text):
        raise argparse.ArgumentTypeError("a reference is 12 hex digits")
    return text


def stopped(signum: int, _frame: object) -> None:
    """The process is PID 1 of its container, which gets no SIGTERM
    otherwise: the `timeout` of gallery.sh would not stop a round."""
    raise SystemExit(128 + signum)


def main(argv: Sequence[str] | None = None) -> int:
    signal.signal(signal.SIGTERM, stopped)
    parser = argparse.ArgumentParser(
        prog="python -m shaperoute_api.gallery_build",
        description="Write the public gallery of GPS art.",
    )
    parser.add_argument("--out", type=Path, help="the folder of the builds")
    parser.add_argument(
        "--dry-run", action="store_true", help="count; write, mark and send nothing"
    )
    parser.add_argument(
        "--no-ask", action="store_true", help="the pages only, no email"
    )
    one = parser.add_mutually_exclusive_group()
    one.add_argument("--ask-only", action="store_true", help="the emails only, no page")
    one.add_argument(
        "--find", metavar="REF", type=reference, help="the drawing of a reference"
    )
    one.add_argument(
        "--hide",
        metavar="REF",
        type=reference,
        help="take the drawing of a reference out for good",
    )
    args = parser.parse_args(argv)
    if args.ask_only and (args.dry_run or args.no_ask or args.out is not None):
        parser.error("--ask-only goes alone")
    database = Database.from_env(os.environ)
    if database is None:
        print("SHAPEROUTE_DATABASE_URL is not set", file=sys.stderr)
        return 2
    if args.find:
        found = find(database, args.find)
        print(found if found is not None else "no drawing has it")
        return 0 if found is not None else 1
    if args.hide:
        hidden = hide(database, args.hide)
        if hidden is None:
            print("no drawing has it")
            return 1
        print(f"{hidden} kept out of the gallery from its next build")
        return 0
    if args.ask_only:
        setup = ReportSetup.from_env(os.environ)
        reviews = None if setup is None else GalleryReviews(database, setup)
        print(f"{asked_round(database, reviews)} to look at")
        return 0
    if args.out is None and not args.dry_run:
        parser.error("--out is needed, or --dry-run")
    setup = None if args.dry_run else ReportSetup.from_env(os.environ)
    reviews = None if setup is None else GalleryReviews(database, setup)
    done = build(
        database,
        args.out,
        reviews=reviews,
        dry_run=args.dry_run,
        emails=not args.no_ask,
    )
    verb = "written" if done.written else "not written (dry run or unchanged)"
    print(
        f"{done.drawings} drawings, {done.cards} cards, {done.files} files {verb};"
        f" {done.asked} to look at"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
