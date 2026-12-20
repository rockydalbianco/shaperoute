"""The court and the heat map of a match of basketball or tennis (TASK-552
part J1, ADR-0436), in a real PostgreSQL: kept with the match, given back
only to an app that reads them, left as they are by an app of before."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from route_engine.geo import local_to_latlon
from test_court_matches import played
from test_personal_bests import (
    KEYS,
    START,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    signed_up,
)

from shaperoute_api.court_matches import (
    COURT_HEAT_ZONES,
    READS_COURT_HEAT,
    CourtMatchRequestBody,
)
from shaperoute_api.db import Database
from shaperoute_api.matches import MatchPitchBody
from shaperoute_api.reads import READS_HEADER

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
MIGRATION = "0128_court_heat.sql"
Headers = dict[str, str]


def example(**changes: Any) -> dict[str, Any]:
    path = FIXTURES / "court-match-request-heat.json"
    return {**json.loads(path.read_text(encoding="utf-8")), **changes}


def reading(headers: Headers) -> Headers:
    return {**headers, READS_HEADER: f"tennis, basketball, {READS_COURT_HEAT.upper()} "}


def put(app: TestClient, headers: Headers, body: dict[str, Any]) -> Any:
    return app.put(f"/me/court-matches/{KEYS[0]}", json=body, headers=headers)


def get(app: TestClient, headers: Headers) -> Any:
    answer = app.get(f"/me/court-matches/{KEYS[0]}", headers=headers)
    assert answer.status_code == 200, answer.text
    return answer.json()


def rectangle(
    length: float, width: float, corner_deg: float = 90.0
) -> list[list[float]]:
    """Four corners near START, the long side east; the second corner's
    angle `corner_deg`."""
    import math

    lean = width / math.tan(math.radians(corner_deg)) if corner_deg != 90 else 0.0
    xy = [(0.0, 0.0), (length, 0.0), (length + lean, width), (lean, width)]
    return [list(local_to_latlon(START, x, y)) for x, y in xy]


# --- The contract, without a database ---


def test_the_example_is_a_request_with_its_court_and_heat() -> None:
    body = CourtMatchRequestBody.model_validate(example())
    assert body.court is not None and body.court.source == "osm"
    assert body.heat is not None and len(body.heat) == COURT_HEAT_ZONES["tennis"]
    assert body.says_the_court()
    plain = {k: v for k, v in example().items() if k not in ("court", "heat")}
    assert not CourtMatchRequestBody.model_validate(plain).says_the_court()
    assert CourtMatchRequestBody.model_validate(
        {**plain, "court": None}
    ).says_the_court()


@pytest.mark.parametrize(
    "changes",
    [
        {"court": None},  # a heat map without its court
        {"court": {"corners": rectangle(50, 18), "source": "osm"}},
        {"court": {"corners": rectangle(20, 6), "source": "taps"}},
        {"court": {"corners": rectangle(36, 18, 70), "source": "taps"}},
        {"court": {"corners": rectangle(36, 18)[:3], "source": "taps"}},
        # A corner given twice: a side of 0 m, refused, not a 500.
        {
            "court": {
                "corners": [*rectangle(36, 18)[:3], rectangle(36, 18)[0]],
                "source": "taps",
            }
        },
        {"court": {"corners": rectangle(36, 18), "source": "guess"}},
        {"heat": [1, 2, 3, 4, 5, -6]},
        {"heat": [1, 2, 3, 4, 5, 60_000]},
        {"heat": [1, 2, 3, 4, 5, 6.5]},
        {"heat": [1, 2, 3, 4, 5, 6, 7]},
    ],
)
def test_what_no_court_or_heat_map_is_is_refused(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        CourtMatchRequestBody.model_validate(example(**changes))


# --- In the database ---


def test_the_migration_widens_the_check_alone(database: Database) -> None:  # noqa: F811
    text = (Path(__file__).resolve().parents[1] / "migrations" / MIGRATION).read_text(
        encoding="utf-8"
    )
    # It writes no row: only the check changes.
    assert "UPDATE" not in text.upper() and "INSERT" not in text.upper()
    with psycopg.connect(database.url) as conn:
        (check,) = conn.execute(
            "SELECT pg_get_constraintdef(oid) FROM pg_constraint"
            " WHERE conname = 'run_matches_heat_check'"
        ).fetchone()  # type: ignore[misc]
    for zones in ("96", "6", "3"):
        assert zones in check


def test_a_match_keeps_its_court_for_an_app_that_reads_it(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    answer = put(client, reading(me), example())
    assert answer.status_code == 201, answer.text
    assert answer.json()["court"]["source"] == "osm"
    assert answer.json()["heat"] == example()["heat"]
    seen = get(client, reading(me))
    assert seen["court"]["corners"] == example()["court"]["corners"]
    assert seen["heat"] == example()["heat"]
    # An app of before never meets them.
    before = get(client, me)
    assert "court" not in before and "heat" not in before
    assert "court" not in put(client, me, example()).json()


def test_an_app_of_before_keeps_the_court_null_takes_it_away(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    assert put(client, reading(me), example()).status_code == 201
    plain = {k: v for k, v in example().items() if k not in ("court", "heat")}
    assert (
        put(
            client,
            me,
            {
                **plain,
                "score_us": 1,
                "score_them": 1,
                "sets": [
                    {"us": 6, "them": 4},
                    {"us": 3, "them": 6},
                    {"us": 5, "them": 5},
                ],
            },
        ).status_code
        == 200
    )
    seen = get(client, reading(me))
    assert seen["heat"] == example()["heat"] and seen["score_us"] == 1
    assert put(client, reading(me), {**plain, "court": None}).status_code == 200
    seen = get(client, reading(me))
    assert "court" not in seen and "heat" not in seen


def test_basketball_has_three_zones(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "basketball")
    path = FIXTURES / "court-match-request-basketball.json"
    body = json.loads(path.read_text(encoding="utf-8"))
    court = {"corners": rectangle(32, 19), "source": "taps"}
    assert (
        put(
            client, me, {**body, "court": court, "heat": [1, 2, 3, 4, 5, 6]}
        ).status_code
        == 422
    )
    answer = put(client, reading(me), {**body, "court": court, "heat": [600, 300, 100]})
    assert answer.status_code == 201, answer.text
    assert answer.json()["heat"] == [600, 300, 100]


def test_padel_keeps_a_court_and_no_heat_map(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "padel")
    padel = example(format=None, position="left_side")
    court = {"corners": rectangle(20, 10), "source": "osm"}
    answer = put(client, me, {**padel, "court": court})
    assert answer.status_code == 422
    assert "heat map" in answer.json()["error"]["message"]
    plain = {k: v for k, v in padel.items() if k != "heat"}
    assert put(client, reading(me), {**plain, "court": court}).status_code == 201


def test_no_more_time_in_the_zones_than_in_the_match(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    # The periods of the example are 4 320 s in all.
    answer = put(client, me, example(heat=[1500, 1500, 1500, 0, 0, 0]))
    assert answer.status_code == 422
    assert put(client, me, example(heat=[1440, 1440, 1440, 0, 0, 0])).status_code == 201


def test_the_table_refuses_another_count_of_zones(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    assert put(client, me, example()).status_code == 201
    with (
        psycopg.connect(database.url) as conn,
        pytest.raises(psycopg.errors.CheckViolation),
    ):
        conn.execute("UPDATE run_matches SET heat = ARRAY[1, 2, 3, 4, 5]")


def test_a_court_without_its_heat_map_clears_the_one_kept(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    assert put(client, reading(me), example()).status_code == 201
    alone = {k: v for k, v in example().items() if k != "heat"}
    assert put(client, reading(me), alone).status_code == 200
    seen = get(client, reading(me))
    assert seen["court"]["corners"] == example()["court"]["corners"]
    assert "heat" not in seen


def test_a_corner_given_twice_is_422_not_500(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    played(client, me, "tennis")
    corners = rectangle(36, 18)
    twice = {"corners": [*corners[:3], corners[0]], "source": "taps"}
    assert put(client, me, example(court=twice)).status_code == 422


def test_a_football_pitch_with_a_corner_given_twice_is_refused_too() -> None:
    # The same check in matches.py: a ValueError (422), not a 500.
    corners = rectangle(40, 20)
    with pytest.raises(ValidationError):
        MatchPitchBody.model_validate(
            {"corners": [*corners[:3], corners[0]], "source": "taps"}
        )
    MatchPitchBody.model_validate({"corners": corners, "source": "taps"})
