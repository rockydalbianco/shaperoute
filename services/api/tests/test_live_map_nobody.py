"""«Nobody» during an activity (TASK-592, ADR-0456, the user's choice 28), in a
real PostgreSQL: the live the app made for the map leaves the followers' Feed
too and stops; one the person started is only off the map; one made for the
map goes on, out of that Feed, while something else counts on it. And what
happens when two of these requests come at once."""

from __future__ import annotations

import shutil
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    code,
    database,  # noqa: F401
    follows,
    other,
    public_id,
    signed_up,
    third,
    wall,  # noqa: F401
)
from test_live_map import (
    FAR,
    HOME,
    ON,
    START,
    at,
    at_the_start,  # noqa: F401  (every test begins at START)
    chosen,
    dots,
    made,
    out,
    put,
)
from test_planned_lives import planned, started
from test_push import FakeExpo
from test_safety_checkins import (
    ANSWER_WITHIN,
    BACK_BY,
    added,
    app,  # noqa: F401  (the API with the safety check-in on)
    armed,
    checkin,
    expo,  # noqa: F401
    follow,
    mailer,  # noqa: F401
    person,
    phone,
    told,
    turn,
)
from test_safety_checkins import START as AFTERNOON
from test_strava import WAIT_S, until, waiting_for_a_lock

from shaperoute_api import live_map, messages
from shaperoute_api.db import Database, migrations

MIGRATION = "0138_live_map_made.sql"
Headers = dict[str, str]


def nobody(api: TestClient, who: Headers) -> None:
    answer = chosen(api, who, "nobody")
    assert answer.status_code == 200, answer.text
    assert answer.json()["audience"] == "nobody"


def feed(api: TestClient, viewer: Headers) -> list[str]:
    """The lives of the viewer's Feed, by their shares."""
    answer = api.get("/lives", headers=viewer)
    assert answer.status_code == 200, answer.text
    return [live["share_id"] for live in answer.json()["lives"]]


def opens(api: TestClient, viewer: Headers, share: str) -> int:
    return api.get(f"/live-shares/{share}", headers=viewer).status_code


def phone_gets(api: TestClient, who: Headers, share: str) -> int:
    """What the phone that records is answered at its next update."""
    stats = {"distance_m": 2300, "duration_s": 660}
    body = {"points": [], "stats": stats, "state": "live"}
    path = f"/me/live-shares/{share}/updates"
    return api.post(path, json=body, headers=who).status_code


def kept(database: Database, share: str) -> dict[str, Any]:  # noqa: F811
    """What the database has of a live: whether it goes on, for whom in the
    Feed, and how many of its points."""
    with database.connect() as conn:
        row = conn.execute(
            "SELECT s.stopped_at IS NULL AS going, s.audience_feed AS feed,"
            " (SELECT count(*) FROM live_share_points p WHERE p.share_id = s.id)"
            " AS points FROM live_shares s WHERE s.id = %s",
            (UUID(share),),
        ).fetchone()
    assert row is not None
    return dict(row)


# --- The live the app made for the map ---


@pytest.mark.parametrize("audience", ["followers", "everyone"])
def test_nobody_ends_the_live_the_app_made_for_the_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    audience: str,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    follows(client, bob, eve)
    share = out(client, wall, ada, audience)
    # Somebody else, out at the same time.
    assert chosen(client, eve, "followers").status_code == 200
    hers = made(client, eve)
    assert put(client, eve, hers).status_code == 204
    at(client, eve, hers, wall, FAR)
    assert sorted(feed(client, bob)) == sorted([share, hers])

    nobody(client, ada)

    # Off the map and off the followers' Feed at once, its places deleted.
    assert [dot["share_id"] for dot in dots(client, bob)] == [hers]
    assert dots(client, ada) == []
    assert feed(client, bob) == [hers]
    view = client.get(f"/live-shares/{share}", headers=bob).json()
    assert view["status"] == "stopped" and view["points"] == []
    assert kept(database, share)["points"] == 0
    # The phone that records hears of it at its next update, and stops.
    assert phone_gets(client, ada, share) == 410
    assert phone_gets(client, eve, hers) == 200
    nobody(client, ada)
    # Turned on again it is not back: the next activity is.
    assert chosen(client, ada, audience, adult=True).status_code == 200
    assert put(client, ada, share).status_code == 410
    assert feed(client, bob) == [hers]
    again = made(client, ada)
    assert put(client, ada, again).status_code == 204
    at(client, ada, again, wall, ON)
    assert sorted(feed(client, bob)) == sorted([again, hers])


