"""The video of a live share (TASK-667 part B1, ADR-0486), in a real
PostgreSQL: the owner adds a link of YouTube or Twitch, the server keeps
where the video is and never the link, who may open the share gets it and
nobody else does, «I am 18 or older» is the Live map's own word, and a
report hides the video from everyone but its owner."""

from __future__ import annotations

import io
import json
import zipfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_drawings import (
    WallClock,
    api,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)
from test_live_map import START as MAP_START
from test_live_map import chosen, dots, out
from test_live_shares import (
    app_share,
    fixture,
    follow,
    in_app,
    made,
    person,
    pid,
    seen,
    sent,
    shared_to,
)
from test_report_email import (
    FakeResend,
    emails,  # noqa: F401  (the fixtures of the report emails' tests)
    hide_url,
    press,
    resend,  # noqa: F401
    token_of,
    undo_url,
)

from shaperoute_api.access import RateLimiter
from shaperoute_api.data_copy import DataCopies, DataCopyRound, install_data_copy
from shaperoute_api.db import Database
from shaperoute_api.live_shares import LiveViewBody
from shaperoute_api.live_video_link import live_video_of
from shaperoute_api.live_videos import (
    ADULT_NEEDED,
    BAD_LINK,
    MAX_BODY_LINK,
    VIDEO_CHANGES_PER_MINUTE,
    LiveVideoRequestBody,
    LiveVideoStateBody,
)
from shaperoute_api.report_email import LINK_PATH, ReportEmails

BACKUP = Path(__file__).resolve().parents[3] / "deploy" / "backup.sh"
Headers = dict[str, str]
# The example update is of 07:00 on 2026-11-09, as in test_live_shares.py.
START = datetime(2026, 11, 9, 7, 0, tzinfo=UTC)
SECOND = timedelta(seconds=1)
ID = "dQw4w9WgXcQ"
YOUTUBE_LINK = f"https://youtu.be/{ID}?si=AbCdEf123"
TWITCH_LINK = "https://www.twitch.tv/MuW_Live"
YOUTUBE = {"platform": "youtube", "id": ID}
TWITCH = {"platform": "twitch", "id": "muw_live"}


@pytest.fixture(autouse=True)
def at_the_start(wall: WallClock) -> None:  # noqa: F811
    wall.t = START


def path_of(share: dict[str, Any]) -> str:
    return f"/me/live-shares/{share['id']}/video"


def added(
    app: TestClient,
    headers: Headers,
    share: dict[str, Any],
    url: str = YOUTUBE_LINK,
    adult: bool = True,
) -> Any:
    body = {"url": url, "adult": adult}
    return app.put(path_of(share), json=body, headers=headers)


def video_of(app: TestClient, viewer: Headers, share: dict[str, Any]) -> Any:
    """The video in the share as `viewer` gets it in the app."""
    answer = in_app(app, viewer, share)
    assert answer.status_code == 200, answer.text
    return answer.json()["video"]


def reported(
    app: TestClient, headers: Headers, share: dict[str, Any], reason: str = "sexual"
) -> Any:
    body = {"kind": "live_video", "id": share["id"], "reason": reason}
    return app.post("/reports", json=body, headers=headers)


def rows(db: Database, query: str, *values: Any) -> list[dict[str, Any]]:
    with db.connect() as conn:
        return [dict(row) for row in conn.execute(query, values).fetchall()]


def message(answer: Any) -> str:
    return str(answer.json()["error"]["message"])


# --- The examples of the contract ---


def test_the_examples_are_of_the_contract() -> None:
    asked = LiveVideoRequestBody.model_validate(fixture("live-video-request.json"))
    state = LiveVideoStateBody.model_validate(fixture("live-video-state.json"))
    view = LiveViewBody.model_validate(fixture("live-view-video.json"))
    read = live_video_of(asked.url)
    assert read is not None and state.video is not None and view.video is not None
    assert (state.video.platform, state.video.id) == (read.platform, read.id)
    assert (view.video.platform, view.video.id) == (read.platform, read.id)
    assert state.video.mine and not view.video.mine
    assert state.adult_confirmed == asked.adult
    for wrong in (
        {"url": ""},
        {"url": "x" * (MAX_BODY_LINK + 1)},
        {"url": YOUTUBE_LINK, "more": 1},
        {"adult": True},
    ):
        with pytest.raises(ValidationError):
            LiveVideoRequestBody.model_validate(wrong)


