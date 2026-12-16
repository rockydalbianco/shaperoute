"""The links that let a word, a photo or a hand drawing into the public
gallery (TASK-596 part B, ADR-0462).

Without a database: a link reads back as it was made; changed by one
character, or signed as a report's link, it is not ours. In a real
PostgreSQL: opening a link (GET) changes nothing; its button (POST) writes
the decision, twice the same; a wrong, an expired and a forgotten link get
the same page, which says nothing of the drawing; without the email setup
every link does nothing."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    database,  # noqa: F401  (the fixtures of the drawings' tests)
    signed_up,
    wall,  # noqa: F401
)
from test_gallery import client, turn  # noqa: F401
from test_gallery_build import posted
from test_report_email import BASE, NOW, SECRET, FakeResend, setup_with, token_of

from shaperoute_api.db import Database
from shaperoute_api.gallery_review import (
    LINK_DAYS,
    NOTHING,
    REVIEW_PATH,
    GalleryReviews,
    ReviewLinks,
    expiry_of,
    install_gallery_review,
)
from shaperoute_api.report_email import Links

Headers = dict[str, str]


def links() -> ReviewLinks:
    return ReviewLinks(SECRET.encode(), BASE)


# --- The links ---


def test_a_link_reads_back_as_it_was_made() -> None:
    made = links().new("show", uuid4(), NOW)
    # Midnight UTC, LINK_DAYS + 1 days after the start of its day.
    assert made.expires == datetime(2026, 10, 25, tzinfo=UTC)
    assert made.expires - NOW >= timedelta(days=LINK_DAYS)
    # The same for the whole day: an email sent again that day is the same.
    assert expiry_of(NOW.replace(hour=23, minute=59, second=59)) == made.expires
    assert expiry_of(NOW.replace(hour=0, minute=0)) == made.expires
    assert links().read(links().token(made)) == made
    assert links().url(made).startswith(f"{BASE}{REVIEW_PATH}?t=")


def test_a_changed_link_is_not_ours() -> None:
    token = links().token(links().new("show", uuid4(), NOW))
    decision, target, expires, tag = token.split(".")
    for changed in (
        f"keep_out.{target}.{expires}.{tag}",
        f"{decision}.{uuid4().hex}.{expires}.{tag}",
        f"{decision}.{target}.{int(expires) + 86400}.{tag}",
        f"{decision}.{target}.{expires}.{'0' * len(tag)}",
        token[:-1],
        token + "0",
        "",
        "x" * 500,
    ):
        assert links().read(changed) is None
    # Another secret signs another link.
    assert ReviewLinks(b"t" * 40, BASE).read(token) is None


def test_a_review_link_and_a_report_link_never_read_as_each_other() -> None:
    # Same secret, same layout of a payload: the prefix keeps them apart.
    reports = Links(SECRET.encode(), BASE)
    report = reports.token(reports.new("hide", "drawing", uuid4(), NOW))
    assert links().read(report) is None
    review = links().token(links().new("show", uuid4(), NOW))
    assert reports.read(review) is None


# --- The pages, in a real PostgreSQL ---


def asked_word(client: TestClient, database: Database) -> str:  # noqa: F811
    """A word of a member with the switch on, waiting to be looked at."""
    me = signed_up(client)
    turn(client, me, True)
    word = posted(client, me, shape=None, word="HI")
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET gallery_review = 'waiting' WHERE id = %s", (word,)
        )
    return word


def review_of(database: Database, drawing_id: str) -> str | None:  # noqa: F811
    with database.connect() as conn:
        row = conn.execute(
            "SELECT gallery_review FROM drawings WHERE id = %s", (drawing_id,)
        ).fetchone()
    assert row is not None
    return None if row["gallery_review"] is None else str(row["gallery_review"])


@pytest.fixture
def reviews(
    client: TestClient, database: Database, wall: WallClock  # noqa: F811
) -> GalleryReviews:
    made = GalleryReviews(database, setup_with(FakeResend()), now=wall)
    install_gallery_review(client.app, made)  # type: ignore[arg-type]
    return made


def url_of(reviews: GalleryReviews, decision: str, target: str) -> str:
    link = reviews.links.new(decision, UUID(target), reviews.now())  # type: ignore[arg-type]
    return reviews.links.url(link).removeprefix(BASE)


def test_opening_a_link_changes_nothing_and_its_button_decides(
    client: TestClient, database: Database, reviews: GalleryReviews  # noqa: F811
) -> None:
    word = asked_word(client, database)
    show = url_of(reviews, "show", word)
    page = client.get(show)
    assert page.status_code == 200
    assert "Show in the gallery" in page.text and "HI" in page.text
    assert page.headers["cache-control"] == "no-store"
    assert "noindex" in page.text
    assert "runner_42" not in page.text.lower() and "Sunday star" not in page.text
    # A mail reader that opens the link twice changes nothing.
    client.get(show)
    assert review_of(database, word) == "waiting"
    done = client.post(show)
    assert done.status_code == 200 and review_of(database, word) == "shown"
    # Twice writes the same.
    assert client.post(show).status_code == 200
    assert review_of(database, word) == "shown"
    # The page after it can change one's mind, until the same day only.
    keep = token_of(done.text)
    first = reviews.links.read(show.split("t=")[1])
    other = reviews.links.read(keep)
    assert first is not None and other is not None
    assert other.decision == "keep_out" and other.expires == first.expires
    assert client.post(f"{REVIEW_PATH}?t={keep}").status_code == 200
    assert review_of(database, word) == "kept_out"


def test_wrong_expired_and_forgotten_links_all_get_the_same_page(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    reviews: GalleryReviews,
) -> None:
    word = asked_word(client, database)
    show = url_of(reviews, "show", word)
    wrong = show[:-1] + ("0" if show[-1] != "0" else "1")
    answers = [client.get(wrong), client.post(wrong)]
    # Forgotten: a drawing no one asks about any more.
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET gallery_review = NULL WHERE id = %s", (word,))
    answers += [client.get(show), client.post(show)]
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET gallery_review = 'waiting' WHERE id = %s", (word,)
        )
    wall.t = expiry_of(wall.t) + timedelta(seconds=1)
    answers += [client.get(show), client.post(show)]
    # Deleted.
    with database.connect() as conn:
        conn.execute("DELETE FROM drawings WHERE id = %s", (word,))
    answers += [client.get(show), client.post(show)]
    first = answers[0]
    assert first.status_code == 404 and NOTHING in first.text
    for answer in answers:
        assert (answer.status_code, answer.text) == (first.status_code, first.text)
        assert "HI" not in answer.text and "<svg" not in answer.text


def test_the_other_decision_expires_with_the_link_it_came_from(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    reviews: GalleryReviews,
) -> None:
    word = asked_word(client, database)
    show = url_of(reviews, "show", word)
    # Used on its last minute, the page after it still ends with it.
    end = expiry_of(wall.t)
    wall.t = end - timedelta(minutes=1)
    done = client.post(show)
    keep = f"{REVIEW_PATH}?t={token_of(done.text)}"
    wall.t = end + timedelta(minutes=1)
    assert client.post(keep).status_code == 404
    assert review_of(database, word) == "shown"


def test_an_expired_link_writes_nothing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    reviews: GalleryReviews,
) -> None:
    word = asked_word(client, database)
    show = url_of(reviews, "show", word)
    wall.t = expiry_of(wall.t) + timedelta(seconds=1)
    assert client.post(show).status_code == 404
    assert review_of(database, word) == "waiting"


def test_without_the_email_setup_every_link_does_nothing(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    word = asked_word(client, database)
    install_gallery_review(client.app, None)  # type: ignore[arg-type]
    token = links().token(links().new("show", UUID(word), NOW))
    assert client.get(f"{REVIEW_PATH}?t={token}").status_code == 404
    assert client.post(f"{REVIEW_PATH}?t={token}").status_code == 404
    assert review_of(database, word) == "waiting"


def test_keep_it_out_always_wins_over_an_old_show_link(
    client: TestClient, database: Database, reviews: GalleryReviews  # noqa: F811
) -> None:
    word = asked_word(client, database)
    show = url_of(reviews, "show", word)
    keep = url_of(reviews, "keep_out", word)
    done = client.post(keep)
    assert done.status_code == 200 and review_of(database, word) == "kept_out"
    # Nothing on the page after it lets the drawing back.
    assert "?t=" not in done.text and "<form" not in done.text
    # Nor the email's other link, nor one opened before.
    nothing = [client.get(show), client.post(show)]
    for answer in nothing:
        assert answer.status_code == 404 and NOTHING in answer.text
    assert review_of(database, word) == "kept_out"
    # Kept out by the builder's --hide: the same.
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET gallery_review = 'kept_out' WHERE id = %s", (word,)
        )
    assert client.post(show).status_code == 404


def test_an_email_is_sent_once_a_day_whatever_the_rounds(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    me = signed_up(client)
    turn(client, me, True)
    word = posted(client, me, shape=None, word="HI")
    resend = FakeResend()
    reviews = GalleryReviews(database, setup_with(resend), now=wall)
    assert reviews.ask(UUID(word))
    (call,) = resend.calls
    assert call.headers["Idempotency-Key"] == f"gallery-review:{word}:{wall.t.date()}"
    # Sent again later that day (it went, but was not marked): the same key
    # and the same bytes, so Resend gives its first answer, not a 409.
    wall.t += timedelta(seconds=37)
    assert reviews.ask(UUID(word))
    again = resend.calls[1]
    assert again.headers["Idempotency-Key"] == call.headers["Idempotency-Key"]
    assert again.body == call.body
    # The last day the links work, not the first one they do not.
    last = (expiry_of(wall.t) - timedelta(days=1)).strftime("%Y-%m-%d")
    assert f"The links work until {last}." in json.loads(call.body or b"{}")["text"]
    # Another day: another key.
    wall.t += timedelta(days=1)
    assert reviews.ask(UUID(word))
    assert resend.calls[2].headers["Idempotency-Key"] != call.headers["Idempotency-Key"]
