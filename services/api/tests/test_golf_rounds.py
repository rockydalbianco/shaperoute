"""A round of golf (TASK-552 part C1, ADR-0436), in a real PostgreSQL: kept
besides its run with its own endpoints, apart from the matches', which
answer as they did."""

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
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.court_matches import COURT_SPORTS
from shaperoute_api.data_copy import build
from shaperoute_api.db import Database, migrations
from shaperoute_api.golf_rounds import (
    HOLE_COUNTS,
    MAX_COURSE_NAME,
    MAX_HOLES,
    MAX_PAR,
    MAX_STROKES,
    MIN_PAR,
    OSM_ID_PATTERN,
    GolfRoundBody,
    GolfRoundListBody,
    GolfRoundRequestBody,
    golf_bests,
    golf_score,
    golf_totals,
    in_regulation,
)
from shaperoute_api.match_posts import MATCH_SPORTS as POST_SPORTS
from shaperoute_api.matches import MATCH_SPORTS
from shaperoute_api.reads import reads_from

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
CONTRACT = REPO / "packages" / "shared-types" / "src" / "golf.ts"
MIGRATION = "0125_golf_rounds.sql"
YEAR = {"from": "2026-01-01", "to": "2026-12-31"}
Headers = dict[str, str]


def example(**changes: Any) -> dict[str, Any]:
    path = FIXTURES / "golf-round-request.json"
    return {**json.loads(path.read_text(encoding="utf-8")), **changes}


def hole(number: int, par: int = 4, strokes: int = 4, **more: Any) -> dict[str, Any]:
    return {
        "number": number,
        "par": par,
        "strokes": strokes,
        "putts": 2,
        "fairway_hit": None,
        **more,
    }


def played(app: TestClient, headers: Headers, key: str = KEYS[0], day: int = 0) -> None:
    """A run of golf of 76 minutes and a half (51 steps of 90 s)."""
    saved(app, headers, key, five_k(90, day=day, activity="golf"))


def put(app: TestClient, headers: Headers, key: str = KEYS[0], **changes: Any) -> Any:
    return app.put(f"/me/golf-rounds/{key}", json=example(**changes), headers=headers)


# --- The contract, without a database ---


def test_the_example_is_a_request() -> None:
    body = GolfRoundRequestBody.model_validate(example())
    assert body.holes_count == 9 and len(body.holes) == 9


def test_the_contract_says_the_same_limits() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    said = re.search(r"GOLF_HOLE_COUNTS = \[([^\]]*)\]", contract)
    assert said is not None
    assert tuple(int(one) for one in re.findall(r"\d+", said.group(1))) == HOLE_COUNTS
    assert f"GOLF_HOLES_MAX = {MAX_HOLES};" in contract
    assert f"GOLF_PAR_MIN = {MIN_PAR};" in contract
    assert f"GOLF_PAR_MAX = {MAX_PAR};" in contract
    assert f"GOLF_STROKES_MAX = {MAX_STROKES};" in contract
    assert f"GOLF_COURSE_NAME_MAX = {MAX_COURSE_NAME};" in contract
    pattern = OSM_ID_PATTERN.replace("/", "\\/")
    assert f"GOLF_OSM_ID_PATTERN = /{pattern}/;" in contract


def test_golf_is_no_match_an_app_of_before_asks_for() -> None:
    # The app of before asks for a match, and the match of a post, by these
    # lists: golf is in none, so it is never given a round.
    assert MATCH_SPORTS == ("football", "futsal")
    assert POST_SPORTS == MATCH_SPORTS
    assert "golf" not in COURT_SPORTS