def test_the_live_of_the_map_just_finished_leaves_the_feed_too(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
    at(client, ada, share, wall, ON, state="finished")
    # The followers still see it for an hour.
    assert feed(client, bob) == [share]

    nobody(client, ada)

    assert feed(client, bob) == []
    assert kept(database, share)["points"] == 0


# --- The live the person started ---


@pytest.mark.parametrize(
    "by_hand",
    [
        {"link": True},
        {"audience_feed": "everyone"},
        {"link": True, "audience_feed": "none"},
    ],
    ids=["followers and a link", "everyone", "a link only"],
)
def test_nobody_never_ends_a_live_the_person_started(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    by_hand: dict[str, Any],
) -> None:
    """«Share live» before the map was on: the app puts it on the map as it
    is (the user's choice 14)."""
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers", **by_hand)
    before, in_feed = kept(database, share), feed(client, bob)
    assert before["going"] and len(dots(client, ada)) == 1

    nobody(client, ada)

    assert dots(client, ada) == [] and dots(client, bob) == []
    # All the rest as it was: the Feed, the places, the phone that sends.
    assert kept(database, share) == before
    assert feed(client, bob) == in_feed
    assert phone_gets(client, ada, share) == 200


def test_nobody_never_ends_a_live_sent_to_somebody_before_the_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    follows(client, eve, ada)
    assert chosen(client, ada, "followers").status_code == 200
    share = made(client, ada)
    send = {"to": [public_id(client, eve)]}
    path = f"/me/live-shares/{share}/send"
    assert client.post(path, json=send, headers=ada).json()["sent"] == send["to"]
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME)
    before = kept(database, share)

    nobody(client, ada)

    assert kept(database, share) == before and before["feed"] == "followers"
    assert feed(client, bob) == [share]


def test_nobody_never_ends_a_planned_live(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # The day before the example race, then its start.
    wall.t = datetime(2026, 11, 14, 8, 0, tzinfo=UTC)
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    live = planned(client, ada, audience_feed="followers")
    wall.t = datetime(2026, 11, 15, 8, 0, tzinfo=UTC)
    begun = started(client, ada, live, link=False)
    assert begun.status_code == 201, begun.text
    share = begun.json()["id"]
    assert chosen(client, ada, "followers").status_code == 200
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME)
    before = kept(database, share)

    nobody(client, ada)

    assert dots(client, bob) == []
    assert kept(database, share) == before and before["feed"] == "followers"
    assert feed(client, bob) == [share]
    assert phone_gets(client, ada, share) == 200


# --- Made for the map, and then given to somebody ---


