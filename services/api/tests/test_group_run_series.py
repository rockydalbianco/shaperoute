"""The repeating outings of a group (TASK-610, ADR-0473,
docs/tasks/TASK-610.md): the rule on the clock of the phone of who created
it, across the change of the clocks; the admin and the co-admins only; the
limits; the next two dates, made at the creation and by the clock's round,
never twice and never in the past; one push when a series is born, none
after; «This and the next dates» changed or stopped, each one who goes told
once; a date changed alone kept; who leaves the group stops its series; the
Feed's row with the next date only. In a real PostgreSQL, Expo faked; the
rule's arithmetic without a database. One test for each rule.
"""

from __future__ import annotations

import json
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_group_outings import (
    group_of,
    member_of,
    outing,
    outing_asked,
    route_outing,
    row_of,
    sent_to,
    user,
)
from test_group_runs import (
    DAY,
    FIXTURES,
    NOW,
    Headers,
    WallClock,
    asked,
    block,
    error,
    going,
    public_id,
    rows,
    sending,
)
from test_push import FAST_HASHER, FakeExpo

from shaperoute_api.accounts import AccountError, Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.group_run_series import (
    GROUP_NEEDED,
    HORIZON,
    MAX_SERIES_OF_ACCOUNT,
    MAX_SERIES_OF_GROUP,
    NO_SERIES,
    NOT_AN_ADMIN,
    TOO_MANY_IN_GROUP,
    TOO_MANY_OF_YOURS,
    ZONE_WRONG,
    GroupRunSeries,
    GroupRunSeriesBody,
    next_numbers,
    slot,
    zone_of,
)
from shaperoute_api.group_runs import (
    MAX_UPCOMING,
    TOO_MANY,
    WHEN_WRONG,
    GroupRunClock,
    GroupRuns,
)
from shaperoute_api.push import TEXTS, PushEvent, text_of

ROME = ZoneInfo("Europe/Rome")
WEEK = timedelta(days=7)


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


# --- Without the database ---


def test_19_00_stays_19_00_when_the_clocks_change() -> None:
    spring = date(2027, 3, 23)  # a Tuesday; the clocks go forward on the 28th
    assert slot(spring, 1, time(19), ROME, 0) == datetime(2027, 3, 23, 18, tzinfo=UTC)
    assert slot(spring, 1, time(19), ROME, 1) == datetime(2027, 3, 30, 17, tzinfo=UTC)
    autumn = date(2026, 10, 20)  # back on the 25th
    assert slot(autumn, 1, time(19), ROME, 0) == datetime(2026, 10, 20, 17, tzinfo=UTC)
    assert slot(autumn, 1, time(19), ROME, 1) == datetime(2026, 10, 27, 18, tzinfo=UTC)
    # Every 2 weeks.
    assert slot(autumn, 2, time(19), ROME, 1) == datetime(2026, 11, 3, 18, tzinfo=UTC)


def test_a_skipped_time_moves_on_and_a_double_time_is_the_first() -> None:
    # 02:30 does not exist on 2027-03-28: the instant of 02:30 before the
    # jump, 03:30 after it.
    skipped = slot(date(2027, 3, 28), 1, time(2, 30), ROME, 0)
    assert skipped == datetime(2027, 3, 28, 1, 30, tzinfo=UTC)
    assert skipped.astimezone(ROME).time() == time(3, 30)
    # 02:30 comes twice on 2026-10-25: the first, still in summer time.
    double = slot(date(2026, 10, 25), 1, time(2, 30), ROME, 0)
    assert double == datetime(2026, 10, 25, 0, 30, tzinfo=UTC)


def test_the_next_numbers_are_the_next_dates_after_now() -> None:
    first = date(2026, 11, 3)  # 19:00 in Rome is 18:00 UTC
    at = datetime(2026, 11, 3, 17, tzinfo=UTC)
    assert next_numbers(first, 1, time(19), ROME, at) == [0, 1]
    assert next_numbers(first, 1, time(19), ROME, at + timedelta(hours=1)) == [1, 2]
    later = datetime(2026, 12, 9, tzinfo=UTC)  # five weeks on, a Wednesday
    assert next_numbers(first, 1, time(19), ROME, later) == [6, 7]
    assert next_numbers(first, 2, time(19), ROME, later) == [3, 4]