@pytest.mark.parametrize(
    "changes",
    [
        {"holes_count": 12},
        {"holes_count": "9"},
        {"holes": [hole(n) for n in range(1, 11)]},
        {"holes_count": 18, "holes": [hole(n % 18 + 1) for n in range(19)]},
        {"holes": [hole(1), hole(1)]},
        {"holes": [hole(0)]},
        {"holes": [hole(19)]},
        {"holes": [hole(1, par=2)]},
        {"holes": [hole(1, par=7)]},
        {"holes": [hole(1, strokes=0)]},
        {"holes": [hole(1, strokes=MAX_STROKES + 1)]},
        {"holes": [hole(1, strokes=2, putts=3)]},
        {"holes": [hole(1, putts=-1)]},
        {"holes": [hole(1, par=3, fairway_hit=True)]},
        {"holes": [hole(1, fairway_hit="yes")]},
        {"holes": [hole(1, strokes=4.0)]},
        {"holes": [{**hole(1), "extra": 1}]},
        {"course_name": "   "},
        # One line: no line break, tab or other control character (S2).
        {"course_name": "Lakeside\nGolf Club"},
        {"course_name": "Lakeside\tGolf Club"},
        {"course_name": "Lakeside\u2028Golf Club"},
        {"course_name": "Lakeside\x85Golf Club"},
        {"course_name": "Lakeside\x00"},
        {"course_name": "x" * (MAX_COURSE_NAME + 1)},
        {"course_osm": "node/1"},
        {"course_osm": "way/" + "1" * 16},
        {"extra": 1},
    ],
)
def test_what_a_round_cannot_be(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        GolfRoundRequestBody.model_validate(example(**changes))


def test_the_score_counts_par_birdies_and_greens() -> None:
    holes = [
        hole(1, par=4, strokes=3, putts=1, fairway_hit=True),  # birdie, green
        hole(2, par=5, strokes=3, putts=1, fairway_hit=False),  # eagle
        hole(3, par=3, strokes=3, putts=2),  # par, green
        hole(4, par=4, strokes=5, putts=1, fairway_hit=None),  # bogey
        hole(5, par=4, strokes=8, putts=3),  # double or worse
    ]
    score = golf_score(9, holes)
    assert (score.strokes, score.par, score.to_par) == (22, 20, 2)
    assert score.holes_played == 5 and not score.finished
    assert (score.birdies_or_better, score.pars, score.bogeys) == (2, 1, 1)
    assert score.double_bogeys_or_worse == 1
    assert (score.fairways_hit, score.fairways) == (1, 2)
    assert score.greens_in_regulation == 3
    assert score.putts == 8
    assert not in_regulation(hole(1, par=4, strokes=4, putts=1))


def test_the_example_round_is_what_the_model_gives_for_the_request() -> None:
    # S1: the answer of PUT and GET is checked, not written by hand.
    path = FIXTURES / "golf-round.json"
    given = json.loads(path.read_text(encoding="utf-8"))
    body = GolfRoundBody.model_validate(given)
    sent = example()
    assert body.holes_count == sent["holes_count"]
    assert [one.model_dump(exclude={"green_in_regulation"}) for one in body.holes] == (
        sent["holes"]
    )
    assert [one.green_in_regulation for one in body.holes] == [
        in_regulation(one) for one in sent["holes"]
    ]
    assert body.score == golf_score(sent["holes_count"], sent["holes"])


def test_a_name_on_one_line_keeps_its_letters() -> None:
    body = GolfRoundRequestBody.model_validate(
        example(course_name="  Golf Club Città di Trento  ")
    )
    assert body.course_name == "Golf Club Città di Trento"


def test_the_example_season_is_an_answer_whose_sums_add_up() -> None:
    path = FIXTURES / "golf-round-list.json"
    listed = json.loads(path.read_text(encoding="utf-8"))
    body = GolfRoundListBody.model_validate(
        {**listed, "from_day": listed["from"], "to_day": listed["to"]}
    )
    assert body.model_dump(by_alias=True, mode="json") == listed
    assert golf_totals(body.rounds) == body.totals
    assert golf_bests(body.rounds) == body.bests
    (scored,) = [row for row in body.rounds if row.score is not None]
    assert scored.score == golf_score(9, example()["holes"])
    assert golf_bests([]).best is None and golf_bests([]).average_to_par is None


# --- Saved and given back ---


def test_a_round_is_saved_for_its_run_and_given_back(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me)
    answer = put(client, me)
    assert answer.status_code == 201, answer.text
    body = answer.json()
    sent = example()
    assert body["id"] == KEYS[0] and body["holes_count"] == 9
    assert body["course_name"] == sent["course_name"]
    assert body["course_osm"] == sent["course_osm"]
    for given, kept in zip(sent["holes"], body["holes"], strict=True):
        assert {name: kept[name] for name in given} == given
        assert kept["green_in_regulation"] == in_regulation(given)
    assert body["score"]["strokes"] == 42 and body["score"]["to_par"] == 6
    assert body["score"]["finished"] is True
    assert client.get(f"/me/golf-rounds/{KEYS[0]}", headers=me).json() == body
    # The answer is the contract's example, but for when it was saved.
    path = FIXTURES / "golf-round.json"
    example_round = json.loads(path.read_text(encoding="utf-8"))
    assert {**body, "updated_at": None} == {**example_round, "updated_at": None}
    assert put(client, me, course_name="Lakeside\nGolf Club").status_code == 422
    # Sent again it replaces what was there; the holes come back in order.
    again = put(
        client,
        me,
        holes_count=18,
        course_name=None,
        course_osm=None,
        holes=[hole(11), hole(10, par=3, strokes=2, putts=1)],
    )
    assert again.status_code == 200, again.text
    kept = again.json()
    assert kept["holes_count"] == 18 and kept["course_name"] is None
    assert [one["number"] for one in kept["holes"]] == [10, 11]
    assert kept["score"]["finished"] is False
    assert kept["score"]["birdies_or_better"] == 1


def test_a_round_with_no_hole_yet_is_kept(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me)
    answer = put(client, me, holes=[], course_name=None, course_osm=None)
    assert answer.status_code == 201, answer.text
    assert answer.json()["score"]["holes_played"] == 0


def test_only_a_run_of_golf_of_its_owner_takes_a_round(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    played(client, me)
    saved(client, me, KEYS[1], five_k(60))
    saved(client, me, KEYS[2], five_k(60, activity="basketball"))
    # Another's run, a run, a basketball run and no run: 404, nothing kept.
    assert put(client, other).status_code == 404
    assert put(client, me, KEYS[1]).status_code == 404
    assert put(client, me, KEYS[2]).status_code == 404
    assert put(client, me, "f" * 16).status_code == 404
    with database.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM run_golf_rounds").fetchone()
    assert row is not None and row["n"] == 0
    assert put(client, me).status_code == 201
    # Another account neither sees it nor writes over it.
    assert client.get(f"/me/golf-rounds/{KEYS[0]}", headers=other).status_code == 404
    assert put(client, other, holes=[]).status_code == 404
    mine = client.get(f"/me/golf-rounds/{KEYS[0]}", headers=me).json()
    assert len(mine["holes"]) == 9
    # Without a session, 401 on every route.
    assert client.get(f"/me/golf-rounds/{KEYS[0]}").status_code == 401
    assert client.put(f"/me/golf-rounds/{KEYS[0]}", json=example()).status_code == 401
    assert client.get("/me/golf-rounds", params=YEAR).status_code == 401
    # And the matches' endpoints do not know a run of golf.
    assert client.get(f"/me/matches/{KEYS[0]}", headers=me).status_code == 404
    assert client.get(f"/me/court-matches/{KEYS[0]}", headers=me).status_code == 404


def test_what_the_table_cannot_hold_is_refused_too(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me)
    assert put(client, me).status_code == 201
    with database.connect() as conn:
        run = conn.execute("SELECT run_id FROM run_golf_rounds").fetchone()
    assert run is not None
    for column, value in (
        ("holes_count", 10),
        ("course_name", ""),
        ("course_name", "Lakeside\nGolf Club"),
        ("course_osm", "node/1"),
        ("holes", Jsonb({})),
        ("holes", Jsonb([{}] * 19)),
    ):
        with pytest.raises(psycopg.errors.CheckViolation), database.connect() as conn:
            conn.execute(
                f"UPDATE run_golf_rounds SET {column} = %s WHERE run_id = %s",
                (value, run["run_id"]),
            )


def test_deleting_the_run_or_the_account_deletes_its_round(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me)
    played(client, me, KEYS[1], day=1)
    assert put(client, me).status_code == 201
    assert put(client, me, KEYS[1]).status_code == 201
    assert client.delete(f"/me/activities/{KEYS[0]}", headers=me).status_code == 204
    with database.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM run_golf_rounds").fetchone()
        assert row is not None and row["n"] == 1
        conn.execute("DELETE FROM users")
        row = conn.execute("SELECT count(*) AS n FROM run_golf_rounds").fetchone()
    assert row is not None and row["n"] == 0


def test_the_copy_of_ones_data_has_the_round(
    client: TestClient, database: Database, tmp_path: Path  # noqa: F811
) -> None:
    # data_copy.py reads the tables from the catalog: the rounds go in,
    # under their run, without a line there.
    me = signed_up(client, 1)
    played(client, me)
    assert put(client, me).status_code == 201
    with database.connect() as conn:
        user = conn.execute("SELECT id FROM users").fetchone()
    assert user is not None
    build(database, user["id"], tmp_path / "copy.zip", 10**9, None)
    with zipfile.ZipFile(tmp_path / "copy.zip") as copy:
        (row,) = json.loads(copy.read("data/run_golf_rounds.json"))
    assert row["holes_count"] == 9 and row["course_name"] == "Lakeside Golf Club"
    assert row["holes"] == example()["holes"]


def test_another_account_with_the_same_key_keeps_its_own_round(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    # A key is the phone's: two accounts may have a run with the same one.
    me, other = signed_up(client, 1), signed_up(client, 2)
    played(client, me)
    played(client, other)
    assert put(client, me).status_code == 201
    assert put(client, other, holes=[hole(1)]).status_code == 201
    mine = client.get(f"/me/golf-rounds/{KEYS[0]}", headers=me).json()
    theirs = client.get(f"/me/golf-rounds/{KEYS[0]}", headers=other).json()
    assert len(mine["holes"]) == 9 and len(theirs["holes"]) == 1


# --- The season ---


def test_the_season_lists_the_runs_of_golf_with_their_score(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me)
    # The next day, a run without its round; and another sport: not listed.
    played(client, me, KEYS[1], day=1)
    saved(client, me, KEYS[2], five_k(60, day=2, activity="tennis"))
    assert put(client, me).status_code == 201
    answer = client.get("/me/golf-rounds", params=YEAR, headers=me)
    assert answer.status_code == 200, answer.text
    listed = answer.json()
    assert listed["from"] == "2026-01-01" and listed["to"] == "2026-12-31"
    assert [row["id"] for row in listed["rounds"]] == [KEYS[1], KEYS[0]]
    bare, full = listed["rounds"]
    assert bare["score"] is None and bare["holes_count"] is None
    assert full["score"]["to_par"] == 6 and full["course_name"] is not None
    assert listed["totals"]["rounds"] == 2
    assert listed["totals"]["holes_played"] == 9
    assert listed["bests"] == {
        "holes_count": 9,
        "best": {"id": KEYS[0], "strokes": 42, "to_par": 6},
        "average_to_par": 6.0,
    }
    # Days that make no season, as the matches'.
    answer = client.get(
        "/me/golf-rounds", params={"from": "2027-01-01", "to": "2026-01-01"}, headers=me
    )
    assert answer.status_code == 422


def test_the_bests_are_of_the_rounds_of_eighteen_when_there_is_one(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    keys = [*KEYS, "d4e5f60718293a4b"]
    for day, key in enumerate(keys):
        played(client, me, key, day=day)
    # Nine holes at +6; eighteen at +10 and +4; eighteen left at the 2nd.
    assert put(client, me, keys[0]).status_code == 201
    eighteen = [hole(n, strokes=5 if n <= 10 else 4) for n in range(1, 19)]
    assert put(client, me, keys[1], holes_count=18, holes=eighteen).status_code == 201
    better = [hole(n, strokes=5 if n <= 4 else 4) for n in range(1, 19)]
    assert put(client, me, keys[2], holes_count=18, holes=better).status_code == 201
    half = [hole(1, strokes=3), hole(2, strokes=3)]
    assert put(client, me, keys[3], holes_count=18, holes=half).status_code == 201
    bests = client.get("/me/golf-rounds", params=YEAR, headers=me).json()["bests"]
    assert bests == {
        "holes_count": 18,
        "best": {"id": keys[2], "strokes": 76, "to_par": 4},
        "average_to_par": 7.0,
    }


def test_an_app_that_does_not_name_golf_is_not_shown_its_runs() -> None:
    # What the other reads go by (reads.py, untouched): an app that does not
    # say it reads golf is given no run of it, with a track or not.
    before = reads_from(["running,football,futsal,trackless,indoor"])
    assert not before.shows("golf")
    assert not before.shows("golf", tracked=False)


# --- The migration ---


def test_the_migration_only_adds_a_table(database_url: str, tmp_path: Path) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    # Only CREATE TABLE: nothing of before is changed or written.
    sql = ours[0].read_text(encoding="utf-8")
    code = "\n".join(
        line for line in sql.splitlines() if not line.lstrip().startswith("--")
    ).upper()
    statements = [one.split()[:2] for one in code.split(";") if one.strip()]
    assert statements == [["CREATE", "TABLE"]]
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    with migrated.connect() as conn:
        before = conn.execute(
            "SELECT to_regclass('run_golf_rounds') IS NULL AS missing"
        ).fetchone()
    assert before is not None and before["missing"]
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    with migrated.connect() as conn:
        user = conn.execute(
            "INSERT INTO users (email, username, password_hash, created_at,"
            " confirmed_16_at) VALUES ('a@example.com', 'runner_1', 'x', now(), now())"
            " RETURNING id"
        ).fetchone()
        assert user is not None
        run = conn.execute(
            "INSERT INTO runs (user_id, key, track, pauses, started_at,"
            " distance_m, duration_s, created_at, activity)"
            " VALUES (%s, %s, NULL, '[]'::jsonb, now(), 0, 60, now(), 'football')"
            " RETURNING id",
            (user["id"], "0" * 16),
        ).fetchone()
        assert run is not None
        # A run without a track (golf always has one): the table checks no
        # sport, the API does.
        conn.execute(
            "INSERT INTO run_golf_rounds (run_id, holes_count, updated_at)"
            " VALUES (%s, 18, now())",
            (run["id"],),
        )
        kept = conn.execute("SELECT holes FROM run_golf_rounds").fetchone()
    assert kept is not None and kept["holes"] == []
