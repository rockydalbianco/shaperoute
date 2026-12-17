"""The group shapes in a real PostgreSQL, with Expo faked (TASK-602 part A,
ADR-0468): a member starts a shape from a route; the members, and only
they, see it; each takes a free piece, one at a time; a run of the holder
that covers its piece draws it, and the last piece finishes the shape; the
pushes, not to who muted the group but to who took part; no track, time or
place of anyone's run in any answer; cancelling; leaving the group; the
clock of «1 day left». One test for each rule.
"""

from __future__ import annotations

import json
import math
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.geo import haversine_m
from route_engine.network import FileSource
from test_group_outings import group_of, member_of
from test_group_runs import (
    DAY,
    FIXTURES,
    HOUR,
    NOW,
    Headers,
    WallClock,
    block,
    phone,
    pushes,
    rows,
    sending,
    signed_up,
)
from test_push import FAST_HASHER, FakeExpo

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.group_shape_rules import pieces_of
from shaperoute_api.group_shapes import (
    HAS_SHAPE,
    HOLDING_ALREADY,
    NO_SHAPE,
    NOT_YOUR_PIECE,
    PEN_UP,
    PIECE_DONE,
    PIECE_TAKEN,
    RUN_OTHER_SPORT,
    RUN_OUTSIDE,
    RUN_USED,
    STARTED_BY_ACCOUNT,
    STARTED_IN_GROUP,
    STARTED_WINDOW,
    TOO_MANY_PIECES,
    TOO_MANY_STARTED,
    GroupShapeBody,
    GroupShapeRequestBody,
    GroupShapesBody,
    PieceRunBody,
    PieceRunRequestBody,
    ShapeClock,
)
from shaperoute_api.push import OWN_KINDS, TEXTS, PushEvent, data_of, text_of


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


REQUEST = _load("group-shape-request.json")
LOOP = [(lat, lon) for lat, lon in REQUEST["points"]]


@pytest.fixture
def wall() -> WallClock:
    return WallClock()


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


@pytest.fixture
def expo() -> FakeExpo:
    return FakeExpo()


@pytest.fixture
def client(database: Database, expo: FakeExpo, wall: WallClock) -> TestClient:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    app.state.pusher = sending(database, expo)
    return TestClient(app)


# --- Helpers ---


def three(client: TestClient) -> tuple[Headers, Headers, Headers, str]:
    """ada the admin, bob and cyd members of a group; each with a phone."""
    ada = signed_up(client, "ada", push=True)
    bob = signed_up(client, "bob", push=True)
    cyd = signed_up(client, "cyd", push=True)
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bob)
    member_of(client, ada, group_id, cyd)
    return ada, bob, cyd, group_id


def create(client: TestClient, headers: Headers, group_id: str, **changes: Any) -> Any:
    return client.post(
        f"/groups/{group_id}/shapes", json={**REQUEST, **changes}, headers=headers
    )


def started(
    client: TestClient, headers: Headers, group_id: str, **changes: Any
) -> dict[str, Any]:
    answer = create(client, headers, group_id, **changes)
    assert answer.status_code == 201, answer.text
    return dict(answer.json())


def take(client: TestClient, headers: Headers, shape_id: str, n: int) -> Any:
    return client.put(f"/group-shapes/{shape_id}/pieces/{n}", headers=headers)


def taken(client: TestClient, headers: Headers, shape_id: str, n: int) -> Any:
    answer = take(client, headers, shape_id, n)
    assert answer.status_code == 200, answer.text
    return answer.json()


def detail(client: TestClient, headers: Headers, shape_id: str) -> Any:
    return client.get(f"/group-shapes/{shape_id}", headers=headers)


def states(shape: dict[str, Any]) -> list[tuple[str, str | None]]:
    return [
        (p["state"], None if p["person"] is None else p["person"]["username"])
        for p in shape["pieces"]
    ]


