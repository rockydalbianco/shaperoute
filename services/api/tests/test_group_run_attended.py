"""«Who was there» (TASK-612, ADR-0476, docs/tasks/TASK-612.md): an outing
of a group that started keeps the activities of who came, each one only
with the «Yes» of who did it. 401 without a session; 404 for who is not in
the group, as for an id that is not there; the owner of the activity and
the role of the admin in the WHERE; the window of time and place; one
activity each, one outing an activity; «No»; removed by its owner, by the
admin or a co-admin, when its owner leaves the group, with the activity and
the account; blocks and hidden posts; the number alone from outside; never
a time; the push once, to who went, never muted, only when the server turns
it on. In a real PostgreSQL, Expo faked. One test for each rule.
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
from test_group_outings import group_of, member_of, outing, sent_to, user
from test_group_runs import (
    DAY,
    NOW,
    Headers,
    WallClock,
    asked,
    block,
    error,
    going,
    phone,
    public_id,
    pushes,
    rows,
    sending,
)
from test_group_shapes import track_along
from test_groups import role
from test_push import FAST_HASHER, FakeExpo

from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.data_copy import build
from shaperoute_api.db import Database
from shaperoute_api.group_run_attended import (
    ASK_VARIABLE,
    DOESNT_FIT,
    KEPT_FOR,
    NO_RUN,
    NOT_AN_ADMIN,
    NOT_STARTED,
    TOO_LATE,
    USED,
    GroupRunAttended,
    ask_from_env,
)
from shaperoute_api.group_runs import CANCELLED, NO_GROUP_RUN, GroupRunClock
from shaperoute_api.notice_email import EMAIL_KINDS
from shaperoute_api.push import OWN_KINDS, TEXTS, PushEvent, data_of, text_of

HOUR = timedelta(hours=1)
MINUTE = timedelta(minutes=1)
# The example outing without a route: its meeting point, its start.
MEETING = (46.1745, 10.8692)
START = NOW + DAY
TITLE = "Cima Tosa at dawn"
GROUP = "Dolomites Saturday Hikers"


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


def ran(
    client: TestClient,
    wall: WallClock,
    headers: Headers,
    key: str,
    started: timedelta = 10 * MINUTE,
    near: tuple[float, float] = MEETING,
    activity: str = "hiking",
) -> str:
    """An activity started `started` after the outing's start, from `near`
    500 m to the north; the wall then an hour after it, if not later."""
    start = START + started
    line = [near, (near[0] + 0.0045, near[1])]
    wall.t = max(wall.t, start + HOUR)
    body = {
        "track": track_along(line, start.timestamp()),
        "pauses": [],
        "activity": activity,
    }
    answer = client.put(f"/me/activities/{key}", json=body, headers=headers)
    assert answer.is_success, answer.text
    return key


def attended(client: TestClient, headers: Headers, outing_id: str) -> Any:
    return client.get(f"/group-runs/{outing_id}/attended", headers=headers)


def seen(client: TestClient, headers: Headers, outing_id: str) -> dict[str, Any]:
    answer = attended(client, headers, outing_id)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def add(client: TestClient, headers: Headers, outing_id: str, key: str) -> Any:
    return client.put(
        f"/group-runs/{outing_id}/attended", json={"key": key}, headers=headers
    )


def added(client: TestClient, headers: Headers, outing_id: str, key: str) -> Any:
    answer = add(client, headers, outing_id, key)
    assert answer.status_code == 200, answer.text
    return answer.json()


def refuse(client: TestClient, headers: Headers, outing_id: str, key: str) -> Any:
    return client.post(
        f"/group-runs/{outing_id}/attended/no", json={"key": key}, headers=headers
    )


def who(body: dict[str, Any]) -> list[str]:
    return [one["person"]["username"] for one in body["people"]]


def keys(body: dict[str, Any]) -> list[str]:
    return [one["key"] for one in body["fitting"]]


def attendance(database: Database) -> list[tuple[str, str]]:
    found = rows(
        database,
        "SELECT u.username, r.key FROM group_run_attended a"
        " JOIN users u ON u.id = a.user_id JOIN runs r ON r.id = a.run_id"
        " ORDER BY u.username",
    )
    return [(one["username"], one["key"]) for one in found]


def asker(database: Database, wall: WallClock, client: TestClient) -> GroupRunAttended:
    """«Were you at …?» turned on, on the test's clock and pusher."""
    return GroupRunAttended(
        database,
        wall,
        lambda: client.app.state.pusher,  # type: ignore[attr-defined]
        ask_on=True,
    )


