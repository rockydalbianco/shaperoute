"""Ice hockey in the API (TASK-692 part A, ADR-0505), in a real PostgreSQL: a
run without a track nor metres and its match, saved together on endpoints of
their own; the other matches, and the apps that do not know it, are as they
were."""

from __future__ import annotations

import json
import re
import shutil
import uuid
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, get_args

import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from route_engine.models import SUPPORTED_ACTIVITIES
from route_engine.walking import API_ACTIVITIES
from test_drawings import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api import ice_hockey_matches as hockey
from shaperoute_api.activities import (
    RECORD_ACTIVITIES,
    TRACKLESS_ACTIVITIES,
    RunActivity,
)
from shaperoute_api.court_matches import COURT_SPORTS
from shaperoute_api.data_copy import build
from shaperoute_api.db import Database, migrations
from shaperoute_api.group_runs import OUTING_SPORTS
from shaperoute_api.ice_hockey_matches import (
    IceHockeyListBody,
    IceHockeyMatchBody,
    IceHockeyMatchRequestBody,
    ice_hockey_totals,
)
from shaperoute_api.indoor_matches import INDOOR_COURT_SPORTS, INDOOR_SPORTS
from shaperoute_api.matches import MATCH_SPORTS
from shaperoute_api.personal_bests import SPORTS
from shaperoute_api.reads import OLD_APP, READS_HEADER, reads_from
from shaperoute_api.sports import SPORTS_BY_ACTIVITY
from shaperoute_api.strava import SPORT_TYPES