def test_the_example_link_gives_the_example_state(
    client: TestClient,  # noqa: F811
) -> None:
    ada = person(client, "ada")
    share = app_share(client, ada)
    answer = client.put(
        path_of(share), json=fixture("live-video-request.json"), headers=ada
    )
    assert answer.status_code == 200, answer.text
    assert answer.json() == fixture("live-video-state.json")
    assert client.get(path_of(share), headers=ada).json() == answer.json()


# --- Who gets it ---


def test_who_may_open_the_share_gets_the_video_and_nobody_else(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, cleo = (
        person(client, "ada"),
        person(client, "bob"),
        person(client, "cleo"),
    )
    follow(client, bob, ada)
    share = app_share(client, ada)
    assert shared_to(client, ada, share, bob).status_code == 200
    assert video_of(client, bob, share) is None
    assert added(client, ada, share).status_code == 200
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}
    assert video_of(client, ada, share) == {**YOUTUBE, "mine": True}
    # With the points, as the page asks again every ten seconds.
    wall.t = START + 15 * SECOND
    assert sent(client, ada, share).status_code == 200
    view = in_app(client, bob, share).json()
    assert len(view["points"]) == 3 and view["video"] == {**YOUTUBE, "mine": False}
    # Never 403: one who may not open the share is told it is not there.
    assert in_app(client, cleo, share).status_code == 404
    assert in_app(client, {}, share).status_code == 401
    # Only where the video is: the link that was pasted is kept nowhere.
    (row,) = rows(database, "SELECT * FROM live_share_videos")
    assert row["platform"] == "youtube" and row["video_id"] == ID
    assert row["added_at"] == START and row["hidden_at"] is None
    assert not any("AbCdEf123" in str(value) for value in row.values())


def test_the_feed_s_viewers_get_it_as_they_get_the_share(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, cleo = (
        person(client, "ada"),
        person(client, "bob"),
        person(client, "cleo"),
    )
    # Bob follows from before the start, Cleo from after it.
    wall.t = START - SECOND
    follow(client, bob, ada)
    wall.t = START
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    wall.t = START + SECOND
    follow(client, cleo, ada)
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}
    assert in_app(client, cleo, share).status_code == 404
    # For everyone, anyone with an account opens the share and its video.
    patch = {"audience_feed": "everyone"}
    changed = client.patch(f"/me/live-shares/{share['id']}", json=patch, headers=ada)
    assert changed.status_code == 200, changed.text
    assert video_of(client, cleo, share) == {**YOUTUBE, "mine": False}
    # A block ends it at once, with the share.
    assert client.put(f"/users/{pid(client, cleo)}/block", headers=ada).is_success
    assert in_app(client, cleo, share).status_code == 404