@pytest.fixture
def people(client: TestClient) -> dict[str, Any]:
    """ada (admin), bea and cleo (members) in ada's group; dan outside; the
    outing without a route by ada, a day after NOW, that bea goes to."""
    ada = user(client, "ada", push=True)
    bea = user(client, "bea", push=True)
    cleo = user(client, "cleo", push=True)
    dan = user(client, "dan", push=True)
    group_id = group_of(client, ada)
    for one in (bea, cleo):
        member_of(client, ada, group_id, one)
    made = outing(client, ada, group_id)
    going(client, bea, made["id"])
    return {
        "ada": ada,
        "bea": bea,
        "cleo": cleo,
        "dan": dan,
        "group": group_id,
        "outing": made["id"],
    }


# --- The contract ---


def test_the_push_asks_and_opens_the_outing() -> None:
    texts = TEXTS["group_run_attended_ask"]
    assert set(texts) == {"en", "de", "it", "es", "fr"}
    group_run_id = uuid4()
    event = PushEvent(
        "group_run_attended_ask",
        1,
        1,
        text="Lake loop",
        group_run_id=group_run_id,
        names=dict.fromkeys(texts, "Levico Runners"),
    )
    for language in texts:
        said = text_of(event, "ada", language)
        assert "Lake loop" in said and "Levico Runners" in said
    assert text_of(event, "ada", "en") == (
        "Were you at Lake loop? Add your activity so Levico Runners sees who was there."
    )
    assert text_of(event, "ada", "it") == (
        "Eri a Lake loop? Aggiungi la tua attività: Levico Runners vedrà chi c'era."
    )
    assert data_of(event, uuid4(), "ada") == {
        "kind": "group_run_attended_ask",
        "group_run_id": str(group_run_id),
    }
    # Of nobody's doing, and never in the daily email.
    assert "group_run_attended_ask" in OWN_KINDS
    assert "group_run_attended_ask" not in EMAIL_KINDS


def test_the_server_turns_the_push_on_only_with_1() -> None:
    assert ask_from_env({}) is False
    assert ask_from_env({ASK_VARIABLE: ""}) is False
    assert ask_from_env({ASK_VARIABLE: "true"}) is False
    assert ask_from_env({ASK_VARIABLE: " 1 "}) is True


def test_the_endpoints_want_a_session(client: TestClient) -> None:
    some = str(uuid4())
    for method, path in (
        ("GET", f"/group-runs/{some}/attended"),
        ("PUT", f"/group-runs/{some}/attended"),
        ("POST", f"/group-runs/{some}/attended/no"),
        ("DELETE", f"/group-runs/{some}/attended"),
        ("DELETE", f"/group-runs/{some}/attended/{uuid4()}"),
        ("GET", f"/groups/{some}/outings/attended"),
    ):
        answer = client.request(method, path, json={"key": "abcdefgh1"})
        assert answer.status_code == 401, (method, path)


# --- Who may ---


