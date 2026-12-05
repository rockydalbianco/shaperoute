"""A football or five-a-side match (TASK-552 part B2, ADR-0436), in a real
PostgreSQL: kept besides its run, for the run's owner, replaced when sent
again, gone with the run."""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.db import Database, migrations
from shaperoute_api.matches import (
    HEAT_COLUMNS,
    HEAT_ROWS,
    HEAT_ZONE_MAX_S,
    MATCH_SPORTS,
    MAX_HALF_S,
    PITCH_ANGLE_SLACK_DEG,
    POSITIONS,
    MatchRequestBody,
)
from shaperoute_api.pitches import PITCH_SIDE_MIN_M

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
CONTRACT = REPO / "packages" / "shared-types" / "src" / "match.ts"
MIGRATION = "0102_matches.sql"
PITCH_MIGRATION = "0105_match_pitch.sql"
HEAT_MIGRATION = "0108_match_heat.sql"
Headers = dict[str, str]


def match(**changes: Any) -> dict[str, Any]:
    body = json.loads((FIXTURES / "match.json").read_text(encoding="utf-8"))
    return {**body, **changes}


def pitch(**changes: Any) -> dict[str, Any]:
    body = json.loads((FIXTURES / "match-pitch.json").read_text(encoding="utf-8"))
    return {**body, **changes}


def heat(**changes: Any) -> dict[str, Any]:
    """The example heat map, with its pitch (fixtures/match-heat.json)."""
    body = json.loads((FIXTURES / "match-heat.json").read_text(encoding="utf-8"))
    return {**body, **changes}


def football(
    app: TestClient, headers: Headers, key: str = KEYS[0], sport: str = "football"
) -> None:
    """A run of 76 minutes and a half (51 steps of 90 s), as a match."""
    saved(app, headers, key, five_k(90, activity=sport))


def put(app: TestClient, headers: Headers, key: str = KEYS[0], **changes: Any) -> Any:
    return app.put(f"/me/matches/{key}", json=match(**changes), headers=headers)


def rows(db: Database) -> int:
    with db.connect() as conn:
        row = conn.execute("SELECT count(*) AS n FROM run_matches").fetchone()
    assert row is not None
    return int(row["n"])


# --- The contract, without a database ---


def test_the_example_is_a_request() -> None:
    body = MatchRequestBody.model_validate(match())
    assert body.format == "seven"
    assert [event.kind for event in body.events] == ["goal", "assist", "yellow", "goal"]


def test_the_contract_says_the_same_positions_and_limits() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    for sport, positions in POSITIONS.items():
        said = re.search(rf"{sport}: \[([^\]]*)\]", contract)
        assert said is not None
        assert tuple(re.findall(r'"([a-z]+)"', said.group(1))) == positions
    assert f"MATCH_HALF_MAX_S = {MAX_HALF_S};" in contract
    assert tuple(POSITIONS) == MATCH_SPORTS


def test_the_contract_says_the_same_pitch_limits() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    assert f"PITCH_SIDE_MIN_M = {PITCH_SIDE_MIN_M:g};" in contract
    assert f"PITCH_ANGLE_SLACK_DEG = {PITCH_ANGLE_SLACK_DEG:g};" in contract
    assert 'PITCH_SOURCES = ["osm", "taps"]' in contract


def test_the_example_pitch_is_a_pitch() -> None:
    body = MatchRequestBody.model_validate(match(pitch=pitch()))
    assert body.pitch is not None and body.pitch.source == "osm"
    assert MatchRequestBody.model_validate(match(pitch=None)).pitch is None


# A corner of the example moved: a side of 9 m, a corner far from square.
_SMALL = [[46.0670355, 11.1209329], [46.0670355, 11.1210329]]
_SKEW = [[46.0670355, 11.1209329], [46.0673431, 11.1221509]]