def track_along(
    line: list[tuple[float, float]], start_s: float, step_m: float = 5.0
) -> list[dict[str, Any]]:
    """The fixes of a run along `line` at 3 m/s from `start_s` (Unix)."""
    fixes: list[dict[str, Any]] = []
    seconds = start_s
    for (lat_a, lon_a), (lat_b, lon_b) in zip(line, line[1:], strict=False):
        side = haversine_m((lat_a, lon_a), (lat_b, lon_b))
        steps = max(1, math.ceil(side / step_m))
        for k in range(steps):
            share = k / steps
            fixes.append(
                {
                    "point": [
                        lat_a + (lat_b - lat_a) * share,
                        lon_a + (lon_b - lon_a) * share,
                    ],
                    "time_ms": seconds * 1000,
                    "accuracy_m": 5.0,
                }
            )
            seconds += side / steps / 3.0
    fixes.append(
        {"point": list(line[-1]), "time_ms": seconds * 1000, "accuracy_m": 5.0}
    )
    return fixes


def ran(
    client: TestClient,
    wall: WallClock,
    headers: Headers,
    line: list[tuple[float, float]],
    key: str,
    after: timedelta = HOUR,
    activity: str = "running",
) -> str:
    """A run along `line`, `after` the shape's start, saved when over."""
    start = NOW + after
    wall.t = start + HOUR
    body = {
        "track": track_along(line, start.timestamp()),
        "pauses": [],
        "activity": activity,
    }
    answer = client.put(f"/me/activities/{key}", json=body, headers=headers)
    assert answer.is_success, answer.text
    return key


def drew(client: TestClient, headers: Headers, shape_id: str, n: int, key: str) -> Any:
    return client.post(
        f"/group-shapes/{shape_id}/pieces/{n}/run", json={"key": key}, headers=headers
    )


def piece_line(shape: dict[str, Any], n: int) -> list[tuple[float, float]]:
    return [(lat, lon) for lat, lon in shape["pieces"][n - 1]["points"]]


def sent(expo: FakeExpo, name: str) -> list[str]:
    return [text for to, text, _ in pushes(expo) if to == phone(name)]


def error(answer: Any, status: int) -> str:
    assert answer.status_code == status, answer.text
    return str(answer.json()["error"]["message"])


# --- The contract ---


def test_the_examples_are_the_bodies() -> None:
    GroupShapeRequestBody.model_validate(REQUEST)
    whole = _load("group-shape.json")
    assert set(whole) == set(GroupShapeBody.model_fields)
    GroupShapeBody.model_validate(whole)
    GroupShapesBody.model_validate(_load("group-shapes.json"))
    PieceRunRequestBody.model_validate(_load("group-shape-piece-run-request.json"))
    PieceRunBody.model_validate(_load("group-shape-piece-run.json"))
    # The pieces of the example are the cut of its line.
    cut = pieces_of(LOOP, len(whole["pieces"]))
    assert [p["points"] for p in whole["pieces"]] == [
        [list(point) for point in piece] for piece in cut
    ]


def test_the_pushes_say_the_shape_and_open_it() -> None:
    for kind in (
        "group_shape_new",
        "group_shape_piece_done",
        "group_shape_done",
        "group_shape_ending",
    ):
        assert set(TEXTS[kind]) == {"en", "de", "it", "es", "fr"}
    assert {"group_shape_done", "group_shape_ending"} <= OWN_KINDS
    names = dict.fromkeys(("en", "it"), "Trail friends")
    shape_id = "5b2e8f1a-3c4d-4e6f-8a9b-0c1d2e3f4a5b"
    group_id = "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d"
    common: dict[str, Any] = {
        "text": "A heart",
        "names": names,
        "group_shape_id": shape_id,
        "group_id": group_id,
    }
    new = PushEvent("group_shape_new", 1, 2, **common)
    assert text_of(new, "ada", "it") == (
        "Nuova forma di gruppo in Trail friends: prendi un pezzo"
    )
    piece = PushEvent("group_shape_piece_done", 1, 2, number=3, **common)
    assert text_of(piece, "ada", "en") == "ada drew piece 3 of «A heart»"
    done = PushEvent("group_shape_done", 2, 2, **common)
    assert text_of(done, "ada", "en") == (
        "«A heart» is done: Trail friends drew it together!"
    )
    ending = PushEvent("group_shape_ending", 2, 2, number=2, **common)
    assert text_of(ending, "ada", "it") == (
        "Manca 1 giorno per «A heart»: 2 pezzi ancora da disegnare"
    )
    one = PushEvent("group_shape_ending", 2, 2, number=1, **common)
    assert (
        text_of(one, "ada", "en") == "1 day left for «A heart»: 1 piece still to draw"
    )
    assert data_of(piece, shape_id, "ada") == {  # type: ignore[arg-type]
        "kind": "group_shape_piece_done",
        "group_shape_id": shape_id,
        "group_id": group_id,
    }


