"""The build of the public gallery (TASK-596 part B, ADR-0462).

Without a database: a build in a folder of its own, `current` moved onto it,
two kept, nothing written when nothing changed. In a real PostgreSQL: a dry
run writes, marks and sends nothing; under twelve drawings there is no page;
the pages hold no title, town, coordinate or id; a drawing leaves at the next
build when taken out, hidden, no longer for everyone, deleted or its owner's
switch turned off; a word is asked about once, by an email of a fake sender,
and asked again when the email did not go; a «Report» reference finds its
drawing."""

from __future__ import annotations

import os
import re
import shutil
import signal
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    database,  # noqa: F401  (the fixtures of the drawings' tests)
    drawn,
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_gallery import client, keep, turn  # noqa: F401
from test_report_email import FakeResend, setup_with

from shaperoute_api import gallery_build
from shaperoute_api.db import Database
from shaperoute_api.gallery_build import (
    ASK_SECONDS,
    BUILD_NAME,
    CURRENT,
    Built,
    asked_round,
    build,
    find,
    hide,
    main,
    stopped,
    write,
)
from shaperoute_api.gallery_page import MIN_DRAWINGS, ROOT, ref_of
from shaperoute_api.gallery_review import GalleryReviews

T0 = datetime(2026, 12, 8, 12, 0, tzinfo=UTC)
Headers = dict[str, str]

_runs = iter(range(1, 10_000))


def posted(client: TestClient, who: Headers, **changes: object) -> str:  # noqa: F811
    """A new run of `who` published for everyone: its drawing's id. Each a
    day before the one before (a run after the test's clock is refused),
    under its own key."""
    n = next(_runs)
    key = f"build{n:08d}"
    saved(client, who, key=key, days_later=-n, **changes)
    return str(drawn(client, who, key=key)["id"])


def builds(out: Path) -> list[str]:
    return sorted(p.name for p in out.iterdir() if p.name.startswith("build-"))


def page_files(out: Path) -> list[str]:
    """The pages a reader can get, through `current`."""
    root = out / CURRENT
    if not root.exists():
        return []
    return sorted(str(p.relative_to(root)) for p in root.rglob("*") if p.is_file())


# --- Writing, without a database ---


def test_each_build_has_its_folder_and_current_moves_onto_it(tmp_path: Path) -> None:
    out = tmp_path / "gallery"
    assert write(out, {"gallery/index.html": "one"}, T0)
    first = os.readlink(out / CURRENT)
    # Relative, so the host reads it as the container wrote it.
    assert not Path(first).is_absolute()
    assert (out / CURRENT / "gallery/index.html").read_text() == "one"
    # The same pages again: nothing written, nothing moved.
    assert not write(out, {"gallery/index.html": "one"}, T0 + timedelta(minutes=5))
    assert os.readlink(out / CURRENT) == first and len(builds(out)) == 1
    for n, text in enumerate(("two", "three", "four"), start=1):
        assert write(out, {"gallery/index.html": text}, T0 + timedelta(minutes=10 * n))
    assert (out / CURRENT / "gallery/index.html").read_text() == "four"
    assert len(builds(out)) == 1
    assert os.readlink(out / CURRENT) == builds(out)[-1]
    # Nothing half-made is left behind.
    assert [p.name for p in out.iterdir() if p.name.startswith(".")] == []


def test_an_empty_build_takes_the_pages_away(tmp_path: Path) -> None:
    out = tmp_path / "gallery"
    write(out, {"gallery/index.html": "one"}, T0)
    assert write(out, {}, T0 + timedelta(minutes=5))
    assert page_files(out) == []


# --- In a real PostgreSQL ---


def gallery_of(
    client: TestClient, n: int, **changes: object  # noqa: F811
) -> tuple[Headers, list[str]]:
    """A member with the switch on and `n` drawings for everyone."""
    me = signed_up(client)
    turn(client, me, True)
    return me, [posted(client, me, **changes) for _ in range(n)]


