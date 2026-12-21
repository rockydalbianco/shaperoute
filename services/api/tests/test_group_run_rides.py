"""Car rides for a group outing (TASK-626, ADR-0478, docs/tasks/TASK-626.md):
«I can drive» with the free seats, or «I need a ride», for the members of
the group who go. 401 without a session; 404 for an outing not seen, 403
for who is outside the group; 422 for a member who does not go and once the
outing started, 409 once cancelled; the seats 0 to 8 by hand, no place, no
booking; removed by its owner, with «Not going», as its owner leaves the
group, with the account; blocks and hidden accounts left out; the copy of
one's data. In a real PostgreSQL. One test for each rule.
"""

from __future__ import annotations

import json
import zipfile
from datetime import timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_outings import group_of, member_of, outing, user
from test_group_runs import (
    DAY,
    NOW,
    Headers,
    WallClock,
    block,
    create,
    error,
    going,
    not_go,
    public_id,
    rows,
)
from test_push import FAST_HASHER

from shaperoute_api import group_run_rides
from shaperoute_api.accounts import AccountError, Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.data_copy import build
from shaperoute_api.db import Database
from shaperoute_api.group_run_rides import (
    CLOSED,
    FIRST_SEATS,
    MEMBERS_ONLY,
    SAY_GOING,
    GroupRunRides,
    RideRequestBody,
)
from shaperoute_api.group_runs import CANCELLED, NO_GROUP_RUN

MINUTE = timedelta(minutes=1)
START = NOW + DAY


@pytest.fixture
def wall() -> WallClock:
    return WallClock()


@pytest.fixture
def database(migrated_database_url: str) -> Database:
    database = Database(migrated_database_url)
    database.migrate()
    return database


@pytest.fixture
def client(database: Database, wall: WallClock) -> TestClient:
    accounts = Accounts(database, now=wall, hasher=FAST_HASHER)
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=accounts,
        run_places=PlaceNames(None),
    )
    return TestClient(app)


# --- Helpers ---


def rides(client: TestClient, headers: Headers, outing_id: str) -> Any:
    return client.get(f"/group-runs/{outing_id}/rides", headers=headers)


def seen(client: TestClient, headers: Headers, outing_id: str) -> dict[str, Any]:
    answer = rides(client, headers, outing_id)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def ride(
    client: TestClient,
    headers: Headers,
    outing_id: str,
    kind: str,
    seats: int | None = None,
) -> Any:
    body: dict[str, Any] = {"kind": kind}
    if seats is not None:
        body["seats"] = seats
    return client.put(f"/group-runs/{outing_id}/ride", json=body, headers=headers)


def rode(
    client: TestClient,
    headers: Headers,
    outing_id: str,
    kind: str,
    seats: int | None = None,
) -> dict[str, Any]:
    answer = ride(client, headers, outing_id, kind, seats)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def unride(client: TestClient, headers: Headers, outing_id: str) -> Any:
    return client.delete(f"/group-runs/{outing_id}/ride", headers=headers)


# Rides come in the order they were said: a test about the order moves the
# wall a minute between them. Two said at the same instant: the older account
# first (test_rides_said_at_the_same_instant_keep_one_order).


def drivers(body: dict[str, Any]) -> list[tuple[str, int]]:
    return [(one["person"]["username"], one["seats"]) for one in body["drivers"]]


def looking(body: dict[str, Any]) -> list[str]:
    return [one["person"]["username"] for one in body["looking"]]


def kept(database: Database) -> list[tuple[str, str, int | None]]:
    found = rows(
        database,
        "SELECT u.username, r.kind, r.seats FROM group_run_rides r"
        " JOIN users u ON u.id = r.user_id ORDER BY u.username",
    )
    return [(one["username"], one["kind"], one["seats"]) for one in found]


@pytest.fixture
def people(client: TestClient) -> dict[str, Any]:
    """ada (admin, organiser), bea, cleo and eva (members) in ada's group;
    dan outside; the outing without a route by ada, a day after NOW, that
    bea and cleo go to (eva does not)."""
    ada = user(client, "ada")
    bea = user(client, "bea")
    cleo = user(client, "cleo")
    eva = user(client, "eva")
    dan = user(client, "dan")
    group_id = group_of(client, ada)
    for one in (bea, cleo, eva):
        member_of(client, ada, group_id, one)
    made = outing(client, ada, group_id)
    going(client, bea, made["id"])
    going(client, cleo, made["id"])
    return {
        "ada": ada,
        "bea": bea,
        "cleo": cleo,
        "eva": eva,
        "dan": dan,
        "group": group_id,
        "outing": made["id"],
    }


# --- The contract ---