def test_only_a_known_time_zone() -> None:
    assert zone_of("Europe/Rome") == ROME
    for wrong in ("", "Mars/Olympus", "../etc/passwd", "/etc/localtime", "x" * 65):
        with pytest.raises(AccountError) as raised:
            zone_of(wrong)
        assert raised.value.status == 422


def test_the_push_of_a_new_series_says_how_often() -> None:
    for every in (1, 2):
        texts = TEXTS[f"group_outing_new_every_{every}"]
        assert set(texts) == {"en", "de", "it", "es", "fr"}
        event = PushEvent(
            "group_outing_new",
            1,
            2,
            text="Lake loop",
            group_run_id=uuid4(),
            names={"en": "Levico Runners"},
            number=every,
        )
        for language in texts:
            said = text_of(event, "ada", language)
            assert "Lake loop" in said and "Levico Runners" in said
    weekly = PushEvent("group_outing_new", 1, 2, text="T", names={"en": "G"}, number=1)
    assert text_of(weekly, "ada", "it") == (
        "ada ha organizzato un'uscita ogni settimana in G: T"
    )
    # A single outing keeps its text.
    single = PushEvent("group_outing_new", 1, 2, text="T", names={"en": "G"})
    assert text_of(single, "ada", "en") == "ada planned a new outing in G: T"


# --- Helpers ---


def series_asked(group_id: str, **changes: Any) -> dict[str, Any]:
    """Every week from the example outing without a route, a day after NOW
    (Tuesday 2026-11-03, 13:00 in Rome)."""
    return {
        "outing": outing_asked(group_id),
        "every_weeks": 1,
        "time_zone": "Europe/Rome",
        **changes,
    }


def create_series(
    client: TestClient, headers: Headers, group_id: str, **changes: Any
) -> Any:
    return client.post(
        "/group-run-series", json=series_asked(group_id, **changes), headers=headers
    )


def series(
    client: TestClient, headers: Headers, group_id: str, **changes: Any
) -> dict[str, Any]:
    answer = create_series(client, headers, group_id, **changes)
    assert answer.status_code == 201, answer.text
    return dict(answer.json())


def dates(database: Database, series_id: str) -> list[dict[str, Any]]:
    return rows(
        database,
        "SELECT id::text, series_n, starts_at, title, cancelled_at, series_own"
        " FROM group_runs WHERE series_id = %s ORDER BY series_n",
        series_id,
    )


def clock_round(client: TestClient) -> None:
    clock: GroupRunClock = client.app.state.group_run_clock  # type: ignore[attr-defined]
    assert clock.rounds
    for more in clock.rounds:
        more()


def coadmin(client: TestClient, admin: Headers, group_id: str, who: Headers) -> None:
    answer = client.put(
        f"/groups/{group_id}/members/{public_id(client, who)}/role",
        json={"role": "coadmin"},
        headers=admin,
    )
    assert answer.status_code == 204, answer.text


# --- The routes ---


def test_the_routes_want_a_session(client: TestClient) -> None:
    some = str(uuid4())
    for method, path in (
        ("POST", "/group-run-series"),
        ("GET", f"/group-run-series/{some}"),
        ("PUT", f"/group-run-series/{some}"),
        ("DELETE", f"/group-run-series/{some}"),
    ):
        answer = client.request(method, path, json={})
        assert answer.status_code == 401, (method, path)


