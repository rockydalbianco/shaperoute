"""A match of basketball, tennis or padel (TASK-552 parts D1 and H1,
ADR-0436), in a real PostgreSQL: kept besides its run with its own
endpoints, apart from football's, which answer as they did."""

from __future__ import annotations

import json
import re
import shutil
import zipfile
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.types.json import Jsonb
from pydantic import ValidationError
from test_matches import football
from test_matches import put as put_football
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.court_matches import (
    COURT_SPORTS,
    MAX_COURT_SCORE,
    MAX_FOULS,
    MAX_GAMES,
    POINTS,
    RULES,
    CourtMatchListBody,
    CourtMatchRequestBody,
    court_records,
    court_totals,
    own_points,
)
from shaperoute_api.data_copy import build
from shaperoute_api.db import Database, migrations
from shaperoute_api.indoor_matches import INDOOR_SPORTS
from shaperoute_api.match_posts import MATCH_SPORTS as POST_SPORTS
from shaperoute_api.matches import MATCH_SPORTS, MAX_SCORE
from shaperoute_api.reads import reads_from

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
CONTRACT = REPO / "packages" / "shared-types" / "src" / "match.ts"
MIGRATION = "0124_match_sports.sql"
SEASON = {"from": "2026-08-01", "to": "2027-07-31"}
Headers = dict[str, str]


def example(sport: str = "basketball", **changes: Any) -> dict[str, Any]:
    name = "tennis" if sport == "padel" else sport
    path = FIXTURES / f"court-match-request-{name}.json"
    body = json.loads(path.read_text(encoding="utf-8"))
    if sport == "padel":
        # Always doubles: no format, and a side.
        body = {**body, "format": None, "position": "right_side"}
    return {**body, **changes}


def played(
    app: TestClient, headers: Headers, sport: str, key: str = KEYS[0], day: int = 0
) -> None:
    """A run of 76 minutes and a half (51 steps of 90 s), as a match."""
    saved(app, headers, key, five_k(90, day=day, activity=sport))


def put(
    app: TestClient,
    headers: Headers,
    sport: str = "basketball",
    key: str = KEYS[0],
    **changes: Any,
) -> Any:
    return app.put(
        f"/me/court-matches/{key}", json=example(sport, **changes), headers=headers
    )


# --- The contract, without a database ---


@pytest.mark.parametrize("sport", ["basketball", "tennis"])
def test_the_examples_are_requests(sport: str) -> None:
    body = CourtMatchRequestBody.model_validate(example(sport))
    assert {event.kind for event in body.events} <= set(RULES[sport].kinds)


def test_the_contract_says_the_same_rules_and_limits() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    said = re.search(r"COURT_SPORTS = \[([^\]]*)\]", contract)
    assert said is not None
    assert tuple(re.findall(r'"([a-z_]+)"', said.group(1))) == COURT_SPORTS
    assert tuple(RULES) == COURT_SPORTS
    for sport, rules in RULES.items():
        block = re.search(rf"\n  {sport}: \{{(.*?)\n  \}},", contract, re.DOTALL)
        assert block is not None, sport
        for name, values in (
            ("formats", rules.formats),
            ("positions", rules.positions),
            ("kinds", rules.kinds),
        ):
            listed = re.search(rf"{name}: \[([^\]]*)\]", block.group(1))
            assert listed is not None
            assert tuple(re.findall(r'"([a-z_]+)"', listed.group(1))) == values
        assert f"maxPeriods: {rules.max_periods}," in block.group(1)
        assert f"maxPeriodS: {rules.max_period_s}," in block.group(1)
        assert f"maxSets: {rules.max_sets}," in block.group(1)
    assert f"COURT_SCORE_MAX = {MAX_COURT_SCORE};" in contract
    assert f"COURT_GAMES_MAX = {MAX_GAMES};" in contract
    assert f"COURT_FOULS_MAX = {MAX_FOULS};" in contract
    assert "COURT_POINTS = { two: 2, three: 3, free_throw: 1 }" in contract
    assert POINTS == {"two": 2, "three": 3, "free_throw": 1}