# --- Starting a shape ---


def test_a_member_starts_a_shape_cut_into_pieces_for_some_days(
    client: TestClient, expo: FakeExpo
) -> None:
    ada, bob, cyd, group_id = three(client)
    expo.sent.clear()
    shape = started(client, bob, group_id, pieces=3, days=5)
    assert shape["status"] == "going"
    assert shape["started_by"]["username"] == "bob"
    assert shape["ends_at"] == (NOW + 5 * DAY).isoformat().replace("+00:00", "Z")
    assert states(shape) == [("free", None)] * 3
    assert [p["points"] for p in shape["pieces"]] == [
        [list(point) for point in piece] for piece in pieces_of(LOOP, 3)
    ]
    # The others are told; not who started it.
    assert sent(expo, "ada") == [
        f"New group shape in {_load('group-request.json')['name']}: take a piece"
    ]
    assert sent(expo, "cyd") and not sent(expo, "bob")
    (data,) = {json.dumps(d, sort_keys=True) for to, _, d in pushes(expo)}
    assert json.loads(data) == {
        "kind": "group_shape_new",
        "group_shape_id": shape["id"],
        "group_id": group_id,
    }


def test_a_shape_is_checked_before_it_starts(client: TestClient) -> None:
    ada, bob, cyd, group_id = three(client)
    stranger = signed_up(client, "dan")
    assert create(client, stranger, group_id).status_code == 404
    # At most a piece for each member: three here.
    assert error(create(client, ada, group_id, pieces=4), 422) == TOO_MANY_PIECES
    assert create(client, ada, group_id, pieces=1).status_code == 422
    assert create(client, ada, group_id, days=31).status_code == 422
    assert create(client, ada, group_id, title="  ").status_code == 422
    assert error(create(client, ada, group_id, walks=[[1, 2]]), 422) == PEN_UP
    started(client, ada, group_id)
    assert error(create(client, bob, group_id), 409) == HAS_SHAPE


def test_only_the_members_see_a_shape(client: TestClient) -> None:
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id)
    stranger = signed_up(client, "dan")
    assert error(detail(client, stranger, shape["id"]), 404) == NO_SHAPE
    assert client.get(f"/groups/{group_id}/shapes", headers=stranger).status_code == 404
    listed = client.get(f"/groups/{group_id}/shapes", headers=cyd)
    assert listed.status_code == 200, listed.text
    (card,) = listed.json()["shapes"]
    assert (card["id"], card["pieces"], card["pieces_done"], card["status"]) == (
        shape["id"],
        3,
        0,
        "going",
    )


# --- Pieces ---


def test_each_member_takes_a_free_piece_one_at_a_time(client: TestClient) -> None:
    ada, bob, cyd, group_id = three(client)
    shape_id = started(client, ada, group_id)["id"]
    shape = taken(client, bob, shape_id, 2)
    assert states(shape) == [("free", None), ("held", "bob"), ("free", None)]
    assert [p["mine"] for p in shape["pieces"]] == [False, True, False]
    # Again: nothing changes.
    assert states(taken(client, bob, shape_id, 2)) == states(shape)
    assert error(take(client, bob, shape_id, 1), 409) == HOLDING_ALREADY
    assert error(take(client, cyd, shape_id, 2), 409) == PIECE_TAKEN
    assert take(client, cyd, shape_id, 4).status_code == 404
    left = client.delete(f"/group-shapes/{shape_id}/pieces/2", headers=bob)
    assert left.status_code == 200, left.text
    assert states(left.json())[1] == ("free", None)
    gone = client.delete(f"/group-shapes/{shape_id}/pieces/2", headers=bob)
    assert error(gone, 409) == NOT_YOUR_PIECE
    assert states(taken(client, cyd, shape_id, 2))[1] == ("held", "cyd")