def test_the_admin_creates_a_series_with_its_next_two_dates(
    client: TestClient, database: Database
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    made = series(client, ada, group_id)
    assert made["series"] == {
        "id": made["series"]["id"],
        "group_id": group_id,
        "every_weeks": 1,
        "weekday": 2,
        "local_time": "13:00",
        "time_zone": "Europe/Rome",
        "title": "Cima Tosa at dawn",
        "stopped": False,
        "may_change": True,
        "may_stop": True,
    }
    assert made["group_run"]["starts_at"] == "2026-11-03T12:00:00Z"
    # Each date says its series and its number; an outing alone, none.
    assert made["group_run"]["series_id"] == made["series"]["id"]
    assert made["group_run"]["series_n"] == 0
    assert made["group_run"]["series_every_weeks"] == 1
    alone = outing(client, ada, group_id, title="Alone")
    assert alone["series_id"] is None and alone["series_n"] is None
    assert alone["series_every_weeks"] is None
    kept = dates(database, made["series"]["id"])
    assert [one["series_n"] for one in kept] == [0, 1]
    assert kept[0]["id"] == made["group_run"]["id"]
    assert kept[1]["starts_at"] == datetime(2026, 11, 10, 12, tzinfo=UTC)
    assert (
        client.get(f"/group-run-series/{made['series']['id']}", headers=ada).json()
        == made["series"]
    )
    # A route repeats too, every 2 weeks.
    body = {
        "outing": asked(group_id=group_id, visibility="group"),
        "every_weeks": 2,
        "time_zone": "Europe/Rome",
    }
    answer = client.post("/group-run-series", json=body, headers=ada)
    assert answer.status_code == 201, answer.text
    other = dates(database, answer.json()["series"]["id"])
    assert other[1]["starts_at"] - other[0]["starts_at"] == 2 * WEEK
    # The rhythm on every date, in the lists too (one query: a LEFT JOIN).
    later = client.get(f"/group-runs/{other[1]['id']}", headers=ada).json()
    assert later["series_every_weeks"] == 2
    listed = client.get(f"/groups/{group_id}/outings", headers=ada).json()
    rhythms = {one["id"]: one["series_every_weeks"] for one in listed["upcoming"]}
    assert rhythms[kept[1]["id"]] == 1 and rhythms[alone["id"]] is None


def test_only_the_admin_and_the_co_admins_of_the_group(client: TestClient) -> None:
    ada = user(client, "ada")
    bea = user(client, "bea")
    dan = user(client, "dan")
    eve = user(client, "eve")
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    member_of(client, ada, group_id, dan)
    answer = create_series(client, bea, group_id)
    assert error(answer, 403, "http_error") == NOT_AN_ADMIN
    coadmin(client, ada, group_id, dan)
    assert create_series(client, dan, group_id).status_code == 201
    # Not in the group: as for a group that is not there.
    assert create_series(client, eve, group_id).status_code == 404
    # A group run without a group does not repeat.
    answer = client.post(
        "/group-run-series",
        json={"outing": asked(), "every_weeks": 1, "time_zone": "Europe/Rome"},
        headers=ada,
    )
    assert error(answer, 422) == GROUP_NEEDED
    answer = create_series(client, ada, group_id, time_zone="Mars/Olympus")
    assert error(answer, 422) == ZONE_WRONG
    answer = create_series(client, ada, group_id, every_weeks=3)
    assert answer.status_code == 422


def test_the_limits_per_account_and_per_group(client: TestClient) -> None:
    ada = user(client, "ada")
    dan = user(client, "dan")
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, dan)
    coadmin(client, ada, group_id, dan)
    mine = [
        series(client, ada, group_id)["series"]["id"]
        for _ in range(MAX_SERIES_OF_ACCOUNT)
    ]
    answer = create_series(client, ada, group_id)
    assert error(answer, 422) == TOO_MANY_OF_YOURS
    for _ in range(MAX_SERIES_OF_GROUP - MAX_SERIES_OF_ACCOUNT):
        series(client, dan, group_id)
    answer = create_series(client, dan, group_id)
    assert error(answer, 422) == TOO_MANY_IN_GROUP
    # A stopped series counts no more.
    path = f"/group-run-series/{mine[0]}"
    assert client.delete(path, headers=ada).status_code == 204
    assert create_series(client, dan, group_id).status_code == 201