@pytest.mark.parametrize("given", ["link", "chat", "everyone"])
def test_the_live_of_the_map_goes_on_for_what_was_added_to_it(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    given: str,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    follows(client, eve, ada)
    share = out(client, wall, ada, "followers")
    path, token = f"/me/live-shares/{share}", ""
    if given == "link":
        link = client.post(f"{path}/link", headers=ada)
        assert link.status_code == 201, link.text
        token = link.json()["url"].rsplit("#", 1)[1]
    elif given == "chat":
        send = {"to": [public_id(client, eve)]}
        sent = client.post(f"{path}/send", json=send, headers=ada)
        assert sent.json() == {"sent": send["to"], "skipped": []}
    else:
        change = {"audience_feed": "everyone"}
        assert client.patch(path, json=change, headers=ada).status_code == 200
    points = kept(database, share)["points"]
    assert points > 0

    nobody(client, ada)

    assert dots(client, ada) == [] and dots(client, bob) == []
    # Whoever it was given to still has it, places included.
    row = kept(database, share)
    assert row["going"] and row["points"] == points
    assert phone_gets(client, ada, share) == 200
    if given == "link":
        view = client.get("/live", params={"t": token}).json()
        assert view["status"] == "live" and len(view["points"]) == points
    else:
        assert opens(client, eve, share) == 200
    # The followers' Feed was the map's, and goes with it; everyone's was not.
    if given == "everyone":
        assert row["feed"] == "everyone" and feed(client, bob) == [share]
    else:
        assert row["feed"] == "none" and feed(client, bob) == []
        assert opens(client, bob, share) == 404


# --- The safety check-in (TASK-597) ---


@pytest.mark.parametrize(
    ("state", "goes_on"),
    [
        ("armed", True),
        ("asking", True),
        ("alerted", True),
        ("ok", False),
        ("ended", False),
    ],
)
def test_a_safety_check_in_keeps_the_live_while_it_is_open(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    state: str,
    goes_on: bool,
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO safety_checkins (share_id, back_by, utc_offset_min,"
            " language, state, quiet_from, armed_at, updated_at)"
            " VALUES (%s, %s, 60, 'it', %s, %s, %s, %s)",
            (UUID(share), START + timedelta(hours=2), state, START, START, START),
        )

    nobody(client, ada)

    assert dots(client, ada) == [] and feed(client, bob) == []
    assert kept(database, share)["going"] is goes_on
    assert phone_gets(client, ada, share) == (200 if goes_on else 410)
    # The check-in itself is not touched.
    with database.connect() as conn:
        row = conn.execute("SELECT state FROM safety_checkins").fetchone()
    assert row is not None and row["state"] == state


def test_after_nobody_the_contacts_are_warned_as_before_and_find_the_place(
    app: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    expo: FakeExpo,  # noqa: F811
) -> None:
    """Were the live to stop, the check-in would end with it without a word:
    Ada would go on believing that somebody watches."""
    wall.t = AFTERNOON
    ada, bob = person(app, "ada"), person(app, "bob")
    follow(app, ada, bob)
    follow(app, bob, ada)
    phone(app, ada, "ada")
    phone(app, bob, "bob")
    contact = added(app, ada, public_id=public_id(app, bob)).json()["id"]
    assert chosen(app, ada, "followers").status_code == 200
    share = made(app, ada)
    assert put(app, ada, share).status_code == 204
    at(app, ada, share, wall, HOME)
    assert armed(app, ada, share, [contact]).status_code == 200
    assert feed(app, bob) == [share]

    nobody(app, ada)

    # Nobody sees her; the check-in is on, and nobody is warned for nothing.
    assert feed(app, bob) == [] and opens(app, bob, share) == 404
    assert turn(app, database, wall) == 0
    assert checkin(app, ada, share)["state"] == "armed"
    assert told(expo, "ada") == [] and told(expo, "bob") == []
    # Not back in time: it asks her, then warns Bob, who finds where she is.
    wall.t = BACK_BY
    at(app, ada, share, wall, FAR)
    assert turn(app, database, wall) == 1
    assert [m["data"]["kind"] for m in told(expo, "ada")] == ["safety_check"]
    wall.t += ANSWER_WITHIN
    assert turn(app, database, wall) == 1
    assert [m["data"]["kind"] for m in told(expo, "bob")] == ["safety_alert"]
    seen = app.get(f"/live-shares/{share}", headers=bob).json()
    assert seen["status"] == "live"
    assert tuple(seen["points"][-1][:2]) == FAR


# --- Two requests at once ---


def test_nobody_while_the_live_is_being_sent_in_chat(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The message has the live and still has to write who sends it; «Nobody»
    has the account and wants the live. With the account locked whole, each
    would wait for the other, and PostgreSQL would throw one of them away:
    both end, and the live goes on for who it was sent to."""
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    to = public_id(client, bob)
    # They wrote before: the conversation is there already.
    first = f"/conversations/{to}/messages"
    said = client.post(first, json={"text": "See you later"}, headers=ada)
    assert said.status_code == 201, said.text
    share = out(client, wall, ada, "followers")
    sendable, has_the_live = messages._sendable_live, threading.Event()

    def then_wait(*args: Any) -> None:
        sendable(*args)
        has_the_live.set()
        until(lambda: waiting_for_a_lock(database))

    monkeypatch.setattr(messages, "_sendable_live", then_wait)

    def send() -> Any:
        path = f"/me/live-shares/{share}/send"
        return client.post(path, json={"to": [to]}, headers=ada)

    with ThreadPoolExecutor(2) as pool:
        sending = pool.submit(send)
        assert has_the_live.wait(WAIT_S)
        saving = pool.submit(chosen, client, ada, "nobody")
        sent, saved = sending.result(WAIT_S), saving.result(WAIT_S)

    assert sent.status_code == 200, sent.text
    assert sent.json() == {"sent": [to], "skipped": []}
    assert saved.status_code == 200 and saved.json()["audience"] == "nobody"
    row = kept(database, share)
    assert row["going"] and row["feed"] == "none"
    assert dots(client, bob) == [] and feed(client, bob) == []
    assert opens(client, bob, share) == 200


def held_after_taking_back(
    monkeypatch: pytest.MonkeyPatch, database: Database  # noqa: F811
) -> threading.Event:
    """«Nobody», all written, is not saved until another request waits for
    it; the event says that it got that far."""
    take_back, written = live_map._take_back, threading.Event()

    def then_wait(*args: Any) -> None:
        take_back(*args)
        written.set()
        until(lambda: waiting_for_a_lock(database))

    monkeypatch.setattr(live_map, "_take_back", then_wait)
    return written


def test_a_live_sent_in_chat_just_after_nobody_is_over(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    send = {"to": [public_id(client, bob)]}
    share = out(client, wall, ada, "followers")
    written = held_after_taking_back(monkeypatch, database)
    path = f"/me/live-shares/{share}/send"
    with ThreadPoolExecutor(2) as pool:
        saving = pool.submit(chosen, client, ada, "nobody")
        assert written.wait(WAIT_S)
        sending = pool.submit(client.post, path, json=send, headers=ada)
        assert saving.result(WAIT_S).status_code == 200
        assert sending.result(WAIT_S).status_code == 410
    assert kept(database, share)["going"] is False
    assert feed(client, bob) == []


def test_a_live_put_on_the_map_while_nobody_is_saved_stays_off(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The start of an activity: the app has read «Followers» and made the
    live; «Nobody» comes before the live is on the map. It is refused, and
    the app stops what it made (useLiveMapAtStart.ts)."""
    ada = signed_up(client)
    assert chosen(client, ada, "followers").status_code == 200
    share = made(client, ada)
    at(client, ada, share, wall, HOME)
    written = held_after_taking_back(monkeypatch, database)
    with ThreadPoolExecutor(2) as pool:
        saving = pool.submit(chosen, client, ada, "nobody")
        assert written.wait(WAIT_S)
        putting = pool.submit(put, client, ada, share)
        assert saving.result(WAIT_S).status_code == 200
        refused = putting.result(WAIT_S)
    assert refused.status_code == 422 and code(refused) == "invalid_request"
    assert dots(client, ada) == []


# --- The migration ---


def test_a_live_on_the_map_before_the_migration_is_not_the_maps(
    database_url: str, tmp_path: Path
) -> None:
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path)
    before = Database(database_url)
    before.migrate(tmp_path)
    with before.connect() as conn:
        conn.execute(
            "INSERT INTO users (email, password_hash, username, confirmed_16_at,"
            " created_at) VALUES ('ada@example.com', 'x', 'ada', %s, %s)",
            (START, START),
        )
        conn.execute(
            "INSERT INTO live_shares (user_id, activity, created_at, expires_at,"
            " audience_feed) SELECT id, 'running', %s, %s, 'followers' FROM users",
            (START, START + timedelta(days=1)),
        )
        conn.execute(
            "INSERT INTO live_map_shares (share_id, added_at)"
            " SELECT id, %s FROM live_shares",
            (START,),
        )
    assert before.migrate()[0] == MIGRATION.removesuffix(".sql")
    with before.connect() as conn:
        rows = conn.execute("SELECT made_for_map FROM live_map_shares").fetchall()
    # Nobody said it was: never stopped by the map.
    assert [row["made_for_map"] for row in rows] == [False]