def test_a_run_along_the_piece_draws_it_and_a_run_beside_it_does_not(
    client: TestClient, wall: WallClock, expo: FakeExpo
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id)
    shape_id = shape["id"]
    taken(client, ada, shape_id, 1)
    taken(client, bob, shape_id, 2)
    # Half the piece: how far it got, nothing kept.
    half = pieces_of(piece_line(shape, 2), 2)[0]
    short = drew(client, bob, shape_id, 2, ran(client, wall, bob, half, "bobhalf001"))
    assert short.status_code == 200, short.text
    assert short.json()["done"] is False
    assert 0.3 < short.json()["covered"] < 0.8
    assert states(short.json()["shape"])[1] == ("held", "bob")
    expo.sent.clear()
    key = ran(client, wall, bob, piece_line(shape, 2), "bobwhole01", after=2 * HOUR)
    whole = drew(client, bob, shape_id, 2, key)
    assert whole.status_code == 200, whole.text
    assert whole.json()["done"] is True
    assert whole.json()["covered"] >= 0.8
    assert states(whole.json()["shape"]) == [
        ("held", "ada"),
        ("done", "bob"),
        ("free", None),
    ]
    assert whole.json()["shape"]["pieces_done"] == 1
    # Who else took part is told; who took none, not.
    assert sent(expo, "ada") == ["bob drew piece 2 of «A heart for the river»"]
    assert sent(expo, "cyd") == []
    # The game may tell bob of its run (game.py): never of its own piece.
    assert not [text for text in sent(expo, "bob") if "piece" in text]
    # The same run again, or for a piece done.
    assert error(drew(client, bob, shape_id, 2, key), 409) == PIECE_DONE


def test_only_a_run_of_the_holder_in_the_shape_s_days_and_sport_draws(
    client: TestClient, wall: WallClock
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id)
    shape_id = shape["id"]
    line = piece_line(shape, 1)
    taken(client, bob, shape_id, 1)
    # Not the holder's piece; not the holder's run.
    cys = ran(client, wall, cyd, line, "cydrun0001")
    assert error(drew(client, cyd, shape_id, 1, cys), 409) == NOT_YOUR_PIECE
    assert drew(client, bob, shape_id, 1, cys).status_code == 404
    ride = ran(client, wall, bob, line, "bobride001", activity="cycling")
    assert error(drew(client, bob, shape_id, 1, ride), 422) == RUN_OTHER_SPORT
    before = ran(client, wall, bob, line, "bobbefore1", after=-HOUR)
    assert error(drew(client, bob, shape_id, 1, before), 422) == RUN_OUTSIDE
    # A walk is on foot too.
    walk = ran(client, wall, bob, line, "bobwalk001", activity="walking")
    assert drew(client, bob, shape_id, 1, walk).json()["done"] is True
    # One run, one piece of a shape.
    taken(client, bob, shape_id, 2)
    assert error(drew(client, bob, shape_id, 2, walk), 409) == RUN_USED


def test_no_answer_tells_a_track_a_time_or_a_place_of_a_run(
    client: TestClient, wall: WallClock
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id)
    shape_id = shape["id"]
    taken(client, bob, shape_id, 1)
    line = piece_line(shape, 1)
    # A run that wanders a little beside the piece: its own points differ.
    beside = [(lat + 0.00005, lon) for lat, lon in line]
    key = ran(client, wall, bob, beside, "bobbeside1")
    assert drew(client, bob, shape_id, 1, key).json()["done"] is True
    seen = detail(client, cyd, shape_id).json()
    # The piece is drawn with its planned line.
    assert seen["pieces"][0]["points"] == [list(p) for p in line]
    text = json.dumps(seen)
    for word in ("track", "duration", "pace", "key", "run_id", "covered", "held_at"):
        assert word not in text
    run_start = (NOW + HOUR).isoformat()[:16]
    assert run_start not in text
    for lat, lon in beside[1:-1]:
        assert f"{lat}, {lon}" not in text