@pytest.mark.parametrize(
    "changes",
    [
        {"source": "gps"},
        {"corners": pitch()["corners"][:3]},
        {"corners": [*pitch()["corners"], pitch()["corners"][0]]},
        {"corners": [[91, 11], *pitch()["corners"][1:]]},
        {"corners": [*_SMALL, [46.0676, 11.1210329], [46.0676, 11.1209329]]},
        {"corners": [*_SKEW, [46.0680, 11.1225], [46.0675764, 11.1206491]]},
        {"extra": 1},
    ],
)
def test_what_a_pitch_cannot_be(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        MatchRequestBody.model_validate(match(pitch=pitch(**changes)))


def test_the_contract_says_the_same_heat_zones() -> None:
    contract = CONTRACT.read_text(encoding="utf-8")
    assert f"MATCH_HEAT_COLUMNS = {HEAT_COLUMNS};" in contract
    assert f"MATCH_HEAT_ROWS = {HEAT_ROWS};" in contract
    assert f"MATCH_HEAT_ZONE_MAX_S = {HEAT_ZONE_MAX_S};" in contract


def test_the_example_heat_map_is_a_heat_map() -> None:
    body = MatchRequestBody.model_validate(match(**heat()))
    assert body.heat is not None and len(body.heat) == HEAT_COLUMNS * HEAT_ROWS
    assert body.pitch is not None
    assert MatchRequestBody.model_validate(match(**heat(heat=None))).heat is None


_ZONES = HEAT_COLUMNS * HEAT_ROWS


@pytest.mark.parametrize(
    "changes",
    [
        # Without its pitch.
        {"pitch": None},
        {"heat": [0] * (_ZONES - 1)},
        {"heat": [0] * (_ZONES + 1)},
        {"heat": [-1] + [0] * (_ZONES - 1)},
        {"heat": [HEAT_ZONE_MAX_S + 1] + [0] * (_ZONES - 1)},
        {"heat": [1.5] + [0] * (_ZONES - 1)},
        {"heat": ["10"] + [0] * (_ZONES - 1)},
    ],
)
def test_what_a_heat_map_cannot_be(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        MatchRequestBody.model_validate(match(**heat(**changes)))


def test_names_are_kept_without_the_spaces_around() -> None:
    body = MatchRequestBody.model_validate(match(team="  Bar Sport ", opponent=None))
    assert body.team == "Bar Sport" and body.opponent is None


@pytest.mark.parametrize(
    "changes",
    [
        {"score_us": -1},
        {"score_them": 100},
        {"format": "five"},
        {"position": "striker"},
        {"team": "   "},
        {"opponent": "x" * 61},
        # An event in a half the match did not have, or after its whistle.
        {"halves": [{"from_s": 120, "to_s": 1980}]},
        {"events": [{"kind": "goal", "half": 1, "second": 1861}]},
        # Its half without its second.
        {"events": [{"kind": "goal", "half": 1, "second": None}]},
        {"events": [{"kind": "own_goal", "half": None, "second": None}]},
        # A half backwards, too long, or the second before the first.
        {"halves": [{"from_s": 500, "to_s": 400}]},
        {"halves": [{"from_s": 0, "to_s": MAX_HALF_S + 1}]},
        {
            "halves": [{"from_s": 0, "to_s": 1800}, {"from_s": 1700, "to_s": 3500}],
            "events": [],
        },
        {"halves": [{"from_s": i * 100, "to_s": i * 100 + 50} for i in range(3)]},
        # More goals and assists than the team scored, more cards than a
        # match gives.
        {"score_us": 2},
        {"events": [{"kind": "red", "half": None, "second": None}] * 2},
        {"events": [{"kind": "yellow", "half": None, "second": None}] * 3},
        {"extra": 1},
    ],
)
def test_what_a_match_cannot_be(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        MatchRequestBody.model_validate(match(**changes))


# --- Saved and given back ---


def test_it_is_saved_for_its_run_and_given_back(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    answer = put(client, me)
    assert answer.status_code == 201, answer.text
    kept = answer.json()
    assert kept["id"] == KEYS[0] and kept["activity"] == "football"
    assert kept["score_us"] == 4 and kept["score_them"] == 2
    assert kept["halves"] == match()["halves"]
    assert kept["events"] == match()["events"]
    assert client.get(f"/me/matches/{KEYS[0]}", headers=me).json() == kept


def test_its_pitch_is_saved_and_given_back(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    answer = put(client, me, pitch=pitch())
    assert answer.status_code == 201, answer.text
    assert answer.json()["pitch"] == pitch()
    got = client.get(f"/me/matches/{KEYS[0]}", headers=me).json()
    assert got["pitch"] == pitch()
    # Sent again without it, the match has none: what was sent replaces.
    again = put(client, me)
    assert again.status_code == 200 and again.json()["pitch"] is None
    tapped = put(client, me, pitch=pitch(source="taps"))
    assert tapped.json()["pitch"]["source"] == "taps"


def test_its_heat_map_is_saved_and_given_back(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    answer = put(client, me, **heat())
    assert answer.status_code == 201, answer.text
    assert answer.json()["heat"] == heat()["heat"]
    got = client.get(f"/me/matches/{KEYS[0]}", headers=me).json()
    assert got["heat"] == heat()["heat"] and got["pitch"] == heat()["pitch"]
    # Sent again without it, the match has none: what was sent replaces.
    again = put(client, me, pitch=pitch())
    assert again.status_code == 200 and again.json()["heat"] is None
    # A heat map without its pitch is refused, and what was there stays.
    assert put(client, me, heat=heat()["heat"]).status_code == 422
    assert client.get(f"/me/matches/{KEYS[0]}", headers=me).json()["pitch"] == pitch()


def test_a_pitch_of_no_pitch_is_refused(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    bad = pitch(corners=[*_SMALL, [46.0676, 11.1210329], [46.0676, 11.1209329]])
    assert put(client, me, pitch=bad).status_code == 422
    assert rows(database) == 0


def test_sent_again_it_replaces_what_was_there(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    assert put(client, me).status_code == 201
    # The summary corrected later: a goal more, no card.
    events = [
        {"kind": "goal", "half": 1, "second": 1380},
        {"kind": "goal", "half": None, "second": None},
        {"kind": "goal", "half": None, "second": None},
    ]
    again = put(client, me, score_us=5, events=events, team=None)
    assert again.status_code == 200, again.text
    assert again.json()["score_us"] == 5
    assert again.json()["events"] == events
    assert again.json()["team"] is None
    assert rows(database) == 1


def test_a_five_a_side_match_has_its_positions_and_no_format(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me, sport="futsal")
    no_format = put(client, me, format=None, position="pivot")
    assert no_format.status_code == 201, no_format.text
    assert no_format.json()["activity"] == "futsal"
    assert no_format.json()["format"] is None
    assert put(client, me, format="seven", position="pivot").status_code == 422
    assert put(client, me, format=None, position="midfielder").status_code == 422


def test_a_football_position_is_one_of_football(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    assert put(client, me, position="winger").status_code == 422
    assert put(client, me, position="goalkeeper").status_code == 201


def test_the_halves_are_inside_the_run(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    # The track lasts 4590 s: a whistle two minutes after its last fix is
    # still the match, later is not.
    late = [{"from_s": 1200, "to_s": 3000}, {"from_s": 3100, "to_s": 4711}]
    assert put(client, me, halves=late, events=[]).status_code == 422
    ok = [{"from_s": 1200, "to_s": 3000}, {"from_s": 3100, "to_s": 4710}]
    assert put(client, me, halves=ok, events=[]).status_code == 201
    assert rows(database) == 1


def test_a_match_without_halves_is_the_summary_alone(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    # The phone in the bag: the score and the taps of the end.
    me = signed_up(client, 1)
    football(client, me)
    events = [{"kind": "goal", "half": None, "second": None}]
    answer = put(client, me, halves=[], events=events, position=None)
    assert answer.status_code == 201, answer.text
    assert answer.json()["halves"] == [] and answer.json()["position"] is None


def test_no_match_for_a_run_of_another_sport_or_not_there(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me, key=KEYS[1], sport="running")
    assert put(client, me, key=KEYS[1]).status_code == 404
    assert put(client, me, key=KEYS[2]).status_code == 404
    assert client.get(f"/me/matches/{KEYS[1]}", headers=me).status_code == 404
    assert rows(database) == 0


def test_only_its_owner_saves_and_sees_it(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    football(client, me)
    assert put(client, me).status_code == 201
    assert put(client, other).status_code == 404
    assert client.get(f"/me/matches/{KEYS[0]}", headers=other).status_code == 404
    assert client.get(f"/me/matches/{KEYS[0]}").status_code == 401
    assert rows(database) == 1


def test_a_run_without_its_match_has_none(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    assert client.get(f"/me/matches/{KEYS[0]}", headers=me).status_code == 404


def test_deleting_the_run_deletes_its_match(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    assert put(client, me).status_code == 201
    assert client.delete(f"/me/activities/{KEYS[0]}", headers=me).status_code == 204
    assert rows(database) == 0
    assert client.get(f"/me/matches/{KEYS[0]}", headers=me).status_code == 404


# --- The migration ---


def test_the_migration_adds_its_table_once(database_url: str, tmp_path: Path) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert migrated.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    with migrated.connect() as conn:
        columns = conn.execute(
            "SELECT column_name FROM information_schema.columns"
            " WHERE table_name = 'run_matches' ORDER BY ordinal_position"
        ).fetchall()
    assert [row["column_name"] for row in columns] == [
        "run_id",
        "format",
        "team",
        "opponent",
        "position",
        "score_us",
        "score_them",
        "halves",
        "events",
        "updated_at",
    ]


def test_the_pitch_migration_leaves_the_matches_of_before_without_one(
    database_url: str, tmp_path: Path
) -> None:
    ours = [path for path in migrations() if path.name == PITCH_MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < PITCH_MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    with migrated.connect() as conn:
        before = conn.execute(
            "SELECT count(*) AS n FROM information_schema.columns"
            " WHERE table_name = 'run_matches' AND column_name = 'pitch'"
        ).fetchone()
    assert before is not None and before["n"] == 0
    shutil.copy(ours[0], tmp_path / PITCH_MIGRATION)
    assert migrated.migrate(tmp_path) == [PITCH_MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    with migrated.connect() as conn:
        column = conn.execute(
            "SELECT is_nullable, column_default FROM information_schema.columns"
            " WHERE table_name = 'run_matches' AND column_name = 'pitch'"
        ).fetchone()
        check = conn.execute(
            "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint"
            " WHERE conname = 'run_matches_pitch_check'"
        ).fetchone()
    assert column is not None
    assert column["is_nullable"] == "YES" and column["column_default"] is None
    assert check is not None and "jsonb_typeof(pitch)" in check["def"]


def test_the_heat_migration_leaves_the_matches_of_before_without_one(
    database_url: str, tmp_path: Path
) -> None:
    ours = [path for path in migrations() if path.name == HEAT_MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < HEAT_MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    migrated = Database(database_url)
    migrated.migrate(tmp_path)
    with migrated.connect() as conn:
        before = conn.execute(
            "SELECT count(*) AS n FROM information_schema.columns"
            " WHERE table_name = 'run_matches' AND column_name = 'heat'"
        ).fetchone()
    assert before is not None and before["n"] == 0
    shutil.copy(ours[0], tmp_path / HEAT_MIGRATION)
    assert migrated.migrate(tmp_path) == [HEAT_MIGRATION.removesuffix(".sql")]
    assert migrated.migrate(tmp_path) == []
    with migrated.connect() as conn:
        column = conn.execute(
            "SELECT is_nullable, column_default FROM information_schema.columns"
            " WHERE table_name = 'run_matches' AND column_name = 'heat'"
        ).fetchone()
        check = conn.execute(
            "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint"
            " WHERE conname = 'run_matches_heat_check'"
        ).fetchone()
    assert column is not None
    assert column["is_nullable"] == "YES" and column["column_default"] is None
    assert check is not None and "pitch IS NOT NULL" in check["def"]
