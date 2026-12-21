"""The season of the «Matches» page (TASK-552 part B4a, ADR-0436), in a real
PostgreSQL: the owner's runs of one sport in the days asked, each with its
match when it has one, their totals and records."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient
from test_matches import football, match, put
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.db import Database
from shaperoute_api.matches import (
    MAX_LIST_DAYS,
    MatchListBody,
    match_records,
    match_totals,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
# The days of five_k: the first of November 2026, and the next.
SEASON = {"sport": "football", "from": "2026-08-01", "to": "2027-07-31"}
Headers = dict[str, str]


def season(app: TestClient, headers: Headers, **changes: str) -> Any:
    answer = app.get("/me/matches", params={**SEASON, **changes}, headers=headers)
    assert answer.status_code == 200, answer.text
    return answer.json()


# --- The contract, without a database ---


def test_the_example_is_an_answer_whose_sums_add_up() -> None:
    example = json.loads((FIXTURES / "match-list.json").read_text(encoding="utf-8"))
    body = MatchListBody.model_validate(
        {**example, "from_day": example["from"], "to_day": example["to"]}
    )
    assert body.model_dump(by_alias=True, mode="json") == example
    assert match_totals(body.matches) == body.totals
    assert match_records(body.matches) == body.records


def test_no_match_no_records() -> None:
    assert match_records([]).goals is None
    assert match_records([]).distance is None


# --- With a database ---


def test_the_season_lists_runs_with_their_match_and_sums_them(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football(client, me)
    # The next day, a match without its match: the summary never sent.
    saved(client, me, KEYS[1], five_k(60, day=1, activity="football"))
    # A run, and another sport: not in the list.
    saved(client, me, KEYS[2], five_k(60, day=2))
    assert put(client, me).status_code == 201
    listed = season(client, me)
    assert listed["activity"] == "football"
    assert listed["from"] == "2026-08-01" and listed["to"] == "2027-07-31"
    assert [row["id"] for row in listed["matches"]] == [KEYS[1], KEYS[0]]
    bare, played = listed["matches"]
    assert bare["score_us"] is None and bare["team"] is None and bare["goals"] == 0
    assert played["team"] == "Bar Sport" and played["format"] == "seven"
    assert (played["score_us"], played["score_them"]) == (4, 2)
    # The example's taps: two goals (one at the end), an assist.
    assert (played["goals"], played["assists"]) == (2, 1)
    assert played["distance_m"] == 5100 and played["duration_s"] == 4590
    assert listed["totals"] == {
        "played": 2,
        "wins": 1,
        "draws": 0,
        "losses": 0,
        "goals": 2,
        "assists": 1,
        "distance_m": 10200,
    }
    # The same metres in both: the earlier match keeps the record.
    assert listed["records"] == {
        "goals": {"id": KEYS[0], "value": 2},
        "distance": {"id": KEYS[0], "value": 5100},
    }


def test_draws_and_losses(client: TestClient, database: Database) -> None:  # noqa: F811
    me = signed_up(client, 1)
    football(client, me)
    saved(client, me, KEYS[1], five_k(60, day=1, activity="football"))
    no_taps: dict[str, Any] = {"events": [], "halves": []}
    assert put(client, me, score_us=1, score_them=1, **no_taps).status_code == 201
    assert (
        put(client, me, key=KEYS[1], score_us=0, score_them=3, **no_taps).status_code
        == 201
    )
    totals = season(client, me)["totals"]
    assert (totals["wins"], totals["draws"], totals["losses"]) == (0, 1, 1)
    assert season(client, me)["records"]["goals"] is None


def test_only_the_owner_the_sport_and_the_days(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    football(client, me)
    assert put(client, me).status_code == 201
    assert season(client, other)["matches"] == []
    assert season(client, me, sport="futsal")["matches"] == []
    # Both days counted: the first of November alone has it, the 2nd not.
    assert (
        len(season(client, me, **{"from": "2026-11-01", "to": "2026-11-01"})["matches"])
        == 1
    )
    assert (
        season(client, me, **{"from": "2026-11-02", "to": "2026-11-30"})["matches"]
        == []
    )
    empty = season(client, other)
    assert empty["totals"]["played"] == 0 and empty["records"] == {
        "goals": None,
        "distance": None,
    }


def test_what_a_season_cannot_be(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    backwards = {**SEASON, "from": "2026-12-01", "to": "2026-11-01"}
    assert client.get("/me/matches", params=backwards, headers=me).status_code == 422
    long = {**SEASON, "from": "2026-01-01", "to": "2027-02-05"}
    assert (
        client.get("/me/matches", params=long, headers=me).status_code == 422
    ), f"more than {MAX_LIST_DAYS} days"
    other_sport = {**SEASON, "sport": "running"}
    assert client.get("/me/matches", params=other_sport, headers=me).status_code == 422
    assert client.get("/me/matches", params=SEASON).status_code == 401
    # The last day Python counts has no day after it: 422, not a 500
    # (TASK-573 part C2); the day before it is a season like any other.
    last = {**SEASON, "from": "9999-12-31", "to": "9999-12-31"}
    assert client.get("/me/matches", params=last, headers=me).status_code == 422
    near = {**SEASON, "from": "9999-12-30", "to": "9999-12-30"}
    assert client.get("/me/matches", params=near, headers=me).status_code == 200


def test_the_example_match_is_the_one_saved() -> None:
    # The list counts the taps of the example PUT: two goals, one assist.
    kinds = [event["kind"] for event in match()["events"]]
    assert kinds.count("goal") == 2 and kinds.count("assist") == 1
