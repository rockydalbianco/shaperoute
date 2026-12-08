"""Writes the public gallery of GPS art (TASK-596 part B, ADR-0462,
docs/API.md, «Gallery»):

    python -m shaperoute_api.gallery_build --out DIR [--dry-run]
    python -m shaperoute_api.gallery_build --find REF

One read of the drawings the gallery shows (gallery.GALLERY_SQL), newest
first; each made a card (gallery_page.card_of: the line cut, upright, with
no coordinate). The pages go to DIR/build-<time>/gallery/…, and DIR/current
is moved onto them with a rename, so nobody ever reads half a gallery; the
two newest builds are kept. When the pages are byte for byte those of the
build before (DIR/fingerprint), nothing is written. Under
gallery_page.MIN_DRAWINGS drawings the build is empty: no page at all.

Before the pages, the words, photos and hand drawings not asked about yet
are marked `waiting` and one email each asks whoever runs MuW
(gallery_review.py), at most MAX_ASKED a round.

--dry-run reads and counts, and writes, marks and sends nothing. --find
names the drawing behind the reference of a «Report» email.

The server runs it every 5 minutes from deploy/gallery.sh (a timer of
docs/DEPLOY.md, part E, with the user's yes); until then only by hand.
The database comes only from SHAPEROUTE_DATABASE_URL; the emails from the
reports' variables (report_email.ReportSetup), off without them.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import sys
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
from shaperoute_api.gallery import GALLERY_CANDIDATE_SQL, GALLERY_SQL
from shaperoute_api.gallery_page import Card, Drawing, card_of, pages, ref_of
from shaperoute_api.gallery_review import GalleryReviews
from shaperoute_api.report_email import ReportSetup

# What a card is made of, and nothing else: no title, no place, no time.
BUILD_SQL = (
    "SELECT d.id, u.username, r.shape, r.word, r.activity,"
    " coalesce(r.distance_m, 0) AS distance_m, r.route_rotation_deg,"
    " ST_AsGeoJSON(ST_Force2D(d.track), 15) AS track"
    f" FROM {WITH_RUN_SQL} JOIN users u ON u.id = d.user_id"
    f" WHERE {GALLERY_SQL}"
    " ORDER BY d.published_at DESC NULLS LAST, d.id"
)
# The words, photos and hand drawings no one asked about yet.
TO_ASK_WHERE = (
    "d.gallery_review IS NULL AND NOT d.gallery_out AND r.shape IS NULL"
    f" AND {GALLERY_CANDIDATE_SQL}"
)
MAX_ASKED = 20
TO_ASK_SQL = (
    f"SELECT d.id FROM {WITH_RUN_SQL} WHERE {TO_ASK_WHERE}"
    " ORDER BY d.published_at NULLS LAST, d.id LIMIT %s"
)
COUNT_SQL = f"SELECT count(*) AS n FROM {WITH_RUN_SQL} WHERE {GALLERY_SQL}"
KEPT_BUILDS = 2
CURRENT = "current"
FINGERPRINT = "fingerprint"


@dataclass(frozen=True)
class Built:
    drawings: int
    cards: int
    files: int
    written: bool
    asked: int


def cards(conn: Connection[DictRow]) -> list[Card]:
    found = []
    for row in conn.execute(BUILD_SQL):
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
    if current.is_symlink() and kept.is_file() and kept.read_text() == mark:
        return False
    out.mkdir(parents=True, exist_ok=True)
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
    builds = sorted(p for p in out.iterdir() if p.name.startswith("build-"))
    for old in builds[:-KEPT_BUILDS]:
        shutil.rmtree(old)
    return True


def ask(
    conn: Connection[DictRow], reviews: GalleryReviews | None, dry_run: bool
) -> list[UUID]:
    """The drawings to ask about. Each is marked `waiting` and its email
    sent; when the email does not go, the mark is taken back and the next
    build asks again. A dry run, or no email setup, marks nothing."""
    ids = [row["id"] for row in conn.execute(TO_ASK_SQL, (MAX_ASKED,))]
    if dry_run or reviews is None or not ids:
        return ids
    conn.execute(
        "UPDATE drawings SET gallery_review = 'waiting'"
        " WHERE id = ANY(%s) AND gallery_review IS NULL",
        (ids,),
    )
    conn.commit()
    unsent = [drawing_id for drawing_id in ids if not reviews.ask(drawing_id)]
    if unsent:
        conn.execute(
            "UPDATE drawings SET gallery_review = NULL"
            " WHERE id = ANY(%s) AND gallery_review = 'waiting'",
            (unsent,),
        )
        conn.commit()
    return ids


def build(
    database: Database,
    out: Path | None,
    *,
    reviews: GalleryReviews | None = None,
    dry_run: bool = False,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> Built:
    with database.connect() as conn:
        asked = ask(conn, reviews, dry_run)
        drawings = conn.execute(COUNT_SQL).fetchone()
        found = cards(conn)
    files = pages(found)
    written = False
    if not dry_run and out is not None:
        written = write(out, files, now())
    return Built(
        drawings=0 if drawings is None else drawings["n"],
        cards=len(found),
        files=len(files),
        written=written,
        asked=len(asked),
    )


def find(database: Database, ref: str) -> UUID | None:
    """The drawing behind a reference, among those the gallery shows."""
    with database.connect() as conn:
        for row in conn.execute(f"SELECT d.id FROM {WITH_RUN_SQL} WHERE {GALLERY_SQL}"):
            if ref_of(row["id"]) == ref:
                return UUID(str(row["id"]))
    return None


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m shaperoute_api.gallery_build",
        description="Write the public gallery of GPS art.",
    )
    parser.add_argument("--out", type=Path, help="the folder of the builds")
    parser.add_argument(
        "--dry-run", action="store_true", help="count; write, mark and send nothing"
    )
    parser.add_argument("--find", metavar="REF", help="the drawing of a reference")
    args = parser.parse_args(argv)
    database = Database.from_env(os.environ)
    if database is None:
        print("SHAPEROUTE_DATABASE_URL is not set", file=sys.stderr)
        return 2
    if args.find:
        found = find(database, args.find)
        print(found if found is not None else "no drawing of the gallery has it")
        return 0 if found is not None else 1
    if args.out is None and not args.dry_run:
        parser.error("--out is needed, or --dry-run")
    setup = None if args.dry_run else ReportSetup.from_env(os.environ)
    reviews = None if setup is None else GalleryReviews(database, setup)
    done = build(database, args.out, reviews=reviews, dry_run=args.dry_run)
    verb = "written" if done.written else "not written (dry run or unchanged)"
    print(
        f"{done.drawings} drawings, {done.cards} cards, {done.files} files {verb};"
        f" {done.asked} to look at"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