def test_the_last_piece_draws_the_shape_and_tells_the_group(
    client: TestClient, wall: WallClock, expo: FakeExpo, database: Database
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id, pieces=2)
    shape_id = shape["id"]
    # cyd muted the group, and takes no part: not told of the end.
    assert client.put(f"/groups/{group_id}/mute", headers=cyd).status_code == 204
    taken(client, ada, shape_id, 1)
    taken(client, bob, shape_id, 2)
    a = ran(client, wall, ada, piece_line(shape, 1), "adarun0001")
    assert drew(client, ada, shape_id, 1, a).json()["done"] is True
    expo.sent.clear()
    b = ran(client, wall, bob, piece_line(shape, 2), "bobrun0001", after=2 * HOUR)
    last = drew(client, bob, shape_id, 2, b).json()
    assert last["shape"]["status"] == "done"
    assert last["shape"]["pieces_done"] == 2
    done = (
        "«A heart for the river» is done: Dolomites Saturday Hikers drew it together!"
    )
    assert done in sent(expo, "ada") and done in sent(expo, "bob")
    assert sent(expo, "cyd") == []
    assert rows(database, "SELECT done_at FROM group_shapes")[0]["done_at"] is not None
    # Done: another may start.
    assert create(client, cyd, group_id, pieces=2).status_code == 201


# --- Cancelling, leaving, the end ---


def test_who_started_it_or_the_admins_cancel_a_shape(client: TestClient) -> None:
    ada, bob, cyd, group_id = three(client)
    shape_id = started(client, bob, group_id)["id"]
    assert detail(client, bob, shape_id).json()["can_cancel"] is True
    assert detail(client, cyd, shape_id).json()["can_cancel"] is False
    assert detail(client, ada, shape_id).json()["can_cancel"] is True
    assert client.delete(f"/group-shapes/{shape_id}", headers=cyd).status_code == 403
    assert client.delete(f"/group-shapes/{shape_id}", headers=ada).status_code == 204
    assert detail(client, cyd, shape_id).json()["status"] == "cancelled"
    assert take(client, cyd, shape_id, 1).status_code == 409
    # Cancelled: another may start.
    assert create(client, cyd, group_id).status_code == 201


def test_who_leaves_the_group_frees_its_piece(client: TestClient) -> None:
    ada, bob, cyd, group_id = three(client)
    shape_id = started(client, ada, group_id)["id"]
    taken(client, bob, shape_id, 1)
    assert client.delete(f"/groups/{group_id}/membership", headers=bob).is_success
    assert states(detail(client, cyd, shape_id).json())[0] == ("free", None)
    assert states(taken(client, cyd, shape_id, 1))[0] == ("held", "cyd")
    assert detail(client, bob, shape_id).status_code == 404


def test_a_deleted_account_leaves_the_shape_to_the_group_without_its_name(
    client: TestClient, wall: WallClock, database: Database
) -> None:
    """DELETE /me of who started a shape, did a piece and holds another: the
    group keeps the shape, going, and no row or answer keeps a trace of the
    account."""
    ada, bob, cyd, group_id = three(client)
    shape = started(client, bob, group_id, pieces=3)
    shape_id = shape["id"]
    taken(client, bob, shape_id, 1)
    key = ran(client, wall, bob, piece_line(shape, 1), "bobrun0002")
    assert drew(client, bob, shape_id, 1, key).json()["done"] is True
    taken(client, bob, shape_id, 2)
    taken(client, cyd, shape_id, 3)
    assert client.delete("/me", headers=bob).status_code == 204

    seen = detail(client, cyd, shape_id).json()
    assert seen["status"] == "going"
    assert seen["started_by"] is None
    assert seen["pieces_done"] == 1
    # The done piece stays done, without a name; the held one is free.
    assert states(seen) == [("done", None), ("free", None), ("held", "cyd")]
    assert seen["can_cancel"] is False
    assert detail(client, ada, shape_id).json()["can_cancel"] is True
    listed = client.get(f"/groups/{group_id}/shapes", headers=cyd).json()
    assert [card["id"] for card in listed["shapes"]] == [shape_id]
    # The freed piece can be taken again.
    assert states(taken(client, ada, shape_id, 2))[1] == ("held", "ada")
    with database.connect() as conn:
        row = conn.execute(
            "SELECT created_by FROM group_shapes WHERE id = %s", (shape_id,)
        ).fetchone()
        assert row is not None and row["created_by"] is None
        pieces = conn.execute(
            "SELECT n, holder_id, done_by, done_run_id, done_at IS NOT NULL AS done"
            " FROM group_shape_pieces WHERE shape_id = %s ORDER BY n",
            (shape_id,),
        ).fetchall()
    first = pieces[0]
    assert first["done"] and first["done_by"] is None
    assert first["holder_id"] is None and first["done_run_id"] is None


