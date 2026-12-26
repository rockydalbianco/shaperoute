"""The Live map (TASK-592 part A, ADR-0456), in a real PostgreSQL: the
account's choice of who sees it, the share put on the map, and what a
follower, a stranger and nobody get of it."""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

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

from shaperoute_api import live_map
from shaperoute_api.access import RateLimiter
from shaperoute_api.db import Database
from shaperoute_api.live_map import (
    CELL_M,
    HIDDEN_NOW_M,
    HIDDEN_START_M,
    STILL_AFTER,
    STRANGER_DELAY,
    LiveMapBody,
    LiveMapPrefBody,
    LiveMapPrefRequestBody,
    LiveMapShareRequestBody,
    cell_centre,
    distance_m,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
Headers = dict[str, str]
Point = tuple[float, float]
START = datetime(2026, 12, 8, 7, 0, tzinfo=UTC)
SECOND = timedelta(seconds=1)
# Where the share begins, and two places further north: 0.02° is 2.2 km.
HOME: Point = (46.0670, 11.1210)
FAR: Point = (46.0870, 11.1210)
FARTHER: Point = (46.1070, 11.1210)
# Between the two and past them, each more than a kilometre from the next.
ON: Point = (46.0970, 11.1210)
BEYOND: Point = (46.1270, 11.1210)
WORLD = {"south": -90, "west": -180, "north": 90, "east": 180}


def fixture(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


@pytest.fixture(autouse=True)
def at_the_start(wall: WallClock) -> None:  # noqa: F811
    wall.t = START


def chosen(
    app: TestClient, headers: Headers, audience: str, adult: bool = False
) -> Any:
    body = {"audience": audience, "adult": adult}
    return app.put("/me/live-map", json=body, headers=headers)


def made(app: TestClient, headers: Headers, **changes: Any) -> str:
    """A share as the app makes it for the map: no link, for the followers."""
    body = {
        **fixture("live-share-request.json"),
        "link": False,
        "audience_feed": "followers",
        **changes,
    }
    answer = app.post("/me/live-shares", json=body, headers=headers)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def put(
    app: TestClient, headers: Headers, share: str, made_for_map: bool | None = None
) -> Any:
    """On the map; with `made_for_map`, as the app says it of a share."""
    body = None if made_for_map is None else {"made_for_map": made_for_map}
    return app.put(f"/me/live-shares/{share}/map", json=body, headers=headers)


def at(
    app: TestClient,
    headers: Headers,
    share: str,
    wall: WallClock,  # noqa: F811
    where: Point | None,
    state: str = "live",
    behind: timedelta = timedelta(0),
) -> Any:
    """The phone sends the point it took now, by its own clock (`behind`
    the server's); with no `where`, an update without a point."""
    taken = (wall.t - behind).isoformat()
    body = {
        "points": (
            [] if where is None else [{"lat": where[0], "lon": where[1], "at": taken}]
        ),
        "stats": {"distance_m": 2200, "duration_s": 600, "heart_bpm": 140},
        "state": state,
    }
    answer = app.post(f"/me/live-shares/{share}/updates", json=body, headers=headers)
    assert answer.status_code == 200, answer.text
    return answer


def dots(app: TestClient, headers: Headers, **box: float) -> list[dict[str, Any]]:
    answer = app.get("/live-map", params={**WORLD, **box}, headers=headers)
    assert answer.status_code == 200, answer.text
    found: list[dict[str, Any]] = answer.json()["dots"]
    return found


def out(
    app: TestClient,
    wall: WallClock,  # noqa: F811
    headers: Headers,
    audience: str,
    made_for_map: bool | None = None,
    **changes: Any,
) -> str:
    """`headers` chose `audience`, started at HOME, was at FAR half a minute
    later and kept moving, a point a minute, to ON six minutes on: a share
    on the map that shows to who may see, a stranger too (its five minutes
    have passed, and FAR, which a stranger gets, is a kilometre behind and
    was not a stop). `made_for_map` as in `put`; `changes` are the share's,
    as in `made`."""
    assert chosen(app, headers, audience, adult=True).status_code == 200
    share = made(app, headers, **changes)
    assert put(app, headers, share, made_for_map).status_code == 204
    at(app, headers, share, wall, HOME)
    wall.t = START + 30 * SECOND
    at(app, headers, share, wall, FAR)
    for minute, here in enumerate(between(FAR, ON, 5), start=2):
        wall.t = START + timedelta(minutes=minute)
        at(app, headers, share, wall, here)
    wall.t += 5 * SECOND
    return share


def between(start: Point, end: Point, steps: int) -> list[Point]:
    """From past `start` to `end` in `steps` even steps, `end` the last."""
    return [
        (
            start[0] + (end[0] - start[0]) * step / steps,
            start[1] + (end[1] - start[1]) * step / steps,
        )
        for step in range(1, steps + 1)
    ]


def block(app: TestClient, who: Headers, whom: Headers) -> None:
    answer = app.put(f"/users/{public_id(app, whom)}/block", headers=who)
    assert answer.status_code == 204, answer.text


# --- The examples of the contract ---


def test_the_examples_are_of_the_contract() -> None:
    LiveMapPrefRequestBody.model_validate(fixture("live-map-pref-request.json"))
    LiveMapPrefBody.model_validate(fixture("live-map-pref.json"))
    share = fixture("live-map-share-request.json")
    assert LiveMapShareRequestBody.model_validate(share).made_for_map is True
    assert LiveMapShareRequestBody().made_for_map is False
    body = LiveMapBody.model_validate(fixture("live-map.json"))
    stranger = next(d for d in body.dots if not d.exact)
    assert stranger.share_id is None
    assert (stranger.lat, stranger.lon) == cell_centre(stranger.lat, stranger.lon)


# --- The cells ---


@pytest.mark.parametrize("lat", [0.0005, -33.9, 46.067, 69.7])
def test_a_cell_is_five_hundred_metres_at_every_latitude(lat: float) -> None:
    lon = 11.121
    centre = cell_centre(lat, lon)
    assert distance_m((lat, lon), centre) <= CELL_M / math.sqrt(2) + 1
    # The centre is a point of its own cell.
    assert cell_centre(*centre) == centre
    # A cell to the east is the next one, a cell's width away.
    step = CELL_M / (live_map.M_PER_DEG * math.cos(math.radians(centre[0])))
    east = cell_centre(centre[0], centre[1] + step)
    assert east != centre
    assert distance_m(centre, east) == pytest.approx(CELL_M, rel=0.01)


def test_every_point_of_a_cell_gives_the_same_centre() -> None:
    centre = cell_centre(*FAR)
    # 100 m around the centre is inside the cell.
    for d_lat, d_lon in [(0.0009, 0), (-0.0009, 0), (0, 0.0012), (0, -0.0012)]:
        assert cell_centre(centre[0] + d_lat, centre[1] + d_lon) == centre


# --- The choice ---


def test_the_map_starts_off(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client)
    assert client.get("/me/live-map", headers=ada).json() == {
        "audience": "nobody",
        "adult_confirmed": False,
    }


def test_everyone_needs_eighteen_said_once(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client)
    refused = chosen(client, ada, "everyone")
    assert refused.status_code == 422 and code(refused) == "invalid_request"
    assert client.get("/me/live-map", headers=ada).json()["audience"] == "nobody"
    assert chosen(client, ada, "followers").json() == {
        "audience": "followers",
        "adult_confirmed": False,
    }
    assert chosen(client, ada, "everyone", adult=True).json() == {
        "audience": "everyone",
        "adult_confirmed": True,
    }
    # Said once, kept: back to the followers and to everyone again.
    assert chosen(client, ada, "followers").json()["adult_confirmed"] is True
    assert chosen(client, ada, "everyone").status_code == 200


def test_an_unknown_choice_is_refused(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client)
    assert chosen(client, ada, "friends").status_code == 422
    extra = {"audience": "followers", "age": 30}
    assert client.put("/me/live-map", json=extra, headers=ada).status_code == 422


# --- On the map ---


def test_with_the_map_off_nobody_sees_it_not_even_a_follower(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = made(client, ada)
    refused = put(client, ada, share)
    assert refused.status_code == 422 and code(refused) == "invalid_request"
    at(client, ada, share, wall, HOME)
    wall.t = START + 65 * SECOND
    at(client, ada, share, wall, FAR)
    assert dots(client, bob) == []
    assert dots(client, ada) == []


def test_a_follower_sees_the_point_itself_and_opens_the_live(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
    (dot,) = dots(client, bob)
    assert (dot["lat"], dot["lon"]) == ON
    assert dot["exact"] is True and dot["mine"] is False
    assert dot["share_id"] == share
    assert dot["state"] == "live" and dot["activity"] == "running"
    assert dot["distance_m"] == 2200 and dot["duration_s"] == 600
    assert dot["person"]["public_id"] == public_id(client, ada)
    assert "heart_bpm" not in dot
    assert client.get(f"/live-shares/{share}", headers=bob).status_code == 200
    # For the followers only: a stranger sees nothing.
    assert dots(client, eve) == []
    # The owner sees itself.
    (mine,) = dots(client, ada)
    assert mine["mine"] is True and (mine["lat"], mine["lon"]) == ON


def test_a_stranger_sees_only_the_centre_of_a_cell(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, eve = signed_up(client), third(client)
    share = out(client, wall, ada, "everyone")
    (dot,) = dots(client, eve)
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)
    assert (dot["lat"], dot["lon"]) != FAR
    assert dot["exact"] is False and dot["share_id"] is None
    assert dot["person"]["public_id"] == public_id(client, ada)
    # The live itself stays closed to who does not follow.
    assert client.get(f"/live-shares/{share}", headers=eve).status_code == 404


def test_a_stranger_gets_no_numbers(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The user's choice 18 (2026-12-12): the distance and time of now
    beside a place of five minutes ago would tell a stranger how far on the
    person is. The owner and its followers keep them."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    out(client, wall, ada, "everyone")
    (far,) = dots(client, eve)
    assert far["distance_m"] is None and far["duration_s"] is None
    assert far["state"] == "live"
    for who in (ada, bob):
        (exact,) = dots(client, who)
        assert (exact["distance_m"], exact["duration_s"]) == (2200, 600)


def test_a_stranger_sees_nothing_near_where_the_share_began(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME)
    wall.t = START + 65 * SECOND
    # 300 m north of the start, a minute later.
    near = (HOME[0] + 0.0027, HOME[1])
    assert distance_m(HOME, near) < HIDDEN_START_M
    at(client, ada, share, wall, near)
    # Six minutes on, by now far away: a stranger would see that place,
    # too near the start.
    wall.t += STRANGER_DELAY + 60 * SECOND
    at(client, ada, share, wall, ON)
    assert dots(client, eve) == []
    assert len(dots(client, bob)) == 1
    # Away, a point a minute, then back near the start: hidden again, as an
    # arrival there.
    at(client, ada, share, wall, FAR)
    for here in between(FAR, ON, 5):
        wall.t += 60 * SECOND
        at(client, ada, share, wall, here)
    wall.t += 60 * SECOND
    at(client, ada, share, wall, ON)
    assert len(dots(client, eve)) == 1
    at(client, ada, share, wall, near)
    wall.t += STRANGER_DELAY + 60 * SECOND
    at(client, ada, share, wall, ON)
    assert dots(client, eve) == []


def test_a_stranger_sees_the_place_of_five_minutes_ago(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The user's choice 15 (2026-12-10)."""
    assert STRANGER_DELAY == timedelta(minutes=5)
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "everyone")
    # 07:06:10: further on. The follower sees it at once.
    wall.t = START + timedelta(minutes=6, seconds=10)
    at(client, ada, share, wall, FARTHER)
    wall.t = START + timedelta(minutes=6, seconds=20)
    (near,) = dots(client, bob)
    assert (near["lat"], near["lon"]) == FARTHER
    (slow,) = dots(client, eve)
    assert (slow["lat"], slow["lon"]) == cell_centre(*FAR)
    # Still going, a point a minute (07:07:30 to 07:11:30).
    for minute, here in enumerate(between(FARTHER, BEYOND, 6)[:5], start=7):
        wall.t = START + timedelta(minutes=minute, seconds=30)
        at(client, ada, share, wall, here)
    # 07:11:59: five minutes and more after that point, not yet a whole
    # minute past them. A stranger has the place of 07:06:00.
    wall.t = START + timedelta(minutes=11, seconds=59)
    at(client, ada, share, wall, BEYOND)
    (still,) = dots(client, eve)
    assert (still["lat"], still["lon"]) == cell_centre(*ON)
    # 07:12:00: the stranger's minute turns.
    wall.t = START + timedelta(minutes=12)
    at(client, ada, share, wall, BEYOND)
    (later,) = dots(client, eve)
    assert (later["lat"], later["lon"]) == cell_centre(*FARTHER)


def test_in_its_first_five_minutes_a_stranger_sees_nothing(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    wall.t = START + 5 * SECOND
    at(client, ada, share, wall, HOME)
    wall.t = START + 40 * SECOND
    at(client, ada, share, wall, FAR)
    assert dots(client, eve) == []
    assert len(dots(client, bob)) == 1
    # Going on, a point a minute (07:01:40 to 07:04:40).
    for minute, here in enumerate(between(FAR, ON, 5)[:4], start=1):
        wall.t = START + timedelta(minutes=minute, seconds=40)
        at(client, ada, share, wall, here)
        assert dots(client, eve) == []
    # 07:05:59: the minute that began five minutes ago began before FAR.
    wall.t = START + timedelta(minutes=5, seconds=50)
    at(client, ada, share, wall, ON)
    wall.t = START + timedelta(minutes=5, seconds=59)
    assert dots(client, eve) == []
    # 07:06:00: now it shows, where it was at 07:00:40.
    wall.t = START + timedelta(minutes=6)
    at(client, ada, share, wall, ON)
    (dot,) = dots(client, eve)
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)


def test_a_phone_with_a_slow_clock_shows_no_sooner(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The delay is counted on the server's clock: a phone a minute
    behind writes points that look a minute older than they are."""
    slow = timedelta(minutes=1)
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    # The live began before, so that its points are not from before it.
    share = made(client, ada)
    wall.t = START + slow
    began = wall.t
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME, behind=slow)
    wall.t = began + 30 * SECOND
    at(client, ada, share, wall, FAR, behind=slow)
    # Its first five minutes, by the server's clock: nothing.
    x1, x2, x3, _ = between(FAR, ON, 4)
    for seconds, here in ((60, FAR), (120, x1), (240, x2), (330, x3)):
        wall.t = began + seconds * SECOND
        at(client, ada, share, wall, here, behind=slow)
        assert dots(client, eve) == []
        assert len(dots(client, bob)) == 1
    wall.t = began + timedelta(minutes=6)
    at(client, ada, share, wall, ON, behind=slow)
    (dot,) = dots(client, eve)
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)
    # Further on: five whole minutes later for a stranger, as with a clock
    # that is right.
    wall.t = began + timedelta(minutes=6, seconds=10)
    at(client, ada, share, wall, FARTHER, behind=slow)
    for minute, here in enumerate(between(FARTHER, BEYOND, 6)[:5], start=7):
        wall.t = began + timedelta(minutes=minute, seconds=30)
        at(client, ada, share, wall, here, behind=slow)
    wall.t = began + timedelta(minutes=11, seconds=59)
    at(client, ada, share, wall, BEYOND, behind=slow)
    (still,) = dots(client, eve)
    assert (still["lat"], still["lon"]) == cell_centre(*ON)
    wall.t = began + timedelta(minutes=12)
    at(client, ada, share, wall, BEYOND, behind=slow)
    (later,) = dots(client, eve)
    assert (later["lat"], later["lon"]) == cell_centre(*FARTHER)


def test_a_clock_put_right_shows_nothing_newer_to_a_stranger(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """A phone ten minutes behind, put right halfway (migration 0121): its
    points of a minute ago look ten minutes old by its clock. A stranger
    still gets the place of five minutes ago by the server's, as only points
    that reached the server that long ago count. Who follows sees every
    point at once."""
    late = timedelta(minutes=10)
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    # The live began before, so that its points are not from before it.
    share = made(client, ada)
    wall.t = START + late
    began = wall.t
    assert put(client, ada, share).status_code == 204
    # Cycling, 300 m a minute; the clock is put right at 07:18.
    track = northwards(300.0, 14)
    for minute, here in enumerate(track):
        wall.t = began + timedelta(minutes=minute)
        at(client, ada, share, wall, here, behind=late if minute < 8 else timedelta(0))
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here
        seen = [(dot["lat"], dot["lon"]) for dot in dots(client, eve)]
        if minute < 8:
            # Ten minutes behind looks still: nothing.
            assert seen == []
        else:
            # Never a place newer than five minutes, though the points of
            # minutes 4 to 7 are stamped before then.
            assert seen == [cell_centre(*track[minute - 5])]


def test_a_clock_that_jumps_ahead_lets_nothing_newer_through(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The correction for the phone's clock only ever goes back: points
    stamped ahead of the server must not bring the earlier ones forward.
    And points stamped more than LIVE_CLOCK_AHEAD ahead are kept at the
    server's time."""
    ahead = -timedelta(minutes=10)
    ada, eve = signed_up(client), third(client)
    share = out(client, wall, ada, "everyone")
    # 07:06:05, the clock still right: at FARTHER, seconds ago.
    at(client, ada, share, wall, FARTHER)
    # 07:06:10: the phone's clock jumps ten minutes ahead.
    wall.t = START + timedelta(minutes=6, seconds=10)
    there: Point = (FARTHER[0] + 0.02, FARTHER[1])
    at(client, ada, share, wall, there, behind=ahead)
    (dot,) = dots(client, eve)
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)
    # Going on by car, a point a minute, the clock still ten minutes ahead:
    # each point is kept at the server's time (LIVE_CLOCK_AHEAD).
    way = [(there[0] + 0.005 * k, there[1]) for k in range(1, 7)]
    for minute, here in enumerate(way, start=7):
        wall.t = START + timedelta(minutes=minute)
        at(client, ada, share, wall, here, behind=ahead)
    # 07:12:00: a stranger has the place of 07:07:00 by the server's clock
    # (the point stamped 07:17:00), never one taken later.
    (later,) = dots(client, eve)
    assert (later["lat"], later["lon"]) == cell_centre(*way[0])


def test_a_share_gone_silent_never_plays_its_last_five_minutes(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """One way, from HOME to FARTHER in ten minutes, a point every 30 s;
    at the door the phone goes silent with no «finished» (battery, no
    signal, the app closed). A stranger never gets a place later than the
    one of five minutes before the last point, until the share is stale."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    steps = 20
    track = [
        (HOME[0] + (FARTHER[0] - HOME[0]) * step / steps, HOME[1])
        for step in range(steps + 1)
    ]
    for step, here in enumerate(track):
        wall.t = START + 30 * step * SECOND
        at(client, ada, share, wall, here)
    # 07:10:00 was the last word. Where it was at 07:05:00:
    last_shown = cell_centre(*track[10])
    assert last_shown != cell_centre(*track[-1])
    for half_minutes in range(21, 40):
        wall.t = START + 30 * half_minutes * SECOND
        (dot,) = dots(client, eve)
        assert (dot["lat"], dot["lon"]) == last_shown
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == track[-1]
    # Ten minutes of silence, to the second (07:20:00): off the map, for
    # everybody.
    for half_minutes in (40, 41, 42, 50):
        wall.t = START + 30 * half_minutes * SECOND
        assert dots(client, eve) == []
        assert dots(client, bob) == []


def northwards(step_m: float, steps: int) -> list[Point]:
    """From HOME due north, a point every `step_m` metres."""
    return [(HOME[0] + step_m * step / 111_320.0, HOME[1]) for step in range(steps + 1)]


def test_who_stands_still_is_not_shown_to_a_stranger(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The user's choice 17 (2026-12-12): no dot for a stranger while the
    place it would get is within HIDDEN_NOW_M of where the person is now.
    Somebody who stops, the recording still on and the points still
    coming, goes off the strangers' map five minutes later."""
    assert HIDDEN_NOW_M == 500.0
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "everyone")
    # At ON since 07:06:00, a point a minute.
    for minute in range(7, 16):
        wall.t = START + timedelta(minutes=minute)
        at(client, ada, share, wall, ON)
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == ON
        seen = dots(client, eve)
        if minute < 9:
            # What a stranger gets is still on the way, 660 m and more
            # behind.
            way_in = between(FAR, ON, 5)[minute - 7]
            assert [(dot["lat"], dot["lon"]) for dot in seen] == [cell_centre(*way_in)]
        else:
            # From 07:09:00 it is within 500 m of ON, then ON itself:
            # nothing.
            assert seen == []
    # Going on again, fast (the user's choice 19, 2026-12-12): the place of
    # five minutes ago is still the stop, by now far behind. It is not
    # shown: five minutes before that the person was there already.
    way = [(BEYOND[0] + 0.02 * minute, BEYOND[1]) for minute in range(6)]
    for minute, here in enumerate(way):
        wall.t = START + timedelta(minutes=16 + minute)
        at(client, ada, share, wall, here)
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here
        seen = [(dot["lat"], dot["lon"]) for dot in dots(client, eve)]
        # Back on the map five minutes after leaving, at the first place
        # past the stop.
        assert seen == ([] if minute < 5 else [cell_centre(*way[minute - 5])])


def test_who_walks_is_not_shown_to_a_stranger(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """At 4.5 km/h the place of five minutes ago is never 500 m behind: no
    dot for a stranger, on the way, at the arrival or after it. Who follows
    sees every point."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    # A point a minute, 75 m on.
    track = northwards(75.0, 14)
    assert distance_m(track[0], track[6]) < HIDDEN_NOW_M
    # Fourteen minutes of walk, then eight at the arrival, recording on.
    for step in range(23):
        here = track[min(step, 14)]
        wall.t = START + 60 * step * SECOND
        at(client, ada, share, wall, here)
        assert dots(client, eve) == []
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here


def test_a_stranger_never_gets_a_place_near_where_a_runner_stops(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """At 9 km/h, two kilometres one way, then eight minutes at the arrival
    with the recording on. A stranger gets the cell of the point of five
    minutes ago only while that point is 500 m and more from where the
    runner is now: never one nearer to the arrival."""
    ada, eve = signed_up(client), third(client)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    # A point a minute, 150 m on.
    track = northwards(150.0, 14)
    arrival = track[14]
    shown = []
    for step in range(23):
        here = track[min(step, 14)]
        wall.t = START + 60 * step * SECOND
        at(client, ada, share, wall, here)
        # The point a stranger's view stands on: the one of five minutes ago.
        was = track[min(step - 5, 14)] if step >= 5 else None
        seen = [(dot["lat"], dot["lon"]) for dot in dots(client, eve)]
        if seen == []:
            continue
        assert was is not None and seen == [cell_centre(*was)]
        # Neither the place nor the dot is near the arrival, or the start.
        for place in (was, seen[0]):
            assert distance_m(place, here) >= HIDDEN_NOW_M
            assert distance_m(place, arrival) >= HIDDEN_NOW_M
            assert distance_m(place, track[0]) >= HIDDEN_START_M
        shown.append(step)
    # On the strangers' map on the way (from 600 m after the start), and
    # off it for good two minutes after stopping at 07:14.
    assert shown == [9, 10, 11, 12, 13, 14, 15]


@pytest.mark.parametrize(
    ("arriving_m", "stop_at"),
    [
        # Running in at 9 km/h, 1.5 km from the start.
        (150.0, 10),
        # Cycling in at 25 km/h, 2.5 km from the start.
        (417.0, 6),
    ],
    ids=["runner", "cyclist"],
)
def test_a_short_stop_left_fast_never_shows(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    arriving_m: float,
    stop_at: int,
) -> None:
    """The user's choice 20 (2026-12-12): a stop of four minutes, then away
    by car at 60 km/h. The two looks of choice 19 are five minutes apart and
    both fall outside it, so its cell used to show to a stranger for up to
    two minutes (running in) or four (cycling in) after leaving. The place
    of a minute before or after is now looked at too: it never shows."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    way = northwards(arriving_m, stop_at)
    stop = way[-1]
    path = way + [stop] * 4 + [(stop[0] + 0.009 * k, stop[1]) for k in range(1, 7)]
    at_the_stop: list[int] = []
    on_the_way: list[int] = []
    for step, here in enumerate(path):
        wall.t = START + 60 * step * SECOND
        at(client, ada, share, wall, here)
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here
        seen = [(dot["lat"], dot["lon"]) for dot in dots(client, eve)]
        if seen == [cell_centre(*stop)]:
            at_the_stop.append(step)
        elif seen:
            on_the_way.append(step)
    assert at_the_stop == []
    # Not a map that shows nothing: on the way in and out, it shows.
    assert on_the_way


def driven(stop_s: int) -> list[tuple[int, Point]]:
    """By car at 60 km/h due north of HOME, a point every 15 s while moving
    and none while still (seconds after START, place): a stop of `stop_s`
    seconds 10.25 km on, from 07:10:15."""
    arrival = 615
    track = []
    for t in range(0, 1201 + stop_s, 15):
        if t <= arrival:
            track.append((t, (HOME[0] + 1000.0 * t / 60 / 111_320.0, HOME[1])))
        elif t >= arrival + stop_s + 15:
            moved = 1000.0 * (t - stop_s) / 60
            track.append((t, (HOME[0] + moved / 111_320.0, HOME[1])))
    return track


def sent_together(
    app: TestClient, headers: Headers, share: str, points: list[tuple[int, Point]]
) -> None:
    """One update with several points, each at its own second after START."""
    body = {
        "points": [
            {"lat": p[0], "lon": p[1], "at": (START + t * SECOND).isoformat()}
            for t, p in points
        ],
        "stats": {"distance_m": 2200, "duration_s": 600, "heart_bpm": 140},
        "state": "live",
    }
    answer = app.post(f"/me/live-shares/{share}/updates", json=body, headers=headers)
    assert answer.status_code == 200, answer.text


@pytest.mark.parametrize(
    ("stop_s", "at_the_stop", "shown"),
    [
        (60, [15, 16], [13, 14, 15, 16, 17, 18, 19]),
        (120, [15], [13, 14, 15, 18, 19]),
    ],
    ids=["one-minute", "two-minutes"],
)
def test_the_shortest_stops_by_car(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    stop_s: int,
    at_the_stop: list[int],
    shown: list[int],
) -> None:
    """The edge of the user's choice 20, pinned as it is (docs/API.md, «La
    mappa Live»): by car in and out, a stop of D minutes still shows when
    D < 2 - 100/v_in - 100/v_out, 1.8 minutes. One minute: at 07:16 a
    stranger gets the stop itself, for that minute. Two minutes: never, and
    a gap of two minutes. At 07:15 the place a stranger gets is 250 m
    before the stop, in its cell: the dot next to the gap, a switch-on
    condition of LIVE_MAP_ON (TASK-592)."""
    ada, eve = signed_up(client), third(client)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    track = driven(stop_s)
    stop = next(place for t, place in track if t == 615)
    # The first eight minutes in one update, then one a minute. A stranger
    # gets only points that reached the server five minutes before.
    wall.t = START + timedelta(minutes=8)
    sent_together(client, ada, share, [p for p in track if p[0] <= 480])
    seen_stop, seen = [], []
    for minute in range(9, 20):
        wall.t = START + timedelta(minutes=minute)
        sent_together(
            client,
            ada,
            share,
            [p for p in track if (minute - 1) * 60 < p[0] <= minute * 60],
        )
        if minute < 13:
            continue
        places = [(dot["lat"], dot["lon"]) for dot in dots(client, eve)]
        if places:
            seen.append(minute)
        if places == [cell_centre(*stop)]:
            seen_stop.append(minute)
    assert seen_stop == at_the_stop
    assert seen == shown


def test_a_minute_slower_than_six_km_h_blinks_off_for_strangers(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The price of the user's choice 20: a runner at 9 km/h who goes at
    3.6 km/h for one minute (a steep turn) is hidden from strangers while
    the place they get is that minute's, five minutes later; before and
    after, shown. Who follows sees every point."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    # 150 m a minute, but 60 m in the minute from 07:08 to 07:09.
    run = [150.0 * minute for minute in range(9)]
    run += [run[-1] + 60.0 + 150.0 * minute for minute in range(13)]
    track = [(HOME[0] + metres / 111_320.0, HOME[1]) for metres in run]
    shown = []
    for step, here in enumerate(track):
        wall.t = START + 60 * step * SECOND
        at(client, ada, share, wall, here)
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here
        if dots(client, eve):
            shown.append(step)
    # Hidden while the stranger's place is at 07:08 or 07:09 (five minutes
    # later), shown just before and from then on.
    assert [step for step in range(12, 16) if step in shown] == [12, 15]
    assert set(range(15, len(track))) <= set(shown)


def test_the_cell_shown_is_never_near_where_the_share_began(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The start rule holds for the dot too: here the place of five minutes
    ago is 590 m from the start, but in the same cell, whose centre is
    under 500 m from it."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    centre = cell_centre(*HOME)
    north = 210.0 / 111_320.0
    east = north / math.cos(math.radians(centre[0]))
    began: Point = (centre[0] - north, centre[1] - east)
    was: Point = (centre[0] + north, centre[1] + east)
    assert cell_centre(*began) == cell_centre(*was) == centre
    assert distance_m(began, was) >= HIDDEN_START_M
    assert distance_m(began, centre) < HIDDEN_START_M
    at(client, ada, share, wall, began)
    wall.t = START + 30 * SECOND
    at(client, ada, share, wall, was)
    wall.t = START + 90 * SECOND
    at(client, ada, share, wall, ON)
    # On to BEYOND, a point a minute.
    for here in between(ON, BEYOND, 4)[:3]:
        wall.t += 60 * SECOND
        at(client, ada, share, wall, here)
    # 07:06: a stranger's place is `was`, far from now (BEYOND), and from
    # five minutes before (the start, 590 m): only its cell's centre hides it.
    wall.t = START + timedelta(minutes=6)
    at(client, ada, share, wall, BEYOND)
    assert dots(client, eve) == []
    (exact,) = dots(client, bob)
    assert (exact["lat"], exact["lon"]) == BEYOND
    # 07:07: the place is ON, kilometres away: shown.
    wall.t = START + timedelta(minutes=7)
    at(client, ada, share, wall, BEYOND)
    (dot,) = dots(client, eve)
    assert (dot["lat"], dot["lon"]) == cell_centre(*ON)


def test_a_pause_is_not_shown_to_a_stranger(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """In a pause the phone sends updates without a point: the place of
    five minutes before the last point would stay on the map for the whole
    stop, a few minutes of travel before it. A stranger sees nothing; who
    follows sees the pause."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "everyone")
    wall.t = START + timedelta(minutes=8)
    at(client, ada, share, wall, FARTHER)
    assert len(dots(client, eve)) == 1
    for minutes in (9, 10, 11, 12, 13, 14):
        wall.t = START + timedelta(minutes=minutes)
        at(client, ada, share, wall, None, state="paused")
        assert dots(client, eve) == []
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == FARTHER
        assert exact["state"] == "paused"


@pytest.mark.parametrize("state", ["live", "paused"])
def test_a_runner_who_stops_and_sends_no_more_points_goes_off_the_strangers_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    state: str,
) -> None:
    """At 9 km/h, two kilometres one way, then eight minutes at the arrival:
    the app sends no point while paused, and none while the phone has not
    moved five metres. Without a rule the place of 07:09, 750 m before the
    arrival, would stay on the strangers' map for as long as the stop."""
    assert STILL_AFTER == timedelta(minutes=2)
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    track = northwards(150.0, 14)
    for step in range(15):
        wall.t = START + 60 * step * SECOND
        at(client, ada, share, wall, track[step])
    assert [(dot["lat"], dot["lon"]) for dot in dots(client, eve)] == [
        cell_centre(*track[9])
    ]
    shown = []
    for step in range(15, 23):
        wall.t = START + 60 * step * SECOND
        at(client, ada, share, wall, None, state=state)
        if dots(client, eve):
            shown.append(step)
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == track[14]
    # A pause hides at once; without one, a minute of updates with no point
    # is not yet a stop, two are.
    assert shown == ([15] if state == "live" else [])


def test_a_phone_far_behind_is_not_shown_to_a_stranger(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """How old the latest point is, is read from the phone's clock against
    the server's: a phone STILL_AFTER and more behind looks still. It is
    hidden from strangers, never shown sooner."""
    slow = timedelta(minutes=10)
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    wall.t = START + slow
    began = wall.t
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME, behind=slow)
    for minutes, here in ((1, FAR), (4, ON), (6, ON), (7, FARTHER), (12, BEYOND)):
        wall.t = began + timedelta(minutes=minutes)
        at(client, ada, share, wall, here, behind=slow)
        assert dots(client, eve) == []
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here


def test_the_cell_shown_is_never_the_one_the_person_is_in(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The dot is the centre of a cell, up to 354 m from the place of five
    minutes ago: 500 m are kept from the dot too. Here that place and the
    person are 590 m apart, in opposite corners of one cell."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    centre = cell_centre(*ON)
    north = 210.0 / 111_320.0
    east = north / math.cos(math.radians(centre[0]))
    was: Point = (centre[0] - north, centre[1] - east)
    now: Point = (centre[0] + north, centre[1] + east)
    assert cell_centre(*was) == cell_centre(*now) == centre
    assert distance_m(was, now) >= HIDDEN_NOW_M
    assert distance_m(centre, now) < HIDDEN_NOW_M
    at(client, ada, share, wall, HOME)
    wall.t = START + 30 * SECOND
    at(client, ada, share, wall, was)
    # On to `now`, a point a minute, 119 m apart: more than a slow minute.
    for minute, here in enumerate(between(was, now, 5), start=2):
        wall.t = START + timedelta(minutes=minute)
        at(client, ada, share, wall, here)
    assert dots(client, eve) == []
    (exact,) = dots(client, bob)
    assert (exact["lat"], exact["lon"]) == now
    # A kilometre and more away, the cell shows.
    wall.t = START + timedelta(minutes=6, seconds=30)
    at(client, ada, share, wall, BEYOND)
    (dot,) = dots(client, eve)
    assert (dot["lat"], dot["lon"]) == centre


def test_an_activity_shorter_than_five_minutes_never_shows_to_a_stranger(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, HOME)
    wall.t = START + 60 * SECOND
    at(client, ada, share, wall, FAR)
    assert len(dots(client, bob)) == 1
    wall.t = START + 4 * 60 * SECOND
    at(client, ada, share, wall, FARTHER, state="finished")
    # Not while it went on, and not once its five minutes have passed.
    for minutes in (4, 5, 6, 7, 10):
        wall.t = START + timedelta(minutes=minutes, seconds=1)
        assert dots(client, eve) == []


def test_a_stranger_never_sees_where_an_activity_ends(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """One way, from HOME to FARTHER in ten minutes, a point every 30 s:
    what a stranger sees is always five minutes behind, the last stretch
    and the arrival never show, and at the end it is gone at once."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    steps = 20
    track = [
        (HOME[0] + (FARTHER[0] - HOME[0]) * step / steps, HOME[1])
        for step in range(steps + 1)
    ]
    # 4.4 km in ten minutes: five minutes are 2.2 km of it.
    behind = distance_m(HOME, FARTHER) / 2
    shown: list[Point] = []
    for step, here in enumerate(track):
        wall.t = START + 30 * step * SECOND
        at(client, ada, share, wall, here)
        (exact,) = dots(client, bob)
        assert (exact["lat"], exact["lon"]) == here
        for dot in dots(client, eve):
            seen = (dot["lat"], dot["lon"])
            shown.append(seen)
            # The centre of the cell of a point taken five minutes ago or
            # earlier: never nearer to where it is now than that.
            old = track[: max(0, step - 9)]
            assert seen in [cell_centre(*before) for before in old]
            assert distance_m(seen, here) > behind - CELL_M
    # It did show on the way, and never the arrival.
    assert shown
    assert cell_centre(*FARTHER) not in shown
    assert all(distance_m(seen, FARTHER) > behind - CELL_M for seen in shown)
    # The end: gone at once, and the last five minutes never come out later.
    wall.t = START + timedelta(minutes=10, seconds=20)
    at(client, ada, share, wall, FARTHER, state="finished")
    assert dots(client, bob) == []
    for minutes in (10, 11, 15, 16, 17):
        wall.t = START + timedelta(minutes=minutes, seconds=30)
        assert dots(client, eve) == []


# --- Kept apart, and what changes during the activity ---


def test_never_across_a_block_either_way(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    out(client, wall, ada, "everyone")
    assert len(dots(client, bob)) == 1 and len(dots(client, eve)) == 1
    block(client, ada, eve)
    assert dots(client, eve) == []
    block(client, bob, ada)
    assert dots(client, bob) == []


def test_a_hidden_account_is_on_nobodys_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, eve = signed_up(client), third(client)
    out(client, wall, ada, "everyone")
    assert len(dots(client, eve)) == 1
    with database.connect() as conn:
        conn.execute(
            "UPDATE users SET hidden_at = %s WHERE public_id = %s",
            (wall.t, public_id(client, ada)),
        )
    assert dots(client, eve) == []
    assert len(dots(client, ada)) == 1


def test_a_follow_taken_back_takes_the_point_away(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    out(client, wall, ada, "everyone")
    assert dots(client, bob)[0]["exact"] is True
    gone = client.delete(f"/users/{public_id(client, ada)}/follow", headers=bob)
    assert gone.status_code == 204
    (dot,) = dots(client, bob)
    assert dot["exact"] is False and dot["share_id"] is None
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)
    # For the followers only, nothing is left.
    assert chosen(client, ada, "followers").status_code == 200
    assert dots(client, bob) == []


def test_who_follows_after_the_start_sees_it_as_anybody_else(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The user's choice 16 (2026-12-12): a live is for the followers of
    before it began. Who follows once it is going gets the stranger's view
    for everyone, and nothing when it is for the followers; the next one is
    theirs."""
    ada, bob = signed_up(client), other(client)
    first = out(client, wall, ada, "everyone")
    follows(client, bob, ada)
    (dot,) = dots(client, bob)
    assert dot["exact"] is False and dot["share_id"] is None
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)
    assert chosen(client, ada, "followers").status_code == 200
    assert dots(client, bob) == []
    # The next live began after the follow: bob is one of its followers.
    at(client, ada, first, wall, ON, state="finished")
    wall.t = START + timedelta(hours=1)
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    at(client, ada, share, wall, ON)
    (exact,) = [dot for dot in dots(client, bob) if dot["share_id"] == share]
    assert exact["exact"] is True
    assert (exact["lat"], exact["lon"]) == ON


def test_turned_off_it_is_off_the_map_at_once(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    # Ada's own, with a link: «Nobody» does not end it. The one the app made
    # for the map ends (test_live_map_nobody.py).
    share = out(client, wall, ada, "followers", link=True)
    assert len(dots(client, bob)) == 1
    assert chosen(client, ada, "nobody").status_code == 200
    assert dots(client, bob) == [] and dots(client, ada) == []
    with database.connect() as conn:
        assert conn.execute("SELECT 1 FROM live_map_shares").fetchone() is None
    # Turned on again, the share is not back by itself.
    assert chosen(client, ada, "followers").status_code == 200
    assert dots(client, bob) == []
    assert put(client, ada, share).status_code == 204
    assert len(dots(client, bob)) == 1


def test_one_activity_can_stay_off_the_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
    path = f"/me/live-shares/{share}/map"
    assert client.delete(path, headers=ada).status_code == 204
    assert client.delete(path, headers=ada).status_code == 204
    assert dots(client, bob) == []
    # The share itself goes on.
    assert client.get(f"/live-shares/{share}", headers=bob).status_code == 200
    assert put(client, ada, share).status_code == 204
    assert put(client, ada, share).status_code == 204
    assert len(dots(client, bob)) == 1


# --- The end ---


def test_finished_stopped_or_silent_it_leaves_the_map(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
    at(client, ada, share, wall, FAR, state="paused")
    assert dots(client, bob)[0]["state"] == "paused"
    # Ten minutes without a word from the phone.
    wall.t += timedelta(minutes=10, seconds=1)
    assert dots(client, bob) == []
    at(client, ada, share, wall, FAR)
    assert len(dots(client, bob)) == 1
    at(client, ada, share, wall, FARTHER, state="finished")
    assert dots(client, bob) == []
    # A new one, stopped.
    again = made(client, ada)
    assert put(client, ada, again).status_code == 204
    at(client, ada, again, wall, FAR)
    assert len(dots(client, bob)) == 1
    assert client.delete(f"/me/live-shares/{again}", headers=ada).status_code == 204
    assert dots(client, bob) == []


def test_only_ones_own_share_and_only_while_it_goes_on(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    assert chosen(client, ada, "followers").status_code == 200
    assert chosen(client, bob, "followers").status_code == 200
    share = made(client, ada)
    assert put(client, bob, share).status_code == 404
    assert put(client, ada, "not-an-id").status_code == 404
    assert client.delete(f"/me/live-shares/{share}/map", headers=bob).status_code == 404
    at(client, ada, share, wall, HOME, state="finished")
    assert put(client, ada, share).status_code == 410


def test_gone_with_the_account(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client)
    out(client, wall, ada, "everyone")
    assert client.delete("/me", headers=ada).status_code == 204
    with database.connect() as conn:
        assert conn.execute("SELECT 1 FROM live_map_prefs").fetchone() is None
        assert conn.execute("SELECT 1 FROM live_map_shares").fetchone() is None


# --- The box ---


def test_only_what_is_in_the_box(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    out(client, wall, ada, "everyone")
    around = {"south": 46.0, "west": 11.0, "north": 46.2, "east": 11.3}
    assert len(dots(client, bob, **around)) == 1
    assert dots(client, bob, south=47.0, north=48.0) == []
    assert dots(client, bob, **{**around, "west": 12.0, "east": 13.0}) == []
    # Across the 180th meridian: from 170° east to 170° west, not here.
    assert dots(client, bob, west=170.0, east=-170.0) == []
    assert len(dots(client, bob, west=170.0, east=12.0)) == 1
    # A stranger's dot is in the box when its centre is, not the point.
    centre = cell_centre(*FAR)
    assert centre[0] < FAR[0]
    just_above = {**around, "south": (centre[0] + FAR[0]) / 2}
    assert dots(client, eve, **just_above) == []
    assert len(dots(client, bob, **just_above)) == 1


def test_the_box_tells_a_stranger_nothing_of_where_somebody_is_now(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The box is matched against the place the viewer gets: a stranger
    finds the dot around where the person was five minutes ago, whatever
    the box says of where it is now; a follower around where it is."""
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "everyone")
    # Now eleven kilometres north of the start, far from FAR.
    now: Point = (HOME[0] + 0.1, HOME[1])
    at(client, ada, share, wall, now)
    wall.t += 10 * SECOND
    was = {"south": FAR[0] - 0.008, "west": 11.0, "north": FAR[0] + 0.008, "east": 11.3}
    assert not was["south"] - 0.02 <= now[0] <= was["north"] + 0.02
    is_now = {**was, "south": now[0] - 0.008, "north": now[0] + 0.008}
    (dot,) = dots(client, eve, **was)
    assert (dot["lat"], dot["lon"]) == cell_centre(*FAR)
    assert dots(client, eve, **is_now) == []
    # However small the box around the cell shown, the dot stays in it.
    centre = cell_centre(*FAR)
    tight = {
        "south": centre[0] - 0.001,
        "north": centre[0] + 0.001,
        "west": centre[1] - 0.001,
        "east": centre[1] + 0.001,
    }
    assert len(dots(client, eve, **tight)) == 1
    # Who follows: where it is.
    assert dots(client, bob, **was) == []
    (exact,) = dots(client, bob, **is_now)
    assert (exact["lat"], exact["lon"]) == now


def test_a_box_upside_down_is_refused(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client)
    for box in ({"south": 46.0, "north": 46.0}, {"south": 47.0, "north": 46.0}):
        answer = client.get("/live-map", params={**WORLD, **box}, headers=ada)
        assert answer.status_code == 422, box
    outside = client.get("/live-map", params={**WORLD, "north": 91}, headers=ada)
    assert outside.status_code == 422
    assert client.get("/live-map", headers=ada).status_code == 422


def test_more_than_one_answer_holds(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, eve, ada)
    out(client, wall, ada, "followers")
    wall.t = START
    out(client, wall, bob, "everyone")
    monkeypatch.setattr(live_map, "MAX_DOTS", 1)
    answer = client.get("/live-map", params=WORLD, headers=eve).json()
    assert answer["more"] is True
    # The one followed comes first.
    (first,) = answer["dots"]
    assert first["exact"] is True


# --- Who may ask, and how often ---


def test_the_map_needs_an_account(client: TestClient) -> None:  # noqa: F811
    assert client.get("/live-map", params=WORLD).status_code == 401
    assert client.get("/me/live-map").status_code == 401
    assert client.put("/me/live-map", json={"audience": "nobody"}).status_code == 401
    assert client.put("/me/live-shares/x/map").status_code == 401
    assert client.delete("/me/live-shares/x/map").status_code == 401


def test_too_many_requests_wait(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client)
    client.app.state.live_map_limiter = RateLimiter(2)  # type: ignore[attr-defined]
    for _ in range(2):
        assert client.get("/live-map", params=WORLD, headers=ada).status_code == 200
    refused = client.get("/live-map", params=WORLD, headers=ada)
    assert refused.status_code == 429 and code(refused) == "too_many_requests"
    assert int(refused.headers["Retry-After"]) >= 1