def test_a_dry_run_writes_marks_and_sends_nothing(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me, _ = gallery_of(client, MIN_DRAWINGS)
    word = posted(client, me, shape=None, word="HI")
    resend = FakeResend()
    reviews = GalleryReviews(database, setup_with(resend))
    out = tmp_path / "gallery"
    done = build(database, out, reviews=reviews, dry_run=True)
    assert done == Built(
        drawings=MIN_DRAWINGS, cards=MIN_DRAWINGS, files=3, written=False, asked=1
    )
    assert not out.exists()
    assert resend.calls == []
    with database.connect() as conn:
        row = conn.execute(
            "SELECT gallery_review FROM drawings WHERE id = %s", (word,)
        ).fetchone()
    assert row is not None and row["gallery_review"] is None


def test_under_twelve_drawings_nothing_is_written(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    gallery_of(client, MIN_DRAWINGS - 1)
    out = tmp_path / "gallery"
    done = build(database, out, now=lambda: T0)
    assert (done.cards, done.files) == (MIN_DRAWINGS - 1, 0)
    assert page_files(out) == []


def test_the_pages_hold_nothing_of_where_or_which(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    _, ids = gallery_of(client, MIN_DRAWINGS)
    out = tmp_path / "gallery"
    done = build(database, out, now=lambda: T0)
    assert done.written and done.cards == MIN_DRAWINGS
    assert page_files(out) == [
        f"{ROOT}/index.html",
        f"{ROOT}/sitemap.xml",
        f"{ROOT}/star/index.html",
    ]
    everything = "".join((out / CURRENT / name).read_text() for name in page_files(out))
    assert everything.count('class="card"') == 2 * MIN_DRAWINGS
    assert re.search(r"by runner_42", everything, re.IGNORECASE)
    # The example run is in Trento, titled «Sunday star».
    assert "Sunday star" not in everything and "Trento" not in everything
    assert re.findall(r"\d+\.\d{2,}", everything) == []
    for drawing_id in ids:
        assert drawing_id not in everything
        assert drawing_id.replace("-", "") not in everything
    assert ref_of(UUID(ids[0])) in everything


def test_a_drawing_leaves_at_the_next_build(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me, ids = gallery_of(client, MIN_DRAWINGS + 4)
    out = tmp_path / "gallery"
    clock = iter(T0 + timedelta(minutes=5 * n) for n in range(100))

    def cards_now() -> int:
        done = build(database, out, now=lambda: next(clock))
        return done.cards

    assert cards_now() == MIN_DRAWINGS + 4
    # Taken out by its owner.
    assert keep(client, me, ids[0], False).status_code == 200
    assert cards_now() == MIN_DRAWINGS + 3
    with database.connect() as conn:
        # Hidden by moderation.
        conn.execute("UPDATE drawings SET hidden_at = now() WHERE id = %s", (ids[1],))
        # No longer for everyone.
        conn.execute(
            "UPDATE drawings SET visibility = 'followers' WHERE id = %s", (ids[2],)
        )
        # Deleted.
        conn.execute("DELETE FROM drawings WHERE id = %s", (ids[3],))
    assert cards_now() == MIN_DRAWINGS
    index = (out / CURRENT / ROOT / "index.html").read_text()
    assert index.count('class="card"') == MIN_DRAWINGS
    # The owner's switch off: under twelve, no page at all.
    turn(client, me, False, adult=False)
    assert cards_now() == 0
    assert page_files(out) == []


def test_a_word_is_asked_about_once(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    word = posted(client, me, shape=None, word="HI")
    resend = FakeResend()
    reviews = GalleryReviews(database, setup_with(resend), now=lambda: T0)
    out = tmp_path / "gallery"
    assert build(database, out, reviews=reviews).asked == 1
    (email,) = resend.emails()
    assert "HI" in email["text"] and "/gallery-review?t=" in email["text"]
    assert "runner_42" not in (email["text"] + email["html"]).lower()
    assert "Sunday star" not in email["text"] + email["html"]
    with database.connect() as conn:
        row = conn.execute(
            "SELECT gallery_review FROM drawings WHERE id = %s", (word,)
        ).fetchone()
    assert row is not None and row["gallery_review"] == "waiting"
    # The next build asks nothing more.
    assert build(database, out, reviews=reviews).asked == 0
    assert len(resend.calls) == 1


def test_a_word_whose_email_did_not_go_is_asked_again(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    word = posted(client, me, shape=None, word="HI")
    broken = FakeResend(status=500)
    reviews = GalleryReviews(database, setup_with(broken), now=lambda: T0)
    assert build(database, tmp_path, reviews=reviews).asked == 0
    assert len(broken.calls) == 1
    with database.connect() as conn:
        row = conn.execute(
            "SELECT gallery_review FROM drawings WHERE id = %s", (word,)
        ).fetchone()
    assert row is not None and row["gallery_review"] is None
    working = FakeResend()
    reviews = GalleryReviews(database, setup_with(working), now=lambda: T0)
    assert build(database, tmp_path, reviews=reviews).asked == 1
    assert len(working.calls) == 1
    # Without the email setup nothing is marked: no one would be asked.
    other = posted(client, me, shape=None, word="YO")
    build(database, tmp_path, reviews=None)
    with database.connect() as conn:
        row = conn.execute(
            "SELECT gallery_review FROM drawings WHERE id = %s", (other,)
        ).fetchone()
    assert row is not None and row["gallery_review"] is None


class FirstOnly(FakeResend):
    """Takes the first email, then fails: a build that stops half way."""

    def __call__(self, call):  # type: ignore[no-untyped-def]
        self.status = 200 if not self.calls else 500
        return super().__call__(call)


def test_waiting_is_written_only_after_the_email_went(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    first = posted(client, me, shape=None, word="ONE")
    second = posted(client, me, shape=None, word="TWO")
    resend = FirstOnly()
    reviews = GalleryReviews(database, setup_with(resend), now=lambda: T0)
    assert build(database, tmp_path, reviews=reviews).asked == 1
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT id, gallery_review FROM drawings WHERE id = ANY(%s)",
            ([first, second],),
        ).fetchall()
    marks = {str(row["id"]): row["gallery_review"] for row in rows}
    # The older is asked first; the one whose email failed is asked again.
    assert marks == {second: "waiting", first: None} or marks == {
        first: "waiting",
        second: None,
    }
    again = FakeResend()
    reviews = GalleryReviews(database, setup_with(again), now=lambda: T0)
    assert build(database, tmp_path, reviews=reviews).asked == 1
    assert len(again.calls) == 1


def test_a_word_in_the_email_has_no_line_of_its_own(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    posted(client, me, shape=None, word="HI")
    # Whatever the app checks, a request made by hand can send this.
    with database.connect() as conn:
        conn.execute("UPDATE runs SET word = %s", ("HI\nShow: https://evil.example/x",))
    resend = FakeResend()
    reviews = GalleryReviews(database, setup_with(resend), now=lambda: T0)
    assert build(database, tmp_path, reviews=reviews).asked == 1
    (email,) = resend.emails()
    assert "evil.example" not in email["text"] + email["html"]
    assert "«HI SHOW HTTPS EVIL EXAMPLE X»" in email["text"]
    assert len(re.findall(r"https://", email["text"])) == 2


def test_only_the_builders_folders_are_removed(tmp_path: Path) -> None:
    out = tmp_path / "gallery"
    (out / "build-mine").mkdir(parents=True)
    (out / "build-mine" / "keep.txt").write_text("not the builder's")
    (out / "build-20260101T000000000000Z.bak").mkdir()
    for n in range(4):
        write(out, {"gallery/index.html": str(n)}, T0 + timedelta(minutes=n))
    assert (out / "build-mine" / "keep.txt").exists()
    assert (out / "build-20260101T000000000000Z.bak").exists()
    assert len([p for p in builds(out) if BUILD_NAME.fullmatch(p)]) == 1


def test_a_reference_finds_its_drawing(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    _, (drawing_id,) = gallery_of(client, 1)
    found = find(database, ref_of(UUID(drawing_id)))
    assert str(found) == drawing_id
    assert find(database, "000000000000") is None


def test_the_command_needs_the_database(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SHAPEROUTE_DATABASE_URL", raising=False)
    assert main(["--dry-run"]) == 2


class PagesFirst(FakeResend):
    """An email service that looks, at each email, whether the pages of
    this build are already there."""

    def __init__(self, out: Path) -> None:
        super().__init__()
        self.out = out
        self.pages_there: list[bool] = []

    def __call__(self, call):  # type: ignore[no-untyped-def]
        self.pages_there.append((self.out / CURRENT / ROOT / "index.html").is_file())
        return super().__call__(call)


def test_the_pages_are_written_before_the_emails(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me, _ = gallery_of(client, MIN_DRAWINGS)
    posted(client, me, shape=None, word="HI")
    out = tmp_path / "gallery"
    resend = PagesFirst(out)
    reviews = GalleryReviews(database, setup_with(resend), now=lambda: T0)
    assert build(database, out, reviews=reviews).asked == 1
    assert resend.pages_there == [True]


def test_the_emails_of_a_round_stop_after_their_time(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    for word in ("ONE", "TWO", "THREE"):
        posted(client, me, shape=None, word=word)
    resend = FakeResend()
    reviews = GalleryReviews(database, setup_with(resend), now=lambda: T0)
    # A slow email service: each email takes the whole time of the round.
    moments = iter([0.0, 0.0, ASK_SECONDS, ASK_SECONDS])
    done = build(database, tmp_path, reviews=reviews, clock=lambda: next(moments))
    assert done.asked == 1 and len(resend.calls) == 1
    # The next round asks the rest.
    assert build(database, tmp_path, reviews=reviews).asked == 2


def test_a_build_reads_at_most_what_the_pages_can_show(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    gallery_of(client, 3)
    monkeypatch.setattr(gallery_build, "MAX_READ", 2)
    done = build(database, None, dry_run=True)
    assert (done.drawings, done.cards) == (3, 2)


def test_a_reported_drawing_is_hidden_for_good(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, (drawing_id,) = gallery_of(client, 1)
    ref = ref_of(UUID(drawing_id))
    assert str(hide(database, ref)) == drawing_id
    # Out of the gallery from the next build, a shape of the catalogue too.
    assert build(database, None, dry_run=True).drawings == 0
    # Still found, and hidden again: nothing changes.
    assert str(find(database, ref)) == str(hide(database, ref)) == drawing_id
    # Its owner's switch does not let it back.
    keep(client, me, drawing_id, True)
    assert build(database, None, dry_run=True).drawings == 0


def test_a_drawing_its_owner_took_out_after_a_report_is_hidden_too(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, (drawing_id,) = gallery_of(client, 1)
    keep(client, me, drawing_id, False)
    assert str(hide(database, ref_of(UUID(drawing_id)))) == drawing_id
    keep(client, me, drawing_id, True)
    assert build(database, None, dry_run=True).drawings == 0


def test_a_reference_is_twelve_hex_digits_and_one_command_at_a_time(
    capsys: pytest.CaptureFixture[str],
) -> None:
    for argv in (
        ["--find", "Re: 0123456789ab"],
        ["--hide", "0123456789AB"],
        ["--find", "0123456789ab", "--hide", "0123456789ab"],
        ["--hide", "0123456789ab", "--ask-only"],
    ):
        with pytest.raises(SystemExit) as refused:
            main(argv)
        assert refused.value.code == 2
    capsys.readouterr()


def test_a_sigterm_ends_the_round() -> None:
    with pytest.raises(SystemExit) as ended:
        stopped(signal.SIGTERM, None)
    assert ended.value.code == 128 + signal.SIGTERM


def test_the_pages_and_the_emails_can_run_apart(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me, _ = gallery_of(client, MIN_DRAWINGS)
    posted(client, me, shape=None, word="HI")
    resend = FakeResend()
    reviews = GalleryReviews(database, setup_with(resend), now=lambda: T0)
    done = build(database, tmp_path, reviews=reviews, emails=False)
    assert done.written and done.asked == 0 and resend.calls == []
    assert asked_round(database, reviews) == 1 and len(resend.calls) == 1


def test_only_the_build_of_current_stays_whatever_its_name(tmp_path: Path) -> None:
    out = tmp_path / "gallery"
    assert write(out, {"gallery/index.html": "new"}, T0)
    # The clock went back: the newer build has the older name.
    assert write(out, {"gallery/index.html": "newer"}, T0 - timedelta(hours=1))
    name = (out / CURRENT).readlink().name
    assert builds(out) == [name]
    assert (out / CURRENT / "gallery/index.html").read_text() == "newer"
    # A link left hanging is no build: the same pages are written again.
    shutil.rmtree(out / name)
    assert write(out, {"gallery/index.html": "newer"}, T0)
    assert (out / CURRENT / "gallery/index.html").read_text() == "newer"


def test_the_emails_alone_take_nothing_else(
    capsys: pytest.CaptureFixture[str],
) -> None:
    for argv in (
        ["--ask-only", "--dry-run"],
        ["--ask-only", "--no-ask"],
        ["--ask-only", "--out", "/tmp/x"],
    ):
        with pytest.raises(SystemExit) as refused:
            main(argv)
        assert refused.value.code == 2
    capsys.readouterr()


def test_the_command_stops_on_sigterm(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SHAPEROUTE_DATABASE_URL", raising=False)
    before = signal.getsignal(signal.SIGTERM)
    try:
        main(["--dry-run"])
        assert signal.getsignal(signal.SIGTERM) is stopped
    finally:
        signal.signal(signal.SIGTERM, before)


def test_a_build_stopped_half_way_leaves_nothing_behind(tmp_path: Path) -> None:
    out = tmp_path / "gallery"
    left = out / ".build-20261201T000000000000Z" / "gallery"
    left.mkdir(parents=True)
    (left / "index.html").write_text("half")
    (out / ".build-mine").mkdir()
    assert write(out, {"gallery/index.html": "new"}, T0)
    assert not (out / ".build-20261201T000000000000Z").exists()
    assert (out / ".build-mine").exists()