def test_football_and_what_an_app_of_before_reads_did_not_grow() -> None:
    # The app of before asks for a match, a match indoors and the match of a
    # post by these lists: none has a court sport, so it is never given one.
    assert MATCH_SPORTS == ("football", "futsal")
    assert INDOOR_SPORTS == MATCH_SPORTS
    assert POST_SPORTS == MATCH_SPORTS
    assert not set(COURT_SPORTS) & set(MATCH_SPORTS)
    assert MAX_SCORE == 99


@pytest.mark.parametrize(
    "changes",
    [
        {"score_us": -1},
        {"score_them": MAX_COURT_SCORE + 1},
        {"format": "eleven"},
        {"position": "goalkeeper"},
        {"team": "   "},
        {"events": [{"kind": "goal", "period": None, "second": None}]},
        # An event in a period the match did not have, or after its end.
        {"periods": [{"from_s": 60, "to_s": 660}]},
        {"events": [{"kind": "two", "period": 1, "second": 601}]},
        {"events": [{"kind": "two", "period": 1, "second": None}]},
        {"events": [{"kind": "two", "period": 1.5, "second": 10}]},
        # A period backwards, or the second before the first ends.
        {"periods": [{"from_s": 500, "to_s": 400}], "events": []},
        {
            "periods": [{"from_s": 0, "to_s": 600}, {"from_s": 500, "to_s": 900}],
            "events": [],
        },
        {
            "periods": [{"from_s": i * 100, "to_s": i * 100 + 50} for i in range(7)],
            "events": [],
        },
        # Sets that do not make the score, or with more games than a set.
        {"sets": [{"us": 6, "them": 4}]},
        {"score_us": 1, "score_them": 0, "sets": [{"us": 100, "them": 4}]},
        {"pitch": None},
        {"extra": 1},
    ],
)
def test_what_a_court_match_cannot_be(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        CourtMatchRequestBody.model_validate(example(**changes))


def test_the_example_season_is_an_answer_whose_sums_add_up() -> None:
    path = FIXTURES / "court-match-list.json"
    listed = json.loads(path.read_text(encoding="utf-8"))
    body = CourtMatchListBody.model_validate(
        {**listed, "from_day": listed["from"], "to_day": listed["to"]}
    )
    assert body.model_dump(by_alias=True, mode="json") == listed
    assert court_totals(body.activity, body.matches) == body.totals
    assert court_records(body.matches) == body.records
    assert court_records([]).points is None and court_records([]).distance is None
    assert own_points({"two": 2, "three": 1, "free_throw": 1, "rebound": 9}) == 8


# --- Saved and given back ---


def test_a_basketball_match_is_saved_for_its_run_and_given_back(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "basketball")
    answer = put(client, me)
    assert answer.status_code == 201, answer.text
    body = answer.json()
    sent = example()
    assert body["id"] == KEYS[0] and body["activity"] == "basketball"
    assert body["format"] is None and body["sets"] is None
    for name in ("team", "opponent", "position", "score_us", "score_them"):
        assert body[name] == sent[name]
    assert body["periods"] == sent["periods"]
    assert body["events"] == sent["events"]
    assert client.get(f"/me/court-matches/{KEYS[0]}", headers=me).json() == body
    # Sent again it replaces what was there.
    again = put(client, me, score_us=101, score_them=99, events=[], position=None)
    assert again.status_code == 200, again.text
    assert again.json()["score_us"] == 101 and again.json()["events"] == []
    assert again.json()["position"] is None


def test_a_tennis_match_keeps_its_sets_and_its_format(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    answer = put(client, me, "tennis")
    assert answer.status_code == 201, answer.text
    body = answer.json()
    assert body["activity"] == "tennis" and body["format"] == "doubles"
    assert body["sets"] == example("tennis")["sets"]
    assert (body["score_us"], body["score_them"]) == (2, 1)
    assert body["position"] is None
    assert [event["kind"] for event in body["events"]] == [
        "ace",
        "double_fault",
        "winner",
        "error",
    ]
    # The summary alone: the score without its sets, its periods, its taps.
    bare = put(client, me, "tennis", sets=None, periods=[], events=[])
    assert bare.status_code == 200 and bare.json()["sets"] is None


def test_a_padel_match_has_its_side_and_no_format(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "padel")
    answer = put(client, me, "padel")
    assert answer.status_code == 201, answer.text
    assert answer.json()["position"] == "right_side"
    assert put(client, me, "padel", format="doubles").status_code == 422
    assert put(client, me, "padel", position="center").status_code == 422


@pytest.mark.parametrize(
    ("sport", "changes"),
    [
        # Basketball: no format, no side, no set, no tap of tennis; no more
        # own points than the team's, no more fouls than a match gives.
        ("basketball", {"format": "singles"}),
        ("basketball", {"position": "left_side"}),
        ("basketball", {"sets": []}),
        ("basketball", {"events": [{"kind": "ace", "period": None, "second": None}]}),
        ("basketball", {"score_us": 7}),
        (
            "basketball",
            {"events": [{"kind": "foul", "period": None, "second": None}] * 7},
        ),
        ("basketball", {"periods": [{"from_s": 0, "to_s": 3601}], "events": []}),
        # Tennis: no position, no basket, five sets at most.
        ("tennis", {"position": "left_side"}),
        ("tennis", {"events": [{"kind": "two", "period": None, "second": None}]}),
        (
            "tennis",
            {
                "periods": [
                    {"from_s": i * 100, "to_s": i * 100 + 50} for i in range(6)
                ],
                "events": [],
            },
        ),
        # Padel: three sets at most.
        (
            "padel",
            {
                "score_us": 4,
                "score_them": 0,
                "sets": [{"us": 6, "them": 0}] * 4,
            },
        ),
        # The periods are inside the run, of 4590 s.
        ("tennis", {"periods": [{"from_s": 60, "to_s": 4800}], "events": []}),
    ],
)
def test_what_its_sport_or_its_run_does_not_allow_is_refused(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    sport: str,
    changes: dict[str, Any],
) -> None:
    me = signed_up(client, 1)
    played(client, me, sport)
    answer = put(client, me, sport, **changes)
    assert answer.status_code == 422, answer.text
    assert client.get(f"/me/court-matches/{KEYS[0]}", headers=me).status_code == 404


def test_a_set_of_tennis_may_last_longer_than_a_quarter(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    long_set = {"periods": [{"from_s": 0, "to_s": 4500}], "events": []}
    assert put(client, me, "tennis", **long_set).status_code == 201


def test_football_and_the_court_sports_do_not_see_each_other(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    played(client, me, "basketball", KEYS[1])
    saved(client, me, KEYS[2], five_k(60))
    assert put_football(client, me).status_code == 201
    assert put(client, me, key=KEYS[1]).status_code == 201
    # Each endpoint knows its own sports alone: 404 for the other's, for a
    # run of no match, and for a run that is not there.
    assert client.get(f"/me/matches/{KEYS[1]}", headers=me).status_code == 404
    assert put_football(client, me, KEYS[1]).status_code == 404
    assert client.get(f"/me/court-matches/{KEYS[0]}", headers=me).status_code == 404
    assert put(client, me, key=KEYS[0]).status_code == 404
    assert put(client, me, key=KEYS[2]).status_code == 404
    assert put(client, me, key="f" * 16).status_code == 404
    # The football match is as it was sent, with nothing of a court match.
    kept = client.get(f"/me/matches/{KEYS[0]}", headers=me).json()
    assert "sets" not in kept and "periods" not in kept
    assert kept["score_us"] == 4 and len(kept["halves"]) == 2
    # And football's season asks for football alone.
    answer = client.get(
        "/me/matches", params={**SEASON, "sport": "basketball"}, headers=me
    )
    assert answer.status_code == 422
    answer = client.get(
        "/me/court-matches", params={**SEASON, "sport": "football"}, headers=me
    )
    assert answer.status_code == 422


def test_football_keeps_its_score_within_99(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    assert put_football(client, me, score_us=100).status_code == 422


def test_only_its_owner_saves_and_sees_it(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    played(client, me, "basketball")
    assert put(client, other).status_code == 404
    assert put(client, me).status_code == 201
    assert client.get(f"/me/court-matches/{KEYS[0]}", headers=other).status_code == 404
    assert client.get(f"/me/court-matches/{KEYS[0]}").status_code == 401
    assert client.put(f"/me/court-matches/{KEYS[0]}", json=example()).status_code == 401


def test_deleting_the_run_deletes_its_match(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "padel")
    assert put(client, me, "padel").status_code == 201
    assert client.delete(f"/me/activities/{KEYS[0]}", headers=me).status_code == 204
    with database.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM run_matches").fetchone()
    assert row is not None and row["n"] == 0


def test_the_copy_of_ones_data_has_the_match_and_its_sets(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    # data_copy.py reads the tables from the catalog: the matches of the
    # three sports and the new column go in without a line there.
    me = signed_up(client, 1)
    played(client, me, "tennis")
    assert put(client, me, "tennis").status_code == 201
    with database.connect() as conn:
        user = conn.execute("SELECT id FROM users").fetchone()
    assert user is not None
    build(database, user["id"], tmp_path / "copy.zip", 10**9, None)
    with zipfile.ZipFile(tmp_path / "copy.zip") as copy:
        (row,) = json.loads(copy.read("data/run_matches.json"))
    assert row["format"] == "doubles" and row["score_us"] == 2
    assert row["sets"] == example("tennis")["sets"]
    assert [event["kind"] for event in row["events"]][0] == "ace"


def test_deleting_the_account_deletes_its_matches(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "basketball")
    assert put(client, me).status_code == 201
    with database.connect() as conn:
        conn.execute("DELETE FROM users")
        row = conn.execute("SELECT count(*) AS n FROM run_matches").fetchone()
    assert row is not None and row["n"] == 0


def test_another_account_with_the_same_key_keeps_its_own_match(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    # A key is the phone's: two accounts may have a run with the same one.
    me, other = signed_up(client, 1), signed_up(client, 2)
    played(client, me, "basketball")
    played(client, other, "basketball")
    assert put(client, me).status_code == 201
    assert put(client, other, score_us=9, score_them=70, events=[]).status_code == 201
    mine = client.get(f"/me/court-matches/{KEYS[0]}", headers=me).json()
    theirs = client.get(f"/me/court-matches/{KEYS[0]}", headers=other).json()
    assert mine["score_us"] == 58 and len(mine["events"]) == 7
    assert theirs["score_us"] == 9 and theirs["events"] == []


# --- The season ---


def test_the_season_lists_runs_with_their_match_and_counts_the_taps(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "basketball")
    # The next day, a run without its match; and another sport: not listed.
    played(client, me, "basketball", KEYS[1], day=1)
    played(client, me, "tennis", KEYS[2], day=2)
    assert put(client, me).status_code == 201
    answer = client.get(
        "/me/court-matches", params={**SEASON, "sport": "basketball"}, headers=me
    )
    assert answer.status_code == 200, answer.text
    listed = answer.json()
    assert listed["activity"] == "basketball"
    assert listed["from"] == "2026-08-01" and listed["to"] == "2027-07-31"
    assert [row["id"] for row in listed["matches"]] == [KEYS[1], KEYS[0]]
    bare, full = listed["matches"]
    assert bare["score_us"] is None and bare["points"] == 0
    assert set(bare["taps"].values()) == {0}
    assert full["taps"] == {
        "two": 2,
        "three": 1,
        "free_throw": 1,
        "rebound": 1,
        "assist": 1,
        "foul": 1,
    }
    assert full["points"] == 8 and full["position"] == "point_guard"
    assert listed["totals"] == {
        "played": 2,
        "wins": 1,
        "draws": 0,
        "losses": 0,
        "taps": full["taps"],
        "points": 8,
        "distance_m": 10200.0,
    }
    assert listed["records"]["points"] == {"id": KEYS[0], "value": 8.0}
    assert listed["records"]["distance"] == {"id": KEYS[0], "value": 5100.0}


def test_the_season_of_tennis_has_its_sets_and_no_points(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    assert put(client, me, "tennis").status_code == 201
    answer = client.get(
        "/me/court-matches", params={**SEASON, "sport": "tennis"}, headers=me
    )
    listed = answer.json()
    (row,) = listed["matches"]
    assert row["sets"] == example("tennis")["sets"] and row["format"] == "doubles"
    assert row["taps"] == {"ace": 1, "double_fault": 1, "winner": 1, "error": 1}
    assert row["points"] is None and listed["totals"]["points"] is None
    assert listed["totals"]["wins"] == 1 and listed["records"]["points"] is None
    # Days that make no season, as football's.
    answer = client.get(
        "/me/court-matches",
        params={"sport": "tennis", "from": "2027-01-01", "to": "2026-01-01"},
        headers=me,
    )
    assert answer.status_code == 422


def test_an_app_that_does_not_name_the_sport_is_not_shown_its_runs() -> None:
    # What the other reads go by (reads.py, untouched): an app that does not
    # say it reads basketball is given no run of it, with a track or not.
    before = reads_from(["running,football,futsal,trackless,indoor"])
    assert not before.shows("basketball")
    assert not before.shows("tennis", tracked=False)


# --- The migration ---


def test_the_migration_only_widens(database_url: str, tmp_path: Path) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    insert = (
        "INSERT INTO run_matches (run_id, format, position, score_us,"
        " score_them, updated_at) VALUES (%s, %s, %s, %s, %s, now())"
    )
    with migrated.connect() as conn:
        user = conn.execute(
            "INSERT INTO users (email, username, password_hash, created_at,"
            " confirmed_16_at) VALUES ('a@example.com', 'runner_1', 'x', now(), now())"
            " RETURNING id"
        ).fetchone()
        assert user is not None
        runs = [
            conn.execute(
                "INSERT INTO runs (user_id, key, track, pauses, started_at,"
                " distance_m, duration_s, created_at, activity)"
                " VALUES (%s, %s, NULL, '[]'::jsonb, now(), 0, 60, now(), %s)"
                " RETURNING id",
                (user["id"], f"{n:016x}", sport),
            ).fetchone()
            for n, sport in enumerate(["football", "basketball", "tennis", "padel"])
        ]
        ids = [run["id"] for run in runs if run is not None]
        conn.execute(insert, (ids[0], "seven", "pivot", 99, 0))
    # Before it, the table takes football alone.
    for values in (
        ("doubles", None, 0, 0),
        (None, "center", 0, 0),
        (None, None, 100, 0),
    ):
        with pytest.raises(psycopg.errors.CheckViolation), migrated.connect() as conn:
            conn.execute(insert, (ids[1], *values))
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    with migrated.connect() as conn:
        # The match of before is as it was, without sets.
        kept = conn.execute(
            "SELECT format, position, score_us, sets FROM run_matches"
            " WHERE run_id = %s",
            (ids[0],),
        ).fetchone()
        assert kept is not None
        assert (kept["format"], kept["position"], kept["score_us"]) == (
            "seven",
            "pivot",
            99,
        )
        assert kept["sets"] is None
        # What an API of before writes still goes in, and so does the new.
        conn.execute("DELETE FROM run_matches")
        conn.execute(insert, (ids[0], "eleven", "goalkeeper", 3, 2))
        conn.execute(insert, (ids[1], None, "point_guard", 250, 120))
        conn.execute(insert, (ids[2], "doubles", None, 2, 1))
        conn.execute(insert, (ids[3], None, "left_side", 2, 0))
        conn.execute(
            "UPDATE run_matches SET sets = %s WHERE run_id = %s",
            (Jsonb([{"us": 6, "them": 4}]), ids[2]),
        )
    for values in (("five", None, 0, 0), (None, "striker", 0, 0), (None, None, 251, 0)):
        with pytest.raises(psycopg.errors.CheckViolation), migrated.connect() as conn:
            conn.execute("DELETE FROM run_matches WHERE run_id = %s", (ids[1],))
            conn.execute(insert, (ids[1], *values))
    with pytest.raises(psycopg.errors.CheckViolation), migrated.connect() as conn:
        conn.execute("UPDATE run_matches SET sets = '{}' WHERE run_id = %s", (ids[2],))