def test_the_page_of_the_link_does_not_carry_it_yet(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The page shows the video from part D on: until then its answer says
    nothing of it."""
    ada = signed_up(client)
    share = made(client, ada)
    assert added(client, ada, share).status_code == 200
    wall.t = START + 15 * SECOND
    assert sent(client, ada, share).status_code == 200
    page = client.get("/live", params={"t": share["token"]})
    assert page.status_code == 200, page.text
    assert seen(client, share)["video"] is None
    assert ID not in page.text and "youtube" not in page.text


def test_the_live_map_never_carries_it(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """A stranger of the Live map gets a cell and nothing to open: no video
    either, and neither do the followers there (they open the share)."""
    wall.t = MAP_START
    ada, bob, cleo = (
        person(client, "ada"),
        person(client, "bob"),
        person(client, "cleo"),
    )
    follow(client, bob, ada)
    share = {"id": out(client, wall, ada, "everyone")}
    assert added(client, ada, share).status_code == 200
    for viewer, opens in ((ada, True), (bob, True), (cleo, False)):
        answer = client.get(
            "/live-map",
            params={"south": -90, "west": -180, "north": 90, "east": 180},
            headers=viewer,
        )
        assert answer.status_code == 200, answer.text
        (dot,) = dots(client, viewer)
        assert (dot["share_id"] is not None) == opens
        assert "video" not in dot
        assert ID not in answer.text and "youtube" not in answer.text
    # The stranger has no share to open, so no video anywhere.
    assert in_app(client, cleo, share).status_code == 404


def test_a_video_does_not_keep_the_live_the_map_made(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """«Nobody» on the Live map stops the live the app made for it (TASK-592,
    the user's choice 28). A video added to it is not a reason to go on: it
    stops all the same, and nobody gets the video any more."""
    wall.t = MAP_START
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = {"id": out(client, wall, ada, "followers", made_for_map=True)}
    assert added(client, ada, share).status_code == 200
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}

    assert chosen(client, ada, "nobody").status_code == 200

    for viewer in (bob, ada):
        view = in_app(client, viewer, share).json()
        assert view["status"] == "stopped"
        assert view.get("video") is None
    # No video on a live that is over, and none comes back with the map.
    assert added(client, ada, share).status_code == 410
    assert chosen(client, ada, "followers").status_code == 200
    assert in_app(client, bob, share).json().get("video") is None


def test_the_video_stays_on_a_live_of_the_map_that_something_keeps(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """With its link made, the live of the map goes on after «Nobody», out
    of the followers' Feed: its video goes on with it, for its owner."""
    wall.t = MAP_START
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = {"id": out(client, wall, ada, "followers", made_for_map=True)}
    assert added(client, ada, share).status_code == 200
    link = client.post(f"/me/live-shares/{share['id']}/link", headers=ada)
    assert link.status_code in (200, 201), link.text

    assert chosen(client, ada, "nobody").status_code == 200

    mine = in_app(client, ada, share).json()
    assert mine["status"] == "live"
    assert mine["video"] == {**YOUTUBE, "mine": True}
    # The follower saw it for the map's Feed only: no share, so no video.
    assert in_app(client, bob, share).status_code == 404
    # Its owner still changes it and takes it off.
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    assert client.delete(path_of(share), headers=ada).status_code == 204
    assert in_app(client, ada, share).json().get("video") is None


# --- The link ---


@pytest.mark.parametrize(
    "link",
    [
        f"https://vimeo.com/{ID}",
        f"https://www.youtube.com.evil.example/watch?v={ID}",
        f"https://youtube.com@evil.example/watch?v={ID}",
        f"javascript:alert(1)//youtu.be/{ID}",
        "https://www.youtube.com/@muw/live",
        "https://www.twitch.tv/videos/123456789",
        "hello",
    ],
)
def test_only_a_link_of_youtube_or_twitch_is_taken(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    link: str,
) -> None:
    ada = person(client, "ada")
    share = app_share(client, ada)
    answer = added(client, ada, share, url=link)
    assert answer.status_code == 422, answer.text
    assert message(answer) == BAD_LINK
    assert rows(database, "SELECT 1 FROM live_share_videos") == []
    # Nor is «I am 18 or older» kept from a request that was refused.
    assert rows(database, "SELECT 1 FROM live_map_prefs") == []


def test_a_second_link_changes_the_video(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    wall.t = START + 60 * SECOND
    answer = added(client, ada, share, url=TWITCH_LINK)
    assert answer.status_code == 200, answer.text
    assert answer.json()["video"] == {**TWITCH, "mine": True}
    assert video_of(client, bob, share) == {**TWITCH, "mine": False}
    (row,) = rows(database, "SELECT * FROM live_share_videos")
    assert (row["platform"], row["video_id"]) == ("twitch", "muw_live")
    assert row["added_at"] == START + 60 * SECOND


def test_the_owner_takes_the_video_off(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    # Not the owner: as for a share that is not there.
    assert client.delete(path_of(share), headers=bob).status_code == 404
    assert video_of(client, bob, share) is not None
    assert client.delete(path_of(share), headers=ada).status_code == 204
    assert video_of(client, bob, share) is None
    assert video_of(client, ada, share) is None
    assert client.get(path_of(share), headers=ada).json() == {
        "video": None,
        "adult_confirmed": True,
    }
    # The row stays, empty: the «Hide» of a report pressed later finds it.
    (row,) = rows(database, "SELECT * FROM live_share_videos")
    assert row["platform"] is None and row["video_id"] is None
    assert row["hidden_at"] is None
    # Taken off twice, taken off once.
    assert client.delete(path_of(share), headers=ada).status_code == 204
    assert len(rows(database, "SELECT 1 FROM live_share_videos")) == 1
    # Never hidden, the next one shows.
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    assert video_of(client, bob, share) == {**TWITCH, "mine": False}


def test_only_the_owner_of_a_share_that_goes_on_adds_a_video(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    # Somebody else's share, and no share: both «not there».
    assert added(client, bob, share).status_code == 404
    assert client.get(path_of(share), headers=bob).status_code == 404
    nothing = {"id": str(uuid4())}
    assert added(client, ada, nothing).status_code == 404
    assert added(client, ada, {"id": "not-an-id"}).status_code == 404
    assert added(client, {}, share).status_code == 401
    assert client.get(path_of(share), headers={}).status_code == 401
    assert client.delete(path_of(share), headers={}).status_code == 401
    assert video_of(client, bob, share) is None
    # Finished: the summary stays an hour, its video does not, for its owner
    # either, and no new one is added.
    assert added(client, ada, share).status_code == 200
    assert sent(client, ada, share, state="paused").status_code == 200
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}
    assert sent(client, ada, share, state="finished").status_code == 200
    assert in_app(client, bob, share).json()["status"] == "finished"
    assert video_of(client, bob, share) is None
    assert video_of(client, ada, share) is None
    assert client.get(path_of(share), headers=ada).json()["video"] is None
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 410
    # Expired or stopped: the share shows only its status.
    wall.t = START + timedelta(hours=2)
    assert in_app(client, bob, share).json()["status"] == "expired"
    assert video_of(client, bob, share) is None
    assert added(client, ada, share).status_code == 410
    assert client.delete(f"/me/live-shares/{share['id']}", headers=ada).is_success
    assert video_of(client, bob, share) is None
    # Taking it off is always possible.
    assert client.delete(path_of(share), headers=ada).status_code == 204


def test_the_video_goes_with_its_share(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = person(client, "ada")
    share = app_share(client, ada)
    assert added(client, ada, share).status_code == 200
    with database.connect() as conn:
        conn.execute("DELETE FROM live_shares WHERE id = %s", (share["id"],))
    assert rows(database, "SELECT 1 FROM live_share_videos") == []


def test_too_many_changes_in_a_minute_wait(
    client: TestClient,  # noqa: F811
) -> None:
    assert VIDEO_CHANGES_PER_MINUTE >= 10
    ada, bob = person(client, "ada"), person(client, "bob")
    share, other = app_share(client, ada), app_share(client, bob)
    client.app.state.live_video_limiter = RateLimiter(2)  # type: ignore[attr-defined]
    assert added(client, ada, share).status_code == 200
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    answer = added(client, ada, share)
    assert answer.status_code == 429
    assert int(answer.headers["retry-after"]) >= 1
    # Each account on its own.
    assert added(client, bob, other).status_code == 200


# --- «I am 18 or older» ---


def test_no_video_without_the_word_and_the_word_is_kept(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(client, "ada")
    share = app_share(client, ada)
    assert client.get(path_of(share), headers=ada).json() == {
        "video": None,
        "adult_confirmed": False,
    }
    for body in ({"url": YOUTUBE_LINK}, {"url": YOUTUBE_LINK, "adult": False}):
        answer = client.put(path_of(share), json=body, headers=ada)
        assert answer.status_code == 422, answer.text
        assert message(answer) == ADULT_NEEDED
    assert rows(database, "SELECT 1 FROM live_share_videos") == []
    assert rows(database, "SELECT 1 FROM live_map_prefs") == []
    assert added(client, ada, share, adult=True).status_code == 200
    # Said once: the next video, on the next share too, needs no word, and
    # when it was said stays the first time.
    wall.t = START + timedelta(hours=1)
    again = app_share(client, ada)
    answer = client.put(path_of(again), json={"url": TWITCH_LINK}, headers=ada)
    assert answer.status_code == 200, answer.text
    assert answer.json() == {"video": {**TWITCH, "mine": True}, "adult_confirmed": True}
    assert added(client, ada, again, adult=True).status_code == 200
    (pref,) = rows(database, "SELECT * FROM live_map_prefs")
    assert pref["adult_confirmed_at"] == START


def test_the_word_said_for_the_map_counts_for_the_video(
    client: TestClient,  # noqa: F811
) -> None:
    ada = person(client, "ada")
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = app_share(client, ada)
    assert client.get(path_of(share), headers=ada).json()["adult_confirmed"]
    answer = client.put(path_of(share), json={"url": YOUTUBE_LINK}, headers=ada)
    assert answer.status_code == 200, answer.text


def test_the_word_said_here_leaves_nobody_on_the_map(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    """Who never chose is «nobody» on the Live map, and stays so: the word
    makes the row, not the choice, and no live goes on the map."""
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share, adult=True).status_code == 200
    (pref,) = rows(database, "SELECT * FROM live_map_prefs")
    assert pref["audience"] == "nobody" and pref["adult_confirmed_at"] == START
    assert client.get("/me/live-map", headers=ada).json() == {
        "audience": "nobody",
        "adult_confirmed": True,
    }
    assert rows(database, "SELECT 1 FROM live_map_shares") == []
    assert dots(client, bob) == [] and dots(client, ada) == []
    # Nor can the share be put there: the map is still off for the account.
    on_map = client.put(f"/me/live-shares/{share['id']}/map", headers=ada)
    assert on_map.status_code == 422
    # The word is there for the map too: «Everyone» asks it no more.
    assert chosen(client, ada, "everyone").status_code == 200


def test_the_word_said_here_leaves_the_map_s_choice_as_it_was(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = person(client, "ada")
    assert chosen(client, ada, "followers").status_code == 200
    (before,) = rows(database, "SELECT * FROM live_map_prefs")
    assert before["audience"] == "followers" and before["adult_confirmed_at"] is None
    wall.t = START + timedelta(minutes=5)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share, adult=True).status_code == 200
    (after,) = rows(database, "SELECT * FROM live_map_prefs")
    assert after["audience"] == "followers"
    assert after["adult_confirmed_at"] == START + timedelta(minutes=5)
    # Only the word changed: when the choice was made is as it was.
    assert after["updated_at"] == before["updated_at"]
    assert client.get("/me/live-map", headers=ada).json() == {
        "audience": "followers",
        "adult_confirmed": True,
    }
    # A video adds no share to the map.
    assert rows(database, "SELECT 1 FROM live_map_shares") == []


# --- Reported, hidden ---


def test_only_who_may_open_the_share_reports_its_video(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob, cleo = (
        person(client, "ada"),
        person(client, "bob"),
        person(client, "cleo"),
    )
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    # No video yet: nothing to report.
    assert reported(client, bob, share).status_code == 404
    assert added(client, ada, share).status_code == 200
    assert reported(client, cleo, share).status_code == 404
    assert reported(client, {}, share).status_code == 401
    # Not one's own.
    assert reported(client, ada, share).status_code == 422
    assert reported(client, bob, share).status_code == 204
    assert reported(client, bob, share, reason="spam").status_code == 204
    (row,) = rows(database, "SELECT kind, target_id, reason FROM reports")
    assert row["kind"] == "live_video" and str(row["target_id"]) == share["id"]
    assert row["reason"] == "spam"
    # Kept, and nothing changes for who watches until it is hidden.
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}


def test_a_reported_video_is_emailed_and_hidden_for_the_others_only(
    client: TestClient,  # noqa: F811
    emails: ReportEmails,  # noqa: F811
    resend: FakeResend,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    assert reported(client, bob, share).status_code == 204
    (email,) = resend.emails()
    assert email["subject"] == "MuW report: live video, sexual"
    for words in (
        "bob reported a live video by ada as sexual.",
        f"Video: https://www.youtube.com/watch?v={ID}",
        "Platform: YouTube",
        "On a live share: running",
        "Reports on this live video: 1",
        "Hidden already: no",
        f"Live video id: {share['id']}",
    ):
        assert words in email["text"], words
    # What was pasted is not kept, so it is not in the email either.
    assert "AbCdEf123" not in email["text"]
    url = hide_url(resend)
    assert "live video" in client.get(f"{LINK_PATH}?t={token_of(url)}").text
    page = press(client, url)
    assert "Hidden" in page
    # Gone for who watches, with the share still there; its owner sees it.
    view = in_app(client, bob, share)
    assert view.status_code == 200 and view.json()["video"] is None
    assert video_of(client, ada, share) == {**YOUTUBE, "mine": True}
    assert client.get(path_of(share), headers=ada).json()["video"] == {
        **YOUTUBE,
        "mine": True,
    }
    # Another video does not show it again, nor does taking it off first.
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    assert video_of(client, bob, share) is None
    assert client.delete(path_of(share), headers=ada).status_code == 204
    assert video_of(client, ada, share) is None
    (row,) = rows(database, "SELECT * FROM live_share_videos")
    assert row["video_id"] is None and row["platform"] is None
    assert row["hidden_at"] is not None
    # Nothing to report while it carries none.
    assert reported(client, bob, share).status_code == 404
    assert added(client, ada, share).status_code == 200
    assert video_of(client, bob, share) is None
    assert video_of(client, ada, share) == {**YOUTUBE, "mine": True}
    # Only «Undo» shows it.
    assert "Shown again" in press(client, undo_url(page))
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}


def test_hidden_after_it_was_taken_off_it_is_hidden_when_added_again(
    client: TestClient,  # noqa: F811
    emails: ReportEmails,  # noqa: F811
    resend: FakeResend,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    """Reported, taken off by its owner before whoever runs MuW reads the
    email, hidden then: the same video put back is not seen again."""
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    assert reported(client, bob, share).status_code == 204
    url = hide_url(resend)
    assert client.delete(path_of(share), headers=ada).status_code == 204
    page = press(client, url)
    assert "Hidden" in page
    (row,) = rows(database, "SELECT * FROM live_share_videos")
    assert row["video_id"] is None and row["hidden_at"] is not None
    assert added(client, ada, share).status_code == 200
    assert video_of(client, bob, share) is None
    assert video_of(client, ada, share) == {**YOUTUBE, "mine": True}
    # Only «Undo» shows it.
    assert "Shown again" in press(client, undo_url(page))
    assert video_of(client, bob, share) == {**YOUTUBE, "mine": False}


def test_a_report_after_the_video_changed_is_a_new_one(
    client: TestClient,  # noqa: F811
    emails: ReportEmails,  # noqa: F811
    resend: FakeResend,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The share's id stays and its video changes: who reported the one of
    before reports another thing now, and it is emailed."""
    ada, bob = person(client, "ada"), person(client, "bob")
    follow(client, bob, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    assert reported(client, bob, share).status_code == 204
    # The same video, another reason: the same report, no second email.
    wall.t = START + 30 * SECOND
    assert reported(client, bob, share, reason="spam").status_code == 204
    assert len(resend.emails()) == 1
    wall.t = START + 60 * SECOND
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    wall.t = START + 90 * SECOND
    assert reported(client, bob, share, reason="offensive").status_code == 204
    assert len(resend.emails()) == 2
    email = resend.emails()[-1]
    assert email["subject"] == "MuW report: live video, offensive"
    assert "Video: https://www.twitch.tv/muw_live" in email["text"]
    assert "Reports on this live video: 1" in email["text"]
    # Once for this one too.
    wall.t = START + 120 * SECOND
    assert reported(client, bob, share).status_code == 204
    assert len(resend.emails()) == 2
    # Taken off and put back, it is on from then: a report is new again.
    assert client.delete(path_of(share), headers=ada).status_code == 204
    wall.t = START + 150 * SECOND
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    wall.t = START + 180 * SECOND
    assert reported(client, bob, share).status_code == 204
    assert len(resend.emails()) == 3
    # One row for the reporter and the share all along.
    (row,) = rows(database, "SELECT reason, created_at FROM reports")
    assert row["reason"] == "sexual"
    assert row["created_at"] == START + 180 * SECOND


def test_a_video_taken_off_since_its_report_says_so(
    client: TestClient,  # noqa: F811
    emails: ReportEmails,  # noqa: F811
    resend: FakeResend,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob, cleo = (
        person(client, "ada"),
        person(client, "bob"),
        person(client, "cleo"),
    )
    follow(client, bob, ada)
    follow(client, cleo, ada)
    share = app_share(client, ada, audience_feed="followers")
    assert added(client, ada, share).status_code == 200
    assert reported(client, bob, share).status_code == 204
    press(client, hide_url(resend))
    assert client.delete(path_of(share), headers=ada).status_code == 204
    # The email is written outside the request: one written after the owner
    # took the video off says so, and gives no address.
    (report,) = rows(database, "SELECT id FROM reports")
    assert emails.send(report["id"])
    text = resend.emails()[-1]["text"]
    assert "Video: taken off by its owner since the report." in text
    assert "On a live share: running" in text
    assert "Hidden already: yes" in text
    assert ID not in text and "Platform:" not in text
    # A video added after it is the one a new report is about, hidden still.
    assert added(client, ada, share, url=TWITCH_LINK).status_code == 200
    assert video_of(client, cleo, share) is None
    assert reported(client, cleo, share, reason="spam").status_code == 204
    text = resend.emails()[-1]["text"]
    assert "Video: https://www.twitch.tv/muw_live" in text
    assert "Platform: Twitch" in text
    assert "Reports on this live video: 2" in text
    assert "Hidden already: yes" in text


# --- The copies ---


def test_the_nightly_copies_leave_the_videos_out() -> None:
    """The rows point at a live share, and the shares' rows are not in the
    nightly copies (deploy/backup.sh): a copy holding the videos without
    their shares would not restore."""
    script = BACKUP.read_text(encoding="utf-8")
    assert "--exclude-table-data=live_shares \\\n" in script
    assert "--exclude-table-data=live_share_videos \\\n" in script


def test_the_video_is_in_its_owner_s_copy_and_in_nobody_else_s(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    tmp_path: Path,
) -> None:
    """The table has no column on `users`: its rows go in under the live
    shares of the account (data_copy.py), and only those."""
    copies = DataCopies(
        database, tmp_path, wall, most_bytes=50_000_000, most_all_bytes=500_000_000
    )
    app = api(database, wall)
    install_data_copy(app.app, copies)  # type: ignore[arg-type]
    copies.ready = lambda user_id, copy_id: None
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, bob, ada)
    mine = app_share(app, ada, audience_feed="followers")
    theirs = app_share(app, bob)
    assert added(app, ada, mine).status_code == 200
    assert added(app, bob, theirs, url=TWITCH_LINK).status_code == 200
    # Bob opens Ada's share and gets its video: it is still not his.
    assert video_of(app, bob, mine) == {**YOUTUBE, "mine": False}
    for headers in (ada, bob):
        assert app.post("/me/data-copy", headers=headers).status_code == 202
    DataCopyRound(copies).once()

    def videos(headers: Headers) -> list[dict[str, Any]]:
        answer = app.get("/me/data-copy/file", headers=headers)
        assert answer.status_code == 200, answer.text
        archive = zipfile.ZipFile(io.BytesIO(answer.content))
        return list(json.loads(archive.read("data/live_share_videos.json")))

    (hers,) = videos(ada)
    assert (hers["platform"], hers["video_id"]) == ("youtube", ID)
    assert hers["share_id"] == mine["id"]
    (his,) = videos(bob)
    assert (his["platform"], his["video_id"]) == ("twitch", "muw_live")
    assert his["share_id"] == theirs["id"]