def test_after_its_days_a_shape_is_over_as_far_as_it_got(
    client: TestClient, wall: WallClock
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape_id = started(client, ada, group_id, days=1)["id"]
    taken(client, bob, shape_id, 1)
    wall.t = NOW + DAY
    # In the grace: no piece is taken any more.
    assert take(client, cyd, shape_id, 2).status_code == 409
    wall.t = NOW + DAY + 3 * HOUR
    shape = detail(client, cyd, shape_id).json()
    assert shape["status"] == "over"
    assert shape["pieces_done"] == 0
    assert create(client, cyd, group_id).status_code == 201


def test_a_day_before_the_end_the_group_is_told_once(
    client: TestClient, wall: WallClock, expo: FakeExpo
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape_id = started(client, ada, group_id, days=3)["id"]
    taken(client, bob, shape_id, 1)
    clock: ShapeClock = client.app.state.group_shape_clock  # type: ignore[attr-defined]
    expo.sent.clear()
    assert clock.check() == []
    wall.t = NOW + 2 * DAY
    assert [str(i) for i in clock.check()] == [shape_id]
    assert clock.check() == []
    told = "1 day left for «A heart for the river»: 3 pieces still to draw"
    assert sent(expo, "ada") == [told]
    assert sent(expo, "bob") == [told]
    assert sent(expo, "cyd") == [told]


def started_and_cancelled(client: TestClient, headers: Headers, group_id: str) -> None:
    shape_id = started(client, headers, group_id)["id"]
    gone = client.delete(f"/group-shapes/{shape_id}", headers=headers)
    assert gone.status_code == 204, gone.text


def test_an_account_starts_few_shapes_cancelled_ones_too(
    client: TestClient, wall: WallClock, expo: FakeExpo
) -> None:
    """Part A2: starting, cancelling and starting again cannot push the
    group each time."""
    ada, bob, cyd, group_id = three(client)
    for _ in range(STARTED_BY_ACCOUNT):
        started_and_cancelled(client, bob, group_id)
    told = len(sent(expo, "cyd"))
    refused = create(client, bob, group_id)
    assert error(refused, 429) == TOO_MANY_STARTED
    assert 0 < int(refused.headers["Retry-After"]) <= STARTED_WINDOW.total_seconds()
    assert len(sent(expo, "cyd")) == told
    # In any group: the limit is the account's.
    other = group_of(client, bob)
    member_of(client, bob, other, cyd)
    assert create(client, bob, other, pieces=2).status_code == 429
    # Another member may still start one.
    assert create(client, cyd, group_id).status_code == 201
    # An hour later, bob may again.
    wall.t = NOW + STARTED_WINDOW + timedelta(seconds=1)
    assert create(client, bob, other, pieces=2).status_code == 201


def test_a_group_has_few_shapes_started_whoever_starts_them(
    client: TestClient, wall: WallClock, expo: FakeExpo
) -> None:
    """Part A2: members taking turns cannot push the group past the limit."""
    ada, bob, cyd, group_id = three(client)
    turns = [ada, bob, cyd] * STARTED_IN_GROUP
    for who in turns[:STARTED_IN_GROUP]:
        started_and_cancelled(client, who, group_id)
    told = len(sent(expo, "ada"))
    for who in (ada, bob, cyd):
        assert error(create(client, who, group_id), 429) == TOO_MANY_STARTED
    assert len(sent(expo, "ada")) == told
    wall.t = NOW + STARTED_WINDOW + timedelta(seconds=1)
    assert create(client, ada, group_id).status_code == 201


def test_who_left_the_group_drew_as_a_former_member(
    client: TestClient, wall: WallClock
) -> None:
    """Part A2, the user's choice of 2026-12-10: a piece done by who left
    the group stays done, by «a former member», with no name or picture;
    back in the group, the name is back."""
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id, pieces=3)
    shape_id = shape["id"]
    taken(client, bob, shape_id, 1)
    key = ran(client, wall, bob, piece_line(shape, 1), "bobrun0003")
    assert drew(client, bob, shape_id, 1, key).json()["done"] is True
    seen = detail(client, cyd, shape_id).json()
    assert [p["former_member"] for p in seen["pieces"]] == [False, False, False]
    assert states(seen)[0] == ("done", "bob")

    assert client.delete(f"/groups/{group_id}/membership", headers=bob).is_success
    seen = detail(client, cyd, shape_id).json()
    first = seen["pieces"][0]
    assert (first["state"], first["person"], first["former_member"]) == (
        "done",
        None,
        True,
    )
    assert seen["pieces_done"] == 1
    assert "bob" not in json.dumps(seen)
    assert [p["former_member"] for p in seen["pieces"][1:]] == [False, False]

    member_of(client, ada, group_id, bob)
    first = detail(client, cyd, shape_id).json()["pieces"][0]
    assert first["person"]["username"] == "bob"
    assert first["former_member"] is False


def test_who_comes_back_holds_its_piece_if_nobody_took_it(client: TestClient) -> None:
    ada, bob, cyd, group_id = three(client)
    shape_id = started(client, ada, group_id, pieces=3)["id"]
    taken(client, bob, shape_id, 1)
    taken(client, cyd, shape_id, 2)
    assert client.delete(f"/groups/{group_id}/membership", headers=bob).is_success
    assert client.delete(f"/groups/{group_id}/membership", headers=cyd).is_success
    # bob's piece stays free; cyd's is taken meanwhile.
    taken(client, ada, shape_id, 2)
    member_of(client, ada, group_id, bob)
    member_of(client, ada, group_id, cyd)
    assert states(detail(client, ada, shape_id).json()) == [
        ("held", "bob"),
        ("held", "ada"),
        ("free", None),
    ]
    assert states(taken(client, cyd, shape_id, 3))[2] == ("held", "cyd")


def test_a_block_hides_the_holder_s_name_and_picture(
    client: TestClient, wall: WallClock
) -> None:
    ada, bob, cyd, group_id = three(client)
    shape = started(client, ada, group_id, pieces=3)
    shape_id = shape["id"]
    taken(client, bob, shape_id, 1)
    key = ran(client, wall, bob, piece_line(shape, 1), "bobrun0004")
    assert drew(client, bob, shape_id, 1, key).json()["done"] is True
    taken(client, bob, shape_id, 2)
    block(client, cyd, bob)
    seen = detail(client, cyd, shape_id).json()
    assert states(seen) == [("done", None), ("held", None), ("free", None)]
    assert [p["former_member"] for p in seen["pieces"]] == [False, False, False]
    assert "bob" not in json.dumps(seen)
    # Who is not kept apart still sees bob.
    assert states(detail(client, ada, shape_id).json())[:2] == [
        ("done", "bob"),
        ("held", "bob"),
    ]


@pytest.mark.parametrize("path", ["/groups/{g}/shapes", "/group-shapes/{s}"])
def test_the_shapes_want_a_session(client: TestClient, path: str) -> None:
    url = path.format(
        g="1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        s="5b2e8f1a-3c4d-4e6f-8a9b-0c1d2e3f4a5b",
    )
    assert client.get(url).status_code == 401