def test_only_the_members_of_the_group_reach_it(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    dan = people["dan"]
    # A group run without a group keeps nobody.
    alone = client.post("/group-runs", json=asked(), headers=dan)
    assert alone.status_code == 201, alone.text
    ran(client, wall, dan, "danrun001")
    for answer in (
        attended(client, dan, people["outing"]),
        add(client, dan, people["outing"], "danrun001"),
        refuse(client, dan, people["outing"], "danrun001"),
        client.delete(f"/group-runs/{people['outing']}/attended", headers=dan),
        attended(client, people["bea"], str(uuid4())),
    ):
        assert error(answer, 404, "http_error") == NO_GROUP_RUN
    assert error(attended(client, dan, alone.json()["id"]), 404, "http_error")


def test_any_member_adds_its_own_activity_once_started(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    outing_id = people["outing"]
    # cleo never said «I'm going»: a member all the same (the user's choice D1).
    wall.t = START - MINUTE
    body = seen(client, people["cleo"], outing_id)
    assert body["status"] == "upcoming" and body["may_add"] is False
    ran(client, wall, people["cleo"], "cleorun01")
    body = seen(client, people["cleo"], outing_id)
    assert body["may_add"] is True and keys(body) == ["cleorun01"]
    after = added(client, people["cleo"], outing_id, "cleorun01")
    assert who(after) == ["cleo"] and after["count"] == 1 and after["fitting"] == []
    (one,) = after["people"]
    assert one["activity"] == "hiking" and one["mine"] and one["may_remove"]
    assert 450 <= one["distance_m"] <= 550 and len(one["line"]) >= 2
    assert one["post_id"] is None  # an activity without a post stays private
    # Never a time, a pace or a heart rate: only these.
    assert set(one) == {
        "person",
        "activity",
        "distance_m",
        "line",
        "post_id",
        "mine",
        "may_remove",
    }
    # The other members see it, without the right to remove it.
    (theirs,) = seen(client, people["bea"], outing_id)["people"]
    assert theirs["person"]["username"] == "cleo"
    assert not theirs["mine"] and not theirs["may_remove"]
    # The admin may remove it.
    (admins,) = seen(client, people["ada"], outing_id)["people"]
    assert admins["may_remove"]


def test_never_before_the_start_nor_on_an_outing_cancelled(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    bea, ada = people["bea"], people["ada"]
    ran(client, wall, bea, "bearun001")
    wall.t = START - MINUTE
    assert error(
        add(client, bea, people["outing"], "bearun001"), 409, "http_error"
    ) == (NOT_STARTED)
    wall.t = NOW
    later = outing(client, ada, people["group"], title="Later")
    cancelled = client.delete(f"/group-runs/{later['id']}", headers=ada)
    assert cancelled.status_code == 204, cancelled.text
    wall.t = START + 2 * HOUR
    assert error(add(client, bea, later["id"], "bearun001"), 409, "http_error") == (
        CANCELLED
    )
    body = seen(client, bea, later["id"])
    assert body["status"] == "cancelled" and body["people"] == []


def test_until_thirty_days_after_the_start(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    bea = people["bea"]
    ran(client, wall, bea, "bearun001")
    wall.t = START + KEPT_FOR + MINUTE
    assert error(add(client, bea, people["outing"], "bearun001"), 422) == TOO_LATE
    assert seen(client, bea, people["outing"])["fitting"] == []
    wall.t = START + KEPT_FOR
    added(client, bea, people["outing"], "bearun001")


def test_only_an_activity_of_its_time_and_place(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    bea, outing_id = people["bea"], people["outing"]
    # An hour before the start to three hours after it.
    ran(client, wall, bea, "early0001", started=-HOUR - MINUTE)
    ran(client, wall, bea, "early0002", started=-HOUR + MINUTE)
    ran(client, wall, bea, "late00001", started=3 * HOUR + MINUTE)
    # Within 1 km of the meeting point. Each line runs 0.0045° to the north:
    # the far one comes within 0.0100° of latitude (about 1110 m), the near
    # one within 0.0085° (about 945 m).
    ran(client, wall, bea, "far000001", near=(MEETING[0] - 0.0145, MEETING[1]))
    ran(client, wall, bea, "near00001", near=(MEETING[0] - 0.0130, MEETING[1]))
    # The sport is not checked.
    ran(client, wall, bea, "bike00001", started=20 * MINUTE, activity="cycling")
    assert keys(seen(client, bea, outing_id)) == ["bike00001", "near00001", "early0002"]
    for wrong in ("early0001", "late00001", "far000001"):
        assert error(add(client, bea, outing_id, wrong), 422) == DOESNT_FIT
    added(client, bea, outing_id, "bike00001")


def test_only_one_s_own_activity_by_its_key(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    ran(client, wall, people["cleo"], "cleorun01")
    # bea names cleo's key: the owner is in the WHERE, as for no activity.
    answer = add(client, people["bea"], people["outing"], "cleorun01")
    assert error(answer, 404, "http_error") == NO_RUN
    answer = refuse(client, people["bea"], people["outing"], "cleorun01")
    assert error(answer, 404, "http_error") == NO_RUN
    assert attendance(database) == []


def test_one_activity_each_and_one_outing_an_activity(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea, ada = people["bea"], people["ada"]
    ran(client, wall, bea, "bearun001")
    ran(client, wall, bea, "bearun002", started=30 * MINUTE)
    added(client, bea, people["outing"], "bearun001")
    # Another activity replaces the first.
    added(client, bea, people["outing"], "bearun002")
    assert attendance(database) == [("bea", "bearun002")]
    # A second outing at the same time and place: the activity is taken.
    wall.t = NOW
    other = outing(client, ada, people["group"], title="Same morning")
    wall.t = START + 2 * HOUR
    assert error(add(client, bea, other["id"], "bearun002"), 409, "http_error") == USED
    assert keys(seen(client, bea, other["id"])) == ["bearun001"]


def test_no_is_not_asked_again_and_yes_after_it_counts(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea, outing_id = people["bea"], people["outing"]
    ran(client, wall, bea, "bearun001")
    assert refuse(client, bea, outing_id, "bearun001").status_code == 204
    assert refuse(client, bea, outing_id, "bearun001").status_code == 204
    body = seen(client, bea, outing_id)
    assert body["fitting"] == [] and body["may_add"] is True
    # «I was there» with it all the same.
    added(client, bea, outing_id, "bearun001")
    assert rows(database, "SELECT * FROM group_run_attended_no") == []


# --- Removed ---


def test_its_owner_removes_it_whenever(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea, outing_id = people["bea"], people["outing"]
    ran(client, wall, bea, "bearun001")
    added(client, bea, outing_id, "bearun001")
    wall.t = START + KEPT_FOR + DAY
    answer = client.delete(f"/group-runs/{outing_id}/attended", headers=bea)
    assert answer.status_code == 204, answer.text
    assert attendance(database) == []
    # Twice is once.
    answer = client.delete(f"/group-runs/{outing_id}/attended", headers=bea)
    assert answer.status_code == 204, answer.text
    # Even once the outing is out of sight: bea blocks ada, the organiser and
    # the group's admin.
    wall.t = START + 2 * HOUR
    added(client, bea, outing_id, "bearun001")
    block(client, bea, people["ada"])
    assert error(attended(client, bea, outing_id), 404, "http_error")
    answer = client.delete(f"/group-runs/{outing_id}/attended", headers=bea)
    assert answer.status_code == 204, answer.text
    assert attendance(database) == []


def test_the_admins_remove_another_s_and_it_is_not_offered_again(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea, cleo, ada, outing_id = (
        people["bea"],
        people["cleo"],
        people["ada"],
        people["outing"],
    )
    ran(client, wall, bea, "bearun001")
    added(client, bea, outing_id, "bearun001")
    path = f"/group-runs/{outing_id}/attended/{public_id(client, bea)}"
    # A member who is not an admin: the role is in the WHERE.
    assert error(client.delete(path, headers=cleo), 403, "http_error") == NOT_AN_ADMIN
    assert attendance(database) == [("bea", "bearun001")]
    # Outside the group: as for an outing that is not there.
    assert error(client.delete(path, headers=people["dan"]), 404, "http_error")
    assert client.delete(path, headers=ada).status_code == 204
    assert attendance(database) == []
    assert error(client.delete(path, headers=ada), 404, "http_error")
    assert seen(client, bea, outing_id)["fitting"] == []
    # A co-admin too; never across a block, as for one not there.
    assert role(client, ada, people["group"], cleo, "coadmin").status_code == 204
    ran(client, wall, bea, "bearun002", started=20 * MINUTE)
    added(client, bea, outing_id, "bearun002")
    block(client, bea, cleo)
    assert error(client.delete(path, headers=cleo), 404, "http_error")
    assert attendance(database) == [("bea", "bearun002")]
    unblocked = client.delete(f"/users/{public_id(client, cleo)}/block", headers=bea)
    assert unblocked.status_code == 204, unblocked.text
    assert client.delete(path, headers=cleo).status_code == 204
    assert attendance(database) == []


@pytest.mark.parametrize("how", ["leaves", "removed"])
def test_who_leaves_the_group_loses_its_activities_there(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    database: Database,
    how: str,
) -> None:
    bea, ada = people["bea"], people["ada"]
    ran(client, wall, bea, "bearun001")
    added(client, bea, people["outing"], "bearun001")
    ran(client, wall, ada, "adarun001")
    added(client, ada, people["outing"], "adarun001")
    if how == "leaves":
        answer = client.delete(f"/groups/{people['group']}/membership", headers=bea)
    else:
        answer = client.delete(
            f"/groups/{people['group']}/members/{public_id(client, bea)}", headers=ada
        )
    assert answer.status_code == 204, answer.text
    assert attendance(database) == [("ada", "adarun001")]
    assert who(seen(client, people["cleo"], people["outing"])) == ["ada"]


def test_the_activity_and_the_account_take_it_with_them(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea, cleo = people["bea"], people["cleo"]
    ran(client, wall, bea, "bearun001")
    added(client, bea, people["outing"], "bearun001")
    ran(client, wall, cleo, "cleorun01")
    added(client, cleo, people["outing"], "cleorun01")
    assert refuse(client, cleo, people["outing"], "cleorun01").status_code == 204
    assert client.delete("/me/activities/bearun001", headers=bea).status_code == 204
    assert attendance(database) == [("cleo", "cleorun01")]
    assert client.delete("/me", headers=cleo).status_code == 204
    for table in (
        "group_run_attended",
        "group_run_attended_no",
        "group_run_attended_asked",
    ):
        assert rows(database, f"SELECT * FROM {table}") == []


# --- Who sees what ---


def test_a_block_either_way_leaves_it_out(
    client: TestClient, wall: WallClock, people: dict[str, Any]
) -> None:
    bea, cleo = people["bea"], people["cleo"]
    ran(client, wall, bea, "bearun001")
    added(client, bea, people["outing"], "bearun001")
    ran(client, wall, cleo, "cleorun01")
    added(client, cleo, people["outing"], "cleorun01")
    block(client, cleo, bea)
    # Either way: neither sees the other.
    body = seen(client, cleo, people["outing"])
    assert who(body) == ["cleo"] and body["count"] == 1
    body = seen(client, bea, people["outing"])
    assert who(body) == ["bea"] and body["count"] == 1
    assert sorted(who(seen(client, people["ada"], people["outing"]))) == ["bea", "cleo"]


def test_a_hidden_account_is_left_out(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea = people["bea"]
    ran(client, wall, bea, "bearun001")
    added(client, bea, people["outing"], "bearun001")
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = %s WHERE username = 'bea'", (NOW,))
    body = seen(client, people["cleo"], people["outing"])
    assert body["people"] == [] and body["count"] == 0


def test_a_post_shows_only_when_seen_and_a_hidden_one_hides_it(
    client: TestClient, wall: WallClock, people: dict[str, Any], database: Database
) -> None:
    bea, cleo = people["bea"], people["cleo"]
    ran(client, wall, bea, "bearun001")
    post = client.put(
        "/me/activities/bearun001/drawing",
        json={"title": "Dawn", "public": True},
        headers=bea,
    )
    assert post.status_code == 200, post.text
    added(client, bea, people["outing"], "bearun001")
    (theirs,) = seen(client, cleo, people["outing"])["people"]
    assert theirs["post_id"] == post.json()["id"]
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = %s", (NOW,))
    assert seen(client, cleo, people["outing"])["people"] == []
    # Its owner still sees it.
    assert who(seen(client, bea, people["outing"])) == ["bea"]


def test_from_outside_only_how_many(client: TestClient, wall: WallClock) -> None:
    ada = user(client, "ada")
    bea = user(client, "bea")
    dan = user(client, "dan")
    group_id = group_of(client, ada, access="public")
    member_of(client, ada, group_id, bea)
    everyone = outing(client, ada, group_id, visibility="everyone", title="Open")
    members = outing(client, ada, group_id, title="Members")
    ran(client, wall, bea, "bearun001")
    ran(client, wall, bea, "bearun002", started=20 * MINUTE)
    added(client, bea, everyone["id"], "bearun001")
    added(client, bea, members["id"], "bearun002")
    # dan, outside: no names, no lines; the number of the outing it sees.
    assert error(attended(client, dan, everyone["id"]), 404, "http_error")
    counts = client.get(f"/groups/{group_id}/outings/attended", headers=dan)
    assert counts.status_code == 200, counts.text
    assert counts.json()["outings"] == [{"group_run_id": everyone["id"], "count": 1}]
    # A member: both.
    inside = client.get(f"/groups/{group_id}/outings/attended", headers=bea)
    assert sorted(one["count"] for one in inside.json()["outings"]) == [1, 1]
    assert len(inside.json()["outings"]) == 2
    # A group it does not see, or not there: nothing.
    nothing = client.get(f"/groups/{uuid4()}/outings/attended", headers=dan)
    assert nothing.status_code == 200 and nothing.json()["outings"] == []


# --- The push ---


def test_the_push_goes_once_to_who_went_and_has_an_activity_that_fits(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    expo: FakeExpo,
    database: Database,
) -> None:
    ada, bea, cleo = people["ada"], people["bea"], people["cleo"]
    ran(client, wall, bea, "bearun001")  # went, with an activity
    ran(client, wall, cleo, "cleorun01")  # an activity, never said «I'm going»
    # The organiser goes always; its activity is far from the start.
    ran(client, wall, ada, "adarun001", near=(MEETING[0] + 0.05, MEETING[1]))
    them = asker(database, wall, client)
    expo.sent.clear()
    wall.t = START + 3 * HOUR - MINUTE  # not over yet
    assert them.ask_all() == []
    wall.t = START + 3 * HOUR + MINUTE
    told = them.ask_all()
    assert [str(one) for one, _ in told] == [people["outing"]]
    assert sent_to(expo, "bea") == [
        f"Were you at {TITLE}? Add your activity so {GROUP} sees who was there."
    ]
    assert sent_to(expo, "cleo") == [] and sent_to(expo, "ada") == []
    ((_, _, data),) = [one for one in pushes(expo) if one[0] == phone("bea")]
    assert data == {"kind": "group_run_attended_ask", "group_run_id": people["outing"]}
    # Once: the next round and another process find it marked.
    expo.sent.clear()
    assert them.ask_all() == [] and pushes(expo) == []
    # Past a day after the end, nobody new.
    ran(client, wall, ada, "adarun002")
    wall.t = START + 27 * HOUR + MINUTE
    assert them.ask_all() == []


def test_the_organiser_is_asked_too_but_not_once_it_added_or_said_no(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    expo: FakeExpo,
    database: Database,
) -> None:
    ada, bea = people["ada"], people["bea"]
    ran(client, wall, ada, "adarun001")
    ran(client, wall, bea, "bearun001")
    added(client, bea, people["outing"], "bearun001")
    them = asker(database, wall, client)
    wall.t = START + 4 * HOUR
    expo.sent.clear()
    them.ask_all()
    assert len(sent_to(expo, "ada")) == 1 and sent_to(expo, "bea") == []
    # A «No» before the push: none. bea organises the second one.
    wall.t = NOW
    second = outing(client, bea, people["group"], title="Second")
    ran(client, wall, bea, "bearun002", started=40 * MINUTE)
    assert refuse(client, bea, second["id"], "bearun002").status_code == 204
    expo.sent.clear()
    wall.t = START + 4 * HOUR
    assert them.ask_all() == []


def test_muted_or_left_no_push(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    expo: FakeExpo,
    database: Database,
) -> None:
    bea, cleo = people["bea"], people["cleo"]
    going(client, cleo, people["outing"])
    ran(client, wall, bea, "bearun001")
    ran(client, wall, cleo, "cleorun01")
    assert client.put(f"/groups/{people['group']}/mute", headers=bea).status_code == 204
    left = client.delete(f"/groups/{people['group']}/membership", headers=cleo)
    assert left.status_code == 204, left.text
    them = asker(database, wall, client)
    wall.t = START + 4 * HOUR
    expo.sent.clear()
    assert them.ask_all() == []
    assert pushes(expo) == []
    # And the server off: nothing, whoever went.
    off = GroupRunAttended(database, wall, lambda: None)
    assert off.ask_all() == []


def test_with_the_variable_empty_the_app_sends_nothing(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    expo: FakeExpo,
    database: Database,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The app as the server starts it: its clock's rounds ask only with
    SHAPEROUTE_WHO_WAS_THERE_ASK=1 (the Coordinatore's condition)."""
    ran(client, wall, people["bea"], "bearun001")  # went, with an activity

    def rounds_of_a_new_app() -> None:
        app = create_app(
            FileSource(Path("unused.graphml")),
            accounts=Accounts(database, now=wall, hasher=FAST_HASHER),
            run_places=PlaceNames(None),
        )
        app.state.pusher = sending(database, expo)
        clock: GroupRunClock = app.state.group_run_clock
        for more in clock.rounds:
            more()

    wall.t = START + 4 * HOUR
    expo.sent.clear()
    for empty in ("", None):
        if empty is None:
            monkeypatch.delenv(ASK_VARIABLE, raising=False)
        else:
            monkeypatch.setenv(ASK_VARIABLE, empty)
        rounds_of_a_new_app()
        assert pushes(expo) == []
    assert rows(database, "SELECT * FROM group_run_attended_asked") == []
    monkeypatch.setenv(ASK_VARIABLE, "1")
    rounds_of_a_new_app()
    assert len(sent_to(expo, "bea")) == 1


# --- The copy of one's data ---


def test_the_copy_of_one_s_data_holds_only_one_s_own_rows(
    client: TestClient,
    wall: WallClock,
    people: dict[str, Any],
    database: Database,
    tmp_path: Path,
) -> None:
    bea, cleo, ada = people["bea"], people["cleo"], people["ada"]
    ran(client, wall, bea, "bearun001")
    added(client, bea, people["outing"], "bearun001")
    ran(client, wall, cleo, "cleorun01")
    added(client, cleo, people["outing"], "cleorun01")
    ran(client, wall, bea, "bearun002", started=30 * MINUTE)
    assert refuse(client, bea, people["outing"], "bearun002").status_code == 204
    ran(client, wall, ada, "adarun001")
    assert refuse(client, ada, people["outing"], "adarun001").status_code == 204
    (bea_row,) = rows(database, "SELECT id FROM users WHERE username = 'bea'")
    path = tmp_path / "copy.zip"
    build(database, bea_row["id"], path, 50_000_000, None)
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()

        def table(name: str) -> list[dict[str, Any]]:
            member = f"data/{name}.json"
            return list(json.loads(archive.read(member))) if member in names else []

        # Two rows on the outing, bea's and cleo's; two «No», bea's and
        # ada's: only bea's.
        assert len(rows(database, "SELECT * FROM group_run_attended")) == 2
        assert len(table("group_run_attended")) == 1
        assert len(rows(database, "SELECT * FROM group_run_attended_no")) == 2
        assert len(table("group_run_attended_no")) == 1
        assert b"cleorun01" not in b"".join(archive.read(one) for one in names)