def test_the_endpoints_want_a_session(client: TestClient) -> None:
    some = str(uuid4())
    for method, path in (
        ("GET", f"/group-runs/{some}/rides"),
        ("PUT", f"/group-runs/{some}/ride"),
        ("DELETE", f"/group-runs/{some}/ride"),
    ):
        answer = client.request(method, path, json={"kind": "need"})
        assert answer.status_code == 401, (method, path, answer.text)


def test_who_drives_says_its_seats_who_needs_a_ride_does_not() -> None:
    assert RideRequestBody.model_validate({"kind": "drive", "seats": 3}).seats == 3
    assert RideRequestBody.model_validate({"kind": "drive", "seats": 0}).seats == 0
    assert RideRequestBody.model_validate({"kind": "need"}).seats is None
    for wrong in (
        {"kind": "drive"},
        {"kind": "drive", "seats": 9},
        {"kind": "drive", "seats": -1},
        {"kind": "need", "seats": 2},
        {"kind": "walk"},
        # No place, no note (D3).
        {"kind": "need", "from": "Trento station"},
    ):
        with pytest.raises(ValueError):
            RideRequestBody.model_validate(wrong)


def test_a_wrong_body_is_422(client: TestClient, people: dict[str, Any]) -> None:
    answer = ride(client, people["bea"], people["outing"], "drive")
    assert answer.status_code == 422, answer.text
    answer = ride(client, people["bea"], people["outing"], "drive", 9)
    assert answer.status_code == 422, answer.text


# --- Driving and needing a ride ---