REPO = Path(__file__).resolve().parents[3]
SHARED = REPO / "packages" / "shared-types"
FIXTURES = SHARED / "fixtures"
CONTRACT = SHARED / "src" / "iceHockey.ts"
MIGRATION = "0141_ice_hockey.sql"
ICE = "ice_hockey"
KEY = "3c4d5e6f7a8b9c0d"
OTHER_KEY = "4d5e6f7a8b9c0d1e"
URL = f"/me/ice-hockey-matches/{KEY}"
SEASON = {"from": "2026-10-01", "to": "2027-04-30"}
# The app of today does not say `ice_hockey` until it has the pages (part B).
TODAY_APP = json.loads((FIXTURES / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
ICE_APP = f"{TODAY_APP},{ICE}"
Headers = dict[str, str]


def fixture(name: str) -> Any:
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


def example(**changes: Any) -> dict[str, Any]:
    return {**fixture("ice-hockey-match-request"), **changes}


def plain(**changes: Any) -> dict[str, Any]:
    """A match with its times and its final score alone."""
    whole = example()
    kept = {name: whole[name] for name in ("started_at", "ended_at")}
    return {**kept, "score": {"us": 3, "them": 2}, **changes}


def period(kind: str = "period", **changes: Any) -> dict[str, Any]:
    return {"kind": kind, **changes}


def penalty(**changes: Any) -> dict[str, Any]:
    return {"side": "us", "minutes": 2, **changes}


def reading(headers: Headers, kinds: str = ICE_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


@pytest.fixture(autouse=True)
def after_the_match(wall: WallClock) -> None:  # noqa: F811
    wall.t = datetime(2026, 12, 20, 21, 12, tzinfo=UTC)


# --- The contract, without a database ---


def test_it_is_a_sport_without_a_track() -> None:
    sport = SPORTS_BY_ACTIVITY[ICE]
    assert sport.trackless and not sport.record_only
    assert sport.zones is None and sport.bests is None and sport.gpx_type is None
    assert get_args(RunActivity)[-1] == TRACKLESS_ACTIVITIES[-1] == ICE
    assert ICE not in RECORD_ACTIVITIES


def test_no_route_no_best_no_strava_and_no_outing_of_a_group() -> None:
    for none_of_it in (
        API_ACTIVITIES,
        SUPPORTED_ACTIVITIES,
        SPORTS,
        SPORT_TYPES,
        OUTING_SPORTS,
    ):
        assert ICE not in none_of_it


def test_it_is_no_match_an_app_of_before_asks_for() -> None:
    for sports in (MATCH_SPORTS, COURT_SPORTS, INDOOR_SPORTS, INDOOR_COURT_SPORTS):
        assert ICE not in sports


def test_only_an_app_that_says_ice_hockey_and_trackless_reads_it() -> None:
    assert not OLD_APP.shows(ICE, tracked=False)
    assert not reads_from([TODAY_APP]).shows(ICE, tracked=False)
    assert not reads_from([ICE]).shows(ICE, tracked=False)
    assert reads_from([ICE_APP]).shows(ICE, tracked=False)


def test_the_contract_says_the_same_limits() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    for name, value in {
        "SCORE_MAX": hockey.MAX_SCORE,
        "COUNT_MAX": hockey.MAX_COUNT,
        "PERIODS_MAX": hockey.MAX_PERIODS,
        "OVERTIMES_MAX": hockey.MAX_OVERTIMES,
        "PERIOD_MAX_S": hockey.MAX_PERIOD_S,
        "PENALTIES_MAX": hockey.MAX_PENALTIES,
        "SHIRT_MAX": hockey.MAX_SHIRT,
        "SHIFTS_MAX": hockey.MAX_SHIFTS,
    }.items():
        assert f"ICE_HOCKEY_{name} = {value};" in contract
    assert "ICE_HOCKEY_MATCH_MAX_S = 6 * 60 * 60;" in contract
    assert hockey.MAX_MATCH.total_seconds() == 6 * 60 * 60
    positions = ", ".join(f'"{one}"' for one in get_args(hockey.Position))
    assert f"ICE_HOCKEY_POSITIONS = [{positions}]" in contract
    minutes = ", ".join(str(one) for one in get_args(hockey.PenaltyMinutes))
    assert f"ICE_HOCKEY_PENALTY_MINUTES = [{minutes}]" in contract
    lines = ", ".join(f"{kind}: {most}" for kind, most in hockey.LINES.items())
    assert f"ICE_HOCKEY_LINES = {{ {lines} }}" in contract
    assert tuple(hockey.LINES) == get_args(hockey.LineKind)


def test_the_examples_are_what_the_api_reads_and_answers() -> None:
    body = IceHockeyMatchRequestBody.model_validate(example())
    assert body.goals_in_play() == (3, 3)
    saved = IceHockeyMatchBody.model_validate(fixture("ice-hockey-match"))
    assert saved.model_dump(mode="json") == fixture("ice-hockey-match")
    season = fixture("ice-hockey-match-list")
    given = IceHockeyListBody.model_validate(
        {**season, "from_day": season["from"], "to_day": season["to"]}
    )
    assert ice_hockey_totals(given.matches) == given.totals


def test_a_match_is_its_times_and_its_score_alone() -> None:
    body = IceHockeyMatchRequestBody.model_validate(plain())
    # No clock stopped, no penalty marked, no shift counted.
    assert body.periods == [] and body.penalties == [] and body.lines == []
    assert body.skater is None and body.goalie is None and body.shootout is None


@pytest.mark.parametrize(
    "changes",
    [
        # The three periods written down at the end, without their times.
        {
            "periods": [
                period(score={"us": 1, "them": 1}),
                period(score={"us": 2, "them": 0}),
                period(score={"us": 0, "them": 1}),
            ]
        },
        # Timed, without their goals; and one of them alone with its own.
        {"periods": [period(from_s=0, to_s=1500), period(from_s=1600, to_s=3000)]},
        {"periods": [period(score={"us": 1, "them": 0}), period()]},
        {"penalties": [penalty(shirt=0), penalty(minutes=10, side="them")]},
        {"position": "goalie", "goalie": {"saves": 20, "goals_against": 1}},
        # A shootout won by the others.
        {"score": {"us": 2, "them": 3}, "shootout": {"us": 0, "them": 1}},
    ],
)
def test_what_a_match_may_leave_out(changes: dict[str, Any]) -> None:
    IceHockeyMatchRequestBody.model_validate(plain(**changes))


SKATER = {"goals": 1, "assists": 1, "shots": 3, "penalty_minutes": 0}
GOALIE = {"saves": 9, "goals_against": 2}


@pytest.mark.parametrize(
    "changes",
    [
        # No metres and no names, in any place.
        {"distance_m": 3000},
        {"nicknames": ["Bear"]},
        {"penalties": [penalty(name="Bear")]},
        {
            "lines": [
                {"kind": "forward", "number": 1, "shifts": 1, "seconds": 9, "p": 1}
            ]
        },
        {"ended_at": "2026-12-20T19:00:00Z"},
        {"ended_at": "2026-12-21T01:00:01Z"},
        {"heart_avg_bpm": 140},
        {"heart_avg_bpm": 180, "heart_max_bpm": 150},
        {"team": "   "},
        {"team": "Levico\nBears"},
        {"opponent": "x" * 61},
        {"position": "forward"},
        {"score": {"us": 100, "them": 0}},
        {"score": {"us": "3", "them": 2}},
        # The periods.
        {"periods": [period("overtime"), period()]},
        {"periods": [period()] * 4},
        {"periods": [period("overtime")] * 6},
        {"periods": [period(from_s=0)]},
        {"periods": [period(from_s=10, to_s=10)]},
        {"periods": [period(from_s=0, to_s=5401)]},
        {"periods": [period(from_s=0, to_s=1500), period(from_s=1400, to_s=2000)]},
        {"periods": [period(from_s=0, to_s=1200, effective_s=1201)]},
        {"periods": [period(score={"us": 1, "them": 2})]},
        {"periods": [period(score={"us": 4, "them": 0}), period()]},
        # The shootout: a winner, after a level match.
        {"shootout": {"us": 1, "them": 1}},
        {"shootout": {"us": 1, "them": 2}},
        {"score": {"us": 0, "them": 0}, "shootout": {"us": 1, "them": 0}},
        # The own numbers.
        {"skater": {**SKATER, "goals": 3}},
        {"skater": SKATER, "position": "goalie"},
        {"skater": SKATER, "goalie": GOALIE},
        {"goalie": GOALIE},
        {"goalie": {**GOALIE, "goals_against": 3}, "position": "goalie"},
        # The penalties.
        {"penalties": [penalty(minutes=4)]},
        {"penalties": [penalty(shirt=100)]},
        {"penalties": [penalty(side="them", mine=True)]},
        {"penalties": [penalty(minutes=5, ended_early=True)]},
        {"penalties": [penalty(period=1)]},
        {"penalties": [penalty(period=1, second=5)]},
        {"penalties": [penalty(period=1, second=5)], "periods": [period()]},
        {
            "penalties": [penalty(period=1, second=1201)],
            "periods": [period(from_s=0, to_s=1200)],
        },
        # The lines: four, three and two, each once.
        {"lines": [{"kind": "forward", "number": 5, "shifts": 1, "seconds": 40}]},
        {"lines": [{"kind": "goalie", "number": 3, "shifts": 1, "seconds": 40}]},
        {"lines": [{"kind": "defence", "number": 1, "shifts": 0, "seconds": 40}]},
        {"lines": [{"kind": "defence", "number": 1, "shifts": 1, "seconds": 40}] * 2},
    ],
)
def test_what_a_match_cannot_be(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        IceHockeyMatchRequestBody.model_validate(plain(**changes))


# --- The database ---


def test_the_run_and_its_match_are_saved_together(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    first = client.put(URL, json=example(), headers=me)
    assert first.status_code == 201, first.text
    assert first.json() == fixture("ice-hockey-match")
    assert client.get(URL, headers=me).json() == first.json()
    with database.connect() as conn:
        row = conn.execute(
            "SELECT activity, track IS NULL AS lineless, distance_m FROM runs"
        ).fetchone()
        assert row is not None and tuple(row.values()) == (ICE, True, 0)
    # Sent again the match is replaced, and the run is the one of before.
    sent = plain(ended_at="2026-12-20T20:00:00Z", team="Levico")
    again = client.put(URL, json=sent, headers=me)
    assert again.status_code == 200, again.text
    assert again.json()["duration_s"] == 7800
    assert (again.json()["team"], again.json()["periods"]) == ("Levico", [])
    assert again.json()["heart_avg_bpm"] == 142
    assert again.json()["heart_shown"] is True
    # It may hide its heart rate, and a later one does not show it again.
    for shown in (False, True):
        hidden = client.put(URL, json=plain(heart_shown=shown), headers=me)
        assert hidden.status_code == 200, hidden.text
        assert hidden.json()["heart_shown"] is False
    # Nobody else's, and gone with its run.
    assert client.get(URL, headers=other(client)).status_code == 404
    assert client.delete(f"/me/activities/{KEY}", headers=me).status_code == 204
    assert client.get(URL, headers=me).status_code == 404
    with database.connect() as conn:
        left = conn.execute("SELECT count(*) AS n FROM run_ice_hockey_matches")
        assert left.fetchone() == {"n": 0}


def test_what_the_api_refuses_leaves_nothing_behind(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client)
    long = {"kind": "goalie", "number": 1, "shifts": 1, "seconds": 7921}
    for changes in (
        {"periods": [period(from_s=6000, to_s=7921)]},
        {"lines": [long]},
        {"started_at": "2027-01-20T19:00:00Z", "ended_at": "2027-01-20T21:00:00Z"},
    ):
        refused = client.put(URL, json=plain(**changes), headers=me)
        assert refused.status_code == 422, refused.text
    with database.connect() as conn:
        count = conn.execute("SELECT count(*) AS n FROM runs").fetchone()
        assert count == {"n": 0}
    # The key of a run of another sport.
    match = {
        "activity": "futsal",
        "started_at": "2026-12-20T19:00:00Z",
        "ended_at": "2026-12-20T20:00:00Z",
    }
    indoor = client.put(f"/me/indoor-matches/{KEY}", json=match, headers=me)
    assert indoor.status_code == 201, indoor.text
    assert client.put(URL, json=plain(), headers=me).status_code == 409
    assert client.get(URL, headers=me).status_code == 404


def test_the_list_sums_the_matches_of_the_days(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    client.put(URL, json=example(), headers=me)
    keeper = plain(
        started_at="2026-12-13T19:00:00Z",
        ended_at="2026-12-13T20:55:00Z",
        score={"us": 0, "them": 2},
        position="goalie",
        goalie={"saves": 21, "goals_against": 2},
    )
    client.put(f"/me/ice-hockey-matches/{OTHER_KEY}", json=keeper, headers=me)
    answer = client.get("/me/ice-hockey-matches", params=SEASON, headers=reading(me))
    assert answer.status_code == 200, answer.text
    rows = answer.json()["matches"]
    assert [row["id"] for row in rows] == [KEY, OTHER_KEY]
    assert (rows[0]["overtime"], rows[0]["shootout"]) == (True, True)
    assert (rows[1]["overtime"], rows[1]["shootout"]) == (False, False)
    totals = answer.json()["totals"]
    assert (totals["played"], totals["wins"], totals["losses"]) == (2, 1, 1)
    assert totals["goalie"] == {"saves": 21, "goals_against": 2}
    backwards = {"from": SEASON["to"], "to": SEASON["from"]}
    wrong = client.get("/me/ice-hockey-matches", params=backwards, headers=me)
    assert wrong.status_code == 422


def test_an_app_that_does_not_know_it_never_receives_it(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    assert client.put(URL, json=example(), headers=me).status_code == 201
    drawing = str(drawn(client, me, KEY, activity=ICE)["id"])
    # One that does has it in «My activities», in the Feed and as a post.
    mine = client.get("/me/activities", headers=reading(me)).json()["activities"]
    assert [(one["id"], one["activity"]) for one in mine] == [(KEY, ICE)]
    feed = client.get("/feed", headers=reading(reader)).json()["posts"]
    assert [post["id"] for post in feed] == [drawing]
    # The app of before the header, and the one of today, have none of it.
    for kinds in (None, TODAY_APP):
        ours = me if kinds is None else reading(me, kinds)
        theirs = reader if kinds is None else reading(reader, kinds)
        mine = client.get("/me/activities", headers=ours)
        assert mine.status_code == 200 and mine.json()["activities"] == []
        feed = client.get("/feed", headers=theirs)
        assert feed.status_code == 200 and feed.json()["posts"] == []
        assert client.get(f"/drawings/{drawing}", headers=theirs).status_code == 404
        season = client.get("/me/ice-hockey-matches", params=SEASON, headers=ours)
        assert season.json()["matches"] == []
        # Its owner's profile still opens.
        assert client.get("/me", headers=ours).status_code == 200


def test_the_match_is_in_the_copy_of_ones_data_and_leaves_with_the_account(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    me = signed_up(client)
    client.put(URL, json=example(), headers=me)
    with database.connect() as conn:
        user = conn.execute("SELECT id FROM users").fetchone()
        assert user is not None
    path = tmp_path / "copy.zip"
    build(database, user["id"], path, 10**9, None)
    with zipfile.ZipFile(path) as archive:
        kept = json.loads(archive.read("data/run_ice_hockey_matches.json"))
    assert [one["team"] for one in kept] == ["Levico Bears"]
    with database.connect() as conn:
        conn.execute("DELETE FROM users WHERE id = %s", (user["id"],))
        left = conn.execute("SELECT count(*) AS n FROM run_ice_hockey_matches")
        assert left.fetchone() == {"n": 0}


# --- The migration ---

CHECKS = (
    "favorites_activity_check",
    "runs_activity_check",
    "group_runs_activity_check",
    "run_bests_sport_check",
    "runs_track_check",
    "run_matches_position_check",
)


def _checks(db: Database) -> dict[str, list[str]]:
    with db.connect() as conn:
        rows = conn.execute(
            "SELECT conname, pg_get_constraintdef(oid) AS check"
            " FROM pg_constraint WHERE conname = ANY(%s)",
            (list(CHECKS),),
        ).fetchall()
    return {
        str(row["conname"]): re.findall(r"'([a-z_]+)'", str(row["check"]))
        for row in rows
    }


def _before(database_url: str, folder: Path) -> Database:
    """A database at every migration before this one."""
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, folder / path.name)
    db = Database(database_url)
    db.migrate(folder)
    return db


def _text() -> str:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    return ours[0].read_text(encoding="utf-8")


def test_the_migration_keeps_every_sport_and_lets_ice_hockey_in(
    database_url: str, tmp_path: Path
) -> None:
    db = _before(database_url, tmp_path)
    before = _checks(db)
    assert set(before) == set(CHECKS)
    # From the checks pilates widened (0137), not from those of before.
    assert "pilates" in before["runs_activity_check"]
    (tmp_path / MIGRATION).write_text(_text(), encoding="utf-8")
    assert db.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert db.migrate(tmp_path) == []
    assert _checks(db) == {
        **before,
        "runs_activity_check": [*before["runs_activity_check"], ICE],
        "runs_track_check": [*before["runs_track_check"], ICE],
    }

    def run(sport: str) -> None:
        with db.connect() as conn:
            conn.execute(
                "INSERT INTO runs (user_id, key, started_at, distance_m,"
                " duration_s, created_at, activity)"
                " SELECT id, %s, now(), 0, 60, now(), %s FROM users",
                (uuid.uuid4().hex, sport),
            )

    with db.connect() as conn:
        conn.execute(
            "INSERT INTO users (email, password_hash, username, confirmed_16_at,"
            " created_at) VALUES ('ada@example.org', 'x', 'ada', now(), now())"
        )
    for sport in ("gym", "yoga", "pilates", "basketball", ICE):
        run(sport)
    # A sport nobody knows stays out, and a hike still needs its track.
    for sport in ("curling", "hiking"):
        with pytest.raises(psycopg.errors.CheckViolation):
            run(sport)


def test_the_migration_does_not_wait_behind_a_busy_table(
    database_url: str, tmp_path: Path
) -> None:
    db = _before(database_url, tmp_path)
    before = _checks(db)
    assert _text().count("SET LOCAL lock_timeout = '5s';") == 1
    # The same migration with a shorter wait: the test does not take 5 s.
    (tmp_path / MIGRATION).write_text(_text().replace("'5s'", "'100ms'"), "utf-8")
    with db.connect() as busy:
        busy.execute("SELECT count(*) FROM runs")
        with pytest.raises(psycopg.errors.LockNotAvailable):
            db.migrate(tmp_path)
    # Nothing is left half done, and once the table is free it goes in.
    assert _checks(db) == before
    assert db.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
