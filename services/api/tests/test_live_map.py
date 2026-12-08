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
    HIDDEN_START_M,
    LiveMapBody,
    LiveMapPrefBody,
    LiveMapPrefRequestBody,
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


def put(app: TestClient, headers: Headers, share: str) -> Any:
    return app.put(f"/me/live-shares/{share}/map", headers=headers)


def at(
    app: TestClient,
    headers: Headers,
    share: str,
    wall: WallClock,  # noqa: F811
    where: Point,
    state: str = "live",
) -> Any:
    """The phone sends the point it took now."""
    body = {
        "points": [{"lat": where[0], "lon": where[1], "at": wall.t.isoformat()}],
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
) -> str:
    """`headers` chose `audience`, started at HOME and is now at FAR, a
    minute and more later: a share on the map that shows to who may see."""
    assert chosen(app, headers, audience, adult=True).status_code == 200
    share = made(app, headers)
    assert put(app, headers, share).status_code == 204
    at(app, headers, share, wall, HOME)
    wall.t = START + 30 * SECOND
    at(app, headers, share, wall, FAR)
    wall.t = START + 65 * SECOND
    return share


def block(app: TestClient, who: Headers, whom: Headers) -> None:
    answer = app.put(f"/users/{public_id(app, whom)}/block", headers=who)
    assert answer.status_code == 204, answer.text


# --- The examples of the contract ---


def test_the_examples_are_of_the_contract() -> None:
    LiveMapPrefRequestBody.model_validate(fixture("live-map-pref-request.json"))
    LiveMapPrefBody.model_validate(fixture("live-map-pref.json"))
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
    assert (dot["lat"], dot["lon"]) == FAR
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
    assert mine["mine"] is True and (mine["lat"], mine["lon"]) == FAR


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
    wall.t = START + 125 * SECOND
    assert dots(client, eve) == []
    assert len(dots(client, bob)) == 1
    # Away, then back near the start: hidden again, as an arrival there.
    at(client, ada, share, wall, FAR)
    wall.t = START + 185 * SECOND
    assert len(dots(client, eve)) == 1
    at(client, ada, share, wall, near)
    wall.t = START + 245 * SECOND
    assert dots(client, eve) == []


def test_a_stranger_sees_the_place_of_the_start_of_the_minute(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob, eve = signed_up(client), other(client), third(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "everyone")
    # 07:01:10: further on. The follower sees it at once.
    wall.t = START + 70 * SECOND
    at(client, ada, share, wall, FARTHER)
    wall.t = START + 80 * SECOND
    (near,) = dots(client, bob)
    assert (near["lat"], near["lon"]) == FARTHER
    (slow,) = dots(client, eve)
    assert (slow["lat"], slow["lon"]) == cell_centre(*FAR)
    # 07:02:00: the stranger's minute turns.
    wall.t = START + 120 * SECOND
    (later,) = dots(client, eve)
    assert (later["lat"], later["lon"]) == cell_centre(*FARTHER)


def test_before_the_first_minute_a_stranger_sees_nothing(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, eve = signed_up(client), third(client)
    assert chosen(client, ada, "everyone", adult=True).status_code == 200
    share = made(client, ada)
    assert put(client, ada, share).status_code == 204
    wall.t = START + 5 * SECOND
    at(client, ada, share, wall, FAR)
    wall.t = START + 20 * SECOND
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


def test_turned_off_it_is_off_the_map_at_once(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client), other(client)
    follows(client, bob, ada)
    share = out(client, wall, ada, "followers")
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