def test_who_goes_sees_who_drives_and_who_needs_a_ride(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    outing_id = people["outing"]
    body = rode(client, people["bea"], outing_id, "drive", 3)
    assert body["status"] == "upcoming" and body["may_ride"] is True
    assert drivers(body) == [("bea", 3)]
    assert body["mine"]["kind"] == "drive" and body["mine"]["mine"] is True
    wall.t += MINUTE
    rode(client, people["cleo"], outing_id, "need")
    wall.t += MINUTE
    # The organiser goes without a row in group_run_going, and drives too.
    rode(client, people["ada"], outing_id, "drive", 4)
    body = seen(client, people["cleo"], outing_id)
    assert drivers(body) == [("bea", 3), ("ada", 4)]
    assert looking(body) == ["cleo"]
    assert body["mine"]["kind"] == "need" and body["mine"]["seats"] is None
    assert [one["mine"] for one in body["drivers"]] == [False, False]
    # Never a place: only who, what and the seats.
    assert set(body["drivers"][0]) == {"person", "kind", "seats", "mine"}


def test_the_seats_change_by_hand_and_0_is_full(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    wall.t += MINUTE
    rode(client, people["ada"], outing_id, "drive", 2)
    wall.t += MINUTE
    body = rode(client, people["bea"], outing_id, "drive", 0)
    # Changing the seats keeps the place in the list.
    assert drivers(body) == [("bea", 0), ("ada", 2)]
    assert kept(database) == [("ada", "drive", 2), ("bea", "drive", 0)]


def test_the_first_offer_has_1_to_8_seats_0_only_when_changing(
    client: TestClient, people: dict[str, Any], database: Database
) -> None:
    outing_id = people["outing"]
    answer = ride(client, people["bea"], outing_id, "drive", 0)
    assert error(answer, 422) == FIRST_SEATS
    # From needing a ride to driving is a first offer too.
    rode(client, people["bea"], outing_id, "need")
    answer = ride(client, people["bea"], outing_id, "drive", 0)
    assert error(answer, 422) == FIRST_SEATS
    assert kept(database) == [("bea", "need", None)]
    rode(client, people["bea"], outing_id, "drive", 1)
    assert drivers(rode(client, people["bea"], outing_id, "drive", 0)) == [("bea", 0)]


def test_one_drives_or_needs_a_ride_never_both(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "need")
    wall.t += MINUTE
    rode(client, people["cleo"], outing_id, "drive", 2)
    wall.t += MINUTE
    body = rode(client, people["bea"], outing_id, "drive", 1)
    # bea now drives, after cleo: as one who says it now.
    assert drivers(body) == [("cleo", 2), ("bea", 1)]
    assert looking(body) == []
    assert kept(database) == [("bea", "drive", 1), ("cleo", "drive", 2)]


def test_rides_said_at_the_same_instant_keep_one_order(
    client: TestClient, people: dict[str, Any]
) -> None:
    # The wall stands still: the same created_at for all three, so the order
    # falls to the accounts, ada (made first), then bea, then cleo, whoever
    # said it first.
    outing_id = people["outing"]
    rode(client, people["cleo"], outing_id, "drive", 1)
    rode(client, people["bea"], outing_id, "drive", 3)
    rode(client, people["ada"], outing_id, "drive", 4)
    for _ in range(5):
        body = seen(client, people["cleo"], outing_id)
        assert drivers(body) == [("ada", 4), ("bea", 3), ("cleo", 1)]


def test_its_owner_removes_it_twice_is_once(
    client: TestClient, people: dict[str, Any], database: Database
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    assert unride(client, people["bea"], outing_id).status_code == 204
    assert unride(client, people["bea"], outing_id).status_code == 204
    assert kept(database) == []
    assert seen(client, people["bea"], outing_id)["mine"] is None


def test_one_sees_its_own_ride_past_the_lists_cap(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    wall.t += MINUTE
    rode(client, people["cleo"], outing_id, "need")
    monkeypatch.setattr(group_run_rides, "MAX_RIDES", 1)
    body = seen(client, people["cleo"], outing_id)
    assert drivers(body) == [("bea", 3)] and looking(body) == []
    assert body["mine"]["kind"] == "need" and body["mine"]["mine"] is True


def test_an_outing_deleted_meanwhile_is_404_not_500(
    people: dict[str, Any],
    database: Database,
    wall: WallClock,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The outing goes between the check and the INSERT: the foreign key
    fails, and the answer is 404 as for an outing that is not there."""
    them = GroupRunRides(database, wall)
    checked = GroupRunRides._outing

    def then_deleted(self: GroupRunRides, conn: Any, *args: Any, **kw: Any) -> Any:
        row = checked(self, conn, *args, **kw)
        conn.execute("DELETE FROM group_runs WHERE id = %s", (row["id"],))
        return row

    monkeypatch.setattr(GroupRunRides, "_outing", then_deleted)
    (bea,) = rows(database, "SELECT id FROM users WHERE username = 'bea'")
    with pytest.raises(AccountError) as raised:
        them.put(bea["id"], people["outing"], RideRequestBody(kind="need"))
    assert raised.value.status == 404
    assert raised.value.message == NO_GROUP_RUN
    # Rolled back: the outing is still there, without a ride.
    assert len(rows(database, "SELECT id FROM group_runs")) == 1
    assert kept(database) == []


# --- Who (D1) ---


def test_a_member_who_does_not_go_sees_nothing_and_cannot_ride(
    client: TestClient, people: dict[str, Any]
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    body = seen(client, people["eva"], outing_id)
    assert body == {
        "status": "upcoming",
        "may_ride": False,
        "drivers": [],
        "looking": [],
        "mine": None,
    }
    answer = ride(client, people["eva"], outing_id, "need")
    assert error(answer, 422) == SAY_GOING


def test_who_is_outside_the_group_gets_403_even_when_going(
    client: TestClient,
) -> None:
    ada = user(client, "ada")
    bea = user(client, "bea")
    dan = user(client, "dan")
    group_id = group_of(client, ada, access="public")
    member_of(client, ada, group_id, bea)
    everyone = outing(client, ada, group_id, visibility="everyone")
    going(client, bea, everyone["id"])
    # dan sees the «Everyone» outing of a public group and goes to it.
    going(client, dan, everyone["id"])
    rode(client, bea, everyone["id"], "drive", 3)
    answer = rides(client, dan, everyone["id"])
    assert error(answer, 403, "http_error") == MEMBERS_ONLY
    answer = ride(client, dan, everyone["id"], "need")
    assert error(answer, 403, "http_error") == MEMBERS_ONLY


def test_an_outing_not_seen_is_404_and_a_group_run_without_group_403(
    client: TestClient, people: dict[str, Any]
) -> None:
    dan = people["dan"]
    # The members-only outing: dan does not see it.
    assert error(rides(client, dan, people["outing"]), 404, "http_error") == (
        NO_GROUP_RUN
    )
    assert error(ride(client, dan, people["outing"], "need"), 404, "http_error")
    assert error(unride(client, dan, people["outing"]), 404, "http_error")
    assert error(rides(client, dan, str(uuid4())), 404, "http_error")
    # A group run without a group (TASK-309): no group chat, no rides.
    made = create(client, dan, visibility="everyone")
    assert made.status_code == 201, made.text
    answer = ride(client, dan, made.json()["id"], "drive", 2)
    assert error(answer, 403, "http_error") == MEMBERS_ONLY


# --- When (D4) ---


def test_rides_close_when_the_outing_starts(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    wall.t = START - MINUTE
    rode(client, people["cleo"], outing_id, "need")
    wall.t = START
    answer = ride(client, people["cleo"], outing_id, "drive", 2)
    assert error(answer, 422) == CLOSED
    body = seen(client, people["bea"], outing_id)
    assert body["status"] == "started" and body["may_ride"] is False
    assert body["drivers"] == [] and body["looking"] == [] and body["mine"] is None
    # Its owner removes it all the same.
    assert unride(client, people["bea"], outing_id).status_code == 204
    assert kept(database) == [("cleo", "need", None)]


def test_a_cancelled_outing_shows_no_rides_and_takes_none(
    client: TestClient, people: dict[str, Any]
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    cancelled = client.delete(f"/group-runs/{outing_id}", headers=people["ada"])
    assert cancelled.status_code == 204, cancelled.text
    body = seen(client, people["cleo"], outing_id)
    assert body["status"] == "cancelled" and body["drivers"] == []
    answer = ride(client, people["cleo"], outing_id, "need")
    assert error(answer, 409, "http_error") == CANCELLED


def test_not_going_takes_one_s_ride_away(
    client: TestClient, people: dict[str, Any], database: Database
) -> None:
    outing_id = people["outing"]
    rode(client, people["bea"], outing_id, "drive", 3)
    rode(client, people["cleo"], outing_id, "need")
    assert not_go(client, people["bea"], outing_id).status_code == 204
    assert kept(database) == [("cleo", "need", None)]
    assert drivers(seen(client, people["cleo"], outing_id)) == []


@pytest.mark.parametrize("how", ["leaves", "taken out"])
def test_leaving_the_group_takes_one_s_rides_away(
    client: TestClient, people: dict[str, Any], database: Database, how: str
) -> None:
    bea, ada = people["bea"], people["ada"]
    other = outing(client, ada, people["group"], title="Another outing")
    going(client, bea, other["id"])
    rode(client, bea, people["outing"], "drive", 3)
    rode(client, bea, other["id"], "need")
    rode(client, people["cleo"], people["outing"], "need")
    if how == "leaves":
        answer = client.delete(f"/groups/{people['group']}/membership", headers=bea)
    else:
        answer = client.delete(
            f"/groups/{people['group']}/members/{public_id(client, bea)}", headers=ada
        )
    assert answer.status_code == 204, answer.text
    assert kept(database) == [("cleo", "need", None)]
    assert drivers(seen(client, people["cleo"], people["outing"])) == []


def test_the_account_takes_its_rides_with_it(
    client: TestClient, people: dict[str, Any], database: Database
) -> None:
    rode(client, people["bea"], people["outing"], "drive", 3)
    rode(client, people["cleo"], people["outing"], "need")
    assert client.delete("/me", headers=people["cleo"]).status_code == 204
    assert kept(database) == [("bea", "drive", 3)]


# --- Who sees what ---


def test_a_block_either_way_leaves_it_out(
    client: TestClient, people: dict[str, Any]
) -> None:
    bea, cleo = people["bea"], people["cleo"]
    outing_id = people["outing"]
    rode(client, bea, outing_id, "drive", 3)
    rode(client, cleo, outing_id, "need")
    block(client, bea, cleo)
    assert looking(seen(client, bea, outing_id)) == []
    assert drivers(seen(client, cleo, outing_id)) == []
    # The organiser sees both.
    body = seen(client, people["ada"], outing_id)
    assert drivers(body) == [("bea", 3)] and looking(body) == ["cleo"]
    # Each still sees its own.
    assert seen(client, cleo, outing_id)["mine"]["kind"] == "need"


def test_a_hidden_account_is_left_out(
    client: TestClient, people: dict[str, Any], database: Database
) -> None:
    rode(client, people["bea"], people["outing"], "drive", 3)
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = %s WHERE username = 'bea'", (NOW,))
    assert drivers(seen(client, people["cleo"], people["outing"])) == []
    assert drivers(seen(client, people["bea"], people["outing"])) == [("bea", 3)]


def test_the_copy_of_one_s_data_holds_only_one_s_own_rows(
    client: TestClient, people: dict[str, Any], database: Database, tmp_path: Path
) -> None:
    rode(client, people["bea"], people["outing"], "drive", 3)
    rode(client, people["cleo"], people["outing"], "need")
    (bea_row,) = rows(database, "SELECT id FROM users WHERE username = 'bea'")
    path = tmp_path / "copy.zip"
    build(database, bea_row["id"], path, 50_000_000, None)
    with zipfile.ZipFile(path) as archive:
        mine = list(json.loads(archive.read("data/group_run_rides.json")))
    assert len(rows(database, "SELECT * FROM group_run_rides")) == 2
    assert [(one["kind"], one["seats"]) for one in mine] == [("drive", 3)]