def test_the_dates_of_a_series_are_not_counted_as_single_outings(
    client: TestClient,
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    for _ in range(MAX_SERIES_OF_ACCOUNT):
        series(client, ada, group_id)
    for n in range(10):
        outing(client, ada, group_id, title=f"Single {n}")


def test_the_members_are_told_once_when_a_series_is_born(
    client: TestClient, expo: FakeExpo, wall: WallClock
) -> None:
    ada = user(client, "ada", push=True)
    bea = user(client, "bea", push=True)
    cleo = user(client, "cleo", push=True)
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    member_of(client, ada, group_id, cleo)
    assert client.put(f"/groups/{group_id}/mute", headers=cleo).status_code == 204
    expo.sent.clear()
    series(client, ada, group_id, every_weeks=2)
    assert sent_to(expo, "bea") == [
        "ada planned an outing every 2 weeks in Dolomites Saturday Hikers:"
        " Cima Tosa at dawn"
    ]
    assert sent_to(expo, "ada") == []
    assert sent_to(expo, "cleo") == []  # muted
    # The dates made after it tell nobody.
    expo.sent.clear()
    wall.t = NOW + 3 * WEEK
    clock_round(client)
    assert expo.sent == []


def test_the_clock_makes_the_next_dates_once_and_never_in_the_past(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    series_id = series(client, ada, group_id)["series"]["id"]
    # Five weeks and two days later, a Wednesday: the dates 2 to 5 were
    # never made and are past; 6 and 7 are next, made once in two rounds.
    wall.t = NOW + 5 * WEEK + 2 * DAY
    clock_round(client)
    clock_round(client)
    kept = dates(database, series_id)
    assert [one["series_n"] for one in kept] == [0, 1, 6, 7]
    assert kept[2]["starts_at"] == datetime(2026, 12, 15, 12, tzinfo=UTC)
    # 15 minutes before date 8: too soon to make it; date 9 is made.
    wall.t = datetime(2026, 12, 29, 11, 45, tzinfo=UTC)
    clock_round(client)
    assert [one["series_n"] for one in dates(database, series_id)] == [0, 1, 6, 7, 9]


def test_a_series_across_the_change_of_the_clocks(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    wall.t = datetime(2027, 3, 20, 12, tzinfo=UTC)
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    first = {
        **outing_asked(group_id),
        "starts_at": "2027-03-23T19:00:00+01:00",
    }
    answer = client.post(
        "/group-run-series",
        json={"outing": first, "every_weeks": 1, "time_zone": "Europe/Rome"},
        headers=ada,
    )
    assert answer.status_code == 201, answer.text
    kept = dates(database, answer.json()["series"]["id"])
    assert [one["starts_at"] for one in kept] == [
        datetime(2027, 3, 23, 18, tzinfo=UTC),
        datetime(2027, 3, 30, 17, tzinfo=UTC),  # 19:00 summer time
    ]


def test_this_and_the_next_dates_change_and_one_date_changed_alone_stays(
    client: TestClient, database: Database, expo: FakeExpo, wall: WallClock
) -> None:
    ada = user(client, "ada", push=True)
    bea = user(client, "bea", push=True)
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    series_id = series(client, ada, group_id)["series"]["id"]
    wall.t = NOW + WEEK  # Monday: the dates 1 and 2 are next
    clock_round(client)
    one, two = [d for d in dates(database, series_id) if d["series_n"] in (1, 2)]
    going(client, bea, one["id"])
    going(client, bea, two["id"])
    # Date 2 changed alone.
    answer = client.put(
        f"/group-runs/{two['id']}",
        json={
            "title": "Only this one",
            "starts_at": two["starts_at"].isoformat(),
            "destination": "Cima Tosa, normal route",
        },
        headers=ada,
    )
    assert answer.status_code == 200, answer.text
    expo.sent.clear()
    # From date 1: Wednesday at 18:30 in Rome, and a new title.
    body = {
        "from_group_run_id": one["id"],
        "title": "Evening loop",
        "starts_at": "2026-11-11T18:30:00+01:00",
        "destination": "Lake loop",
        "time_zone": "Europe/Rome",
    }
    path = f"/group-run-series/{series_id}"
    answer = client.put(path, json=body, headers=ada)
    assert answer.status_code == 200, answer.text
    assert answer.json()["weekday"] == 3 and answer.json()["local_time"] == "18:30"
    kept = {d["series_n"]: d for d in dates(database, series_id)}
    assert kept[1]["starts_at"] == datetime(2026, 11, 11, 17, 30, tzinfo=UTC)
    assert kept[1]["title"] == "Evening loop"
    assert kept[2]["title"] == "Only this one" and kept[2]["series_own"]
    # bea goes to both, one moved: told once.
    assert len(sent_to(expo, "bea")) == 1
    # Only who created it changes it; a member does not see it to change.
    assert client.put(path, json=body, headers=bea).status_code == 404
    # The date must be of this series.
    other = outing(
        client, ada, group_id, title="Single", starts_at=(wall.t + DAY).isoformat()
    )
    answer = client.put(
        path, json={**body, "from_group_run_id": other["id"]}, headers=ada
    )
    assert answer.status_code == 422


def test_stopping_cancels_this_and_the_next_dates_and_makes_none_after(
    client: TestClient, database: Database, expo: FakeExpo, wall: WallClock
) -> None:
    ada = user(client, "ada", push=True)
    bea = user(client, "bea", push=True)
    dan = user(client, "dan", push=True)
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    member_of(client, ada, group_id, dan)
    coadmin(client, ada, group_id, dan)
    series_id = series(client, ada, group_id)["series"]["id"]
    zero, one = dates(database, series_id)
    going(client, bea, zero["id"])
    going(client, bea, one["id"])
    path = f"/group-run-series/{series_id}"
    # A plain member does not stop it.
    answer = client.delete(path, headers=bea)
    assert error(answer, 404, "http_error") == NO_SERIES
    expo.sent.clear()
    # A co-admin does, from date 1: date 0 stays.
    answer = client.delete(f"{path}?from_group_run_id={one['id']}", headers=dan)
    assert answer.status_code == 204, answer.text
    kept = dates(database, series_id)
    assert kept[0]["cancelled_at"] is None
    assert kept[1]["cancelled_at"] is not None
    assert len(sent_to(expo, "bea")) == 1
    assert len(sent_to(expo, "ada")) == 1  # its creator, stopped by another
    assert client.get(path, headers=ada).json()["stopped"] is True
    wall.t = NOW + 3 * WEEK
    clock_round(client)
    assert len(dates(database, series_id)) == 2
    # Stopped already: nothing changes, nobody is told again.
    expo.sent.clear()
    assert client.delete(path, headers=ada).status_code == 204
    assert expo.sent == []


def test_who_leaves_the_group_stops_its_series(
    client: TestClient, database: Database, expo: FakeExpo, wall: WallClock
) -> None:
    ada = user(client, "ada")
    bea = user(client, "bea", push=True)
    dan = user(client, "dan")
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    member_of(client, ada, group_id, dan)
    coadmin(client, ada, group_id, dan)
    series_id = series(client, dan, group_id)["series"]["id"]
    for one in dates(database, series_id):
        going(client, bea, one["id"])
    expo.sent.clear()
    assert (
        client.delete(f"/groups/{group_id}/membership", headers=dan).status_code == 204
    )
    # bea went to both dates: told once.
    assert len(sent_to(expo, "bea")) == 1
    assert (
        rows(
            database, "SELECT stopped_at FROM group_run_series WHERE id = %s", series_id
        )[0]["stopped_at"]
        is not None
    )
    assert all(one["cancelled_at"] is not None for one in dates(database, series_id))
    wall.t = NOW + 3 * WEEK
    clock_round(client)
    assert len(dates(database, series_id)) == 2


def test_a_hidden_first_date_makes_no_more(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    made = series(client, ada, group_id)
    with database.connect() as conn:
        conn.execute(
            "UPDATE group_runs SET hidden_at = %s WHERE id = %s",
            (NOW, made["group_run"]["id"]),
        )
    wall.t = NOW + 3 * WEEK
    clock_round(client)
    assert len(dates(database, made["series"]["id"])) == 2


def test_the_feed_row_shows_the_next_date_of_a_series_only(
    client: TestClient,
) -> None:
    ada = user(client, "ada")
    bea = user(client, "bea")
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    series(client, ada, group_id)
    route_outing(client, ada, group_id, title="Single", starts_in=2 * DAY)
    assert row_of(client, bea) == ["Cima Tosa at dawn", "Single"]
    # The group's page shows both dates.
    answer = client.get(f"/groups/{group_id}/outings", headers=bea)
    assert [one["title"] for one in answer.json()["upcoming"]].count(
        "Cima Tosa at dawn"
    ) == 2


def test_the_outings_of_before_have_no_series(
    client: TestClient, database: Database
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    outing(client, ada, group_id)
    outing(client, ada, group_id, title="Another")
    kept = rows(database, "SELECT series_id, series_n, series_own FROM group_runs")
    assert kept == [{"series_id": None, "series_n": None, "series_own": False}] * 2


def test_deleting_the_account_deletes_its_series(
    client: TestClient, database: Database
) -> None:
    ada = user(client, "ada")
    bea = user(client, "bea")
    group_id = group_of(client, ada, access="public")
    member_of(client, ada, group_id, bea)
    coadmin(client, ada, group_id, bea)
    series(client, bea, group_id)
    assert client.delete("/me", headers=bea).status_code == 204
    assert rows(database, "SELECT id FROM group_run_series") == []


def test_a_round_takes_a_few_series_checked_longest_ago_first(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    first = series(client, ada, group_id)["series"]["id"]
    second = series(client, ada, group_id)["series"]["id"]
    with database.connect() as conn:
        conn.execute(
            "UPDATE group_run_series SET checked_at = %s WHERE id = %s",
            (NOW - DAY, second),
        )
    # Wednesday after date 1: dates 2 and 3 are next, for each series.
    wall.t = NOW + WEEK + 2 * DAY
    runs = GroupRuns(database, wall)
    them = GroupRunSeries(database, wall, lambda: None, runs)
    them.extend_all(limit=1)
    assert [len(dates(database, one)) for one in (first, second)] == [2, 4]
    them.extend_all(limit=1)
    assert [len(dates(database, one)) for one in (first, second)] == [4, 4]


def test_stopping_a_series_from_a_later_date_makes_no_room_for_more(
    client: TestClient,
) -> None:
    """Create, then stop from date 1: date 0 stays and counts again, so the
    loop ends at MAX_UPCOMING instead of flooding the group."""
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    for _ in range(MAX_UPCOMING):
        made = series(client, ada, group_id)
        series_id = made["series"]["id"]
        one = [d for d in dates_of(client, series_id) if d["series_n"] == 1][0]
        answer = client.delete(
            f"/group-run-series/{series_id}?from_group_run_id={one['id']}",
            headers=ada,
        )
        assert answer.status_code == 204, answer.text
    assert error(create_series(client, ada, group_id), 422) == TOO_MANY
    answer = client.post("/group-runs", json=outing_asked(group_id), headers=ada)
    assert error(answer, 422) == TOO_MANY


def dates_of(client: TestClient, series_id: str) -> list[dict[str, Any]]:
    database: Database = client.app.state.accounts.database  # type: ignore[attr-defined]
    return dates(database, series_id)


def test_a_series_that_fails_does_not_stop_the_round(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    broken = series(client, ada, group_id)["series"]["id"]
    sound = series(client, ada, group_id)["series"]["id"]
    with database.connect() as conn:
        conn.execute(
            "UPDATE group_run_series SET time_zone = 'Mars/Olympus' WHERE id = %s",
            (broken,),
        )
    wall.t = NOW + WEEK + 2 * DAY
    clock_round(client)
    assert len(dates(database, broken)) == 2
    assert len(dates(database, sound)) == 4
    checked = rows(
        database,
        "SELECT checked_at FROM group_run_series WHERE id = %s",
        broken,
    )[0]["checked_at"]
    assert checked == wall.t


def test_an_admin_who_blocked_the_creator_still_stops_its_series(
    client: TestClient,
) -> None:
    ada = user(client, "ada")
    dan = user(client, "dan")
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, dan)
    coadmin(client, ada, group_id, dan)
    series_id = series(client, dan, group_id)["series"]["id"]
    block(client, ada, dan)
    path = f"/group-run-series/{series_id}"
    assert client.delete(path, headers=ada).status_code == 204


def test_a_hidden_group_makes_no_more_dates(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    series_id = series(client, ada, group_id)["series"]["id"]
    with database.connect() as conn:
        conn.execute("UPDATE groups SET hidden_at = %s WHERE id = %s", (NOW, group_id))
    wall.t = NOW + 3 * WEEK
    clock_round(client)
    assert len(dates(database, series_id)) == 2


def test_the_next_date_may_not_land_past_60_days(client: TestClient) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    made = series(client, ada, group_id)
    body = {
        "from_group_run_id": made["group_run"]["id"],
        "title": "Far away",
        "starts_at": (NOW + timedelta(days=59)).isoformat(),
        "destination": "Lake loop",
        "time_zone": "Europe/Rome",
    }
    path = f"/group-run-series/{made['series']['id']}"
    answer = client.put(path, json=body, headers=ada)
    assert error(answer, 422) == WHEN_WRONG
    body["starts_at"] = (NOW + timedelta(days=50)).isoformat()
    assert client.put(path, json=body, headers=ada).status_code == 200


def test_a_creator_back_to_a_plain_member_stops_its_series(
    client: TestClient, database: Database, expo: FakeExpo, wall: WallClock
) -> None:
    """The user's choice of 2026-12-16: only the admin and the co-admins
    have outings that repeat; the outings alone stay."""
    ada = user(client, "ada")
    bea = user(client, "bea", push=True)
    dan = user(client, "dan")
    group_id = group_of(client, ada)
    for who in (bea, dan):
        member_of(client, ada, group_id, who)
    coadmin(client, ada, group_id, dan)
    series_id = series(client, dan, group_id)["series"]["id"]
    alone = outing(client, dan, group_id, title="Alone")
    mine = series(client, ada, group_id)["series"]["id"]
    for one in dates(database, series_id):
        going(client, bea, one["id"])
    expo.sent.clear()
    answer = client.put(
        f"/groups/{group_id}/members/{public_id(client, dan)}/role",
        json={"role": "member"},
        headers=ada,
    )
    assert answer.status_code == 204, answer.text
    assert all(one["cancelled_at"] is not None for one in dates(database, series_id))
    assert len(sent_to(expo, "bea")) == 1
    assert (
        client.get(f"/group-runs/{alone['id']}", headers=dan).json()["status"]
        == "upcoming"
    )
    wall.t = NOW + 3 * WEEK
    clock_round(client)
    assert len(dates(database, series_id)) == 2
    # The admin who passes its role is a member then: its series stop too.
    answer = client.put(
        f"/groups/{group_id}/members/{public_id(client, bea)}/role",
        json={"role": "admin"},
        headers=ada,
    )
    assert answer.status_code == 204, answer.text
    assert (
        rows(database, "SELECT stopped_at FROM group_run_series WHERE id = %s", mine)[
            0
        ]["stopped_at"]
        is not None
    )


def test_moving_a_date_sooner_again_and_again_makes_no_more_dates(
    client: TestClient, database: Database
) -> None:
    """Never more than HORIZON dates to come at once: changing the series
    from its last date to the next hours, so that the date before it falls
    in the past under the new rule, adds none."""
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    series_id = series(client, ada, group_id)["series"]["id"]
    path = f"/group-run-series/{series_id}"
    for i in range(11):
        live = [d for d in dates(database, series_id) if d["cancelled_at"] is None]
        last = live[-1]
        body = {
            "from_group_run_id": last["id"],
            "title": "Sooner",
            "starts_at": (NOW + timedelta(hours=1 + i)).isoformat(),
            "destination": "Lake loop",
            "time_zone": "Europe/Rome",
        }
        answer = client.put(path, json=body, headers=ada)
        assert answer.status_code == 200, answer.text
        live = [d for d in dates(database, series_id) if d["cancelled_at"] is None]
        assert len(live) <= HORIZON


def test_after_the_first_date_a_round_leaves_exactly_two_dates_to_come(
    client: TestClient, database: Database, wall: WallClock
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada)
    series_id = series(client, ada, group_id)["series"]["id"]
    wall.t = datetime(2026, 11, 3, 13, tzinfo=UTC)  # date 0 is past
    clock_round(client)
    to_come = [
        one["series_n"]
        for one in dates(database, series_id)
        if one["cancelled_at"] is None and one["starts_at"] > wall.t
    ]
    assert to_come == [1, 2]


def test_the_example_is_the_body_of_a_series() -> None:
    whole = json.loads((FIXTURES / "group-run-series.json").read_text(encoding="utf-8"))
    assert set(whole) == set(GroupRunSeriesBody.model_fields)
    GroupRunSeriesBody.model_validate(whole)
