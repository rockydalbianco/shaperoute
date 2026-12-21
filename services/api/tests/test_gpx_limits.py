"""POST /gpx within its limits (TASK-565 part D, ADR-0443): the result the
app sends back has at most as many points, directions, turns, alternatives
as the engine could write, with room to spare; the limits are the
request's, never the answer's (RouteResultBody)."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from route_engine.network import FileSource

from shaperoute_api.app import create_app
from shaperoute_api.schemas import (
    GPX_MAX_ALTERNATIVES,
    GPX_MAX_DIRECTIONS,
    GPX_MAX_OUTLINE_POINTS,
    GPX_MAX_STRETCHES,
    GPX_MAX_TURNS,
    GPX_MAX_WARNINGS,
    MAX_ROUTE_POINTS,
    GpxRequestBody,
    RouteResultBody,
    gpx_result_problem,
)

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"


def _request() -> dict[str, Any]:
    body: dict[str, Any] = json.loads(
        (FIXTURES / "gpx-request.json").read_text(encoding="utf-8")
    )
    return body


def _result() -> RouteResultBody:
    return GpxRequestBody.model_validate(_request()).result


def test_the_limits_are_those_decided() -> None:
    assert MAX_ROUTE_POINTS == 50_000
    assert (GPX_MAX_ALTERNATIVES, GPX_MAX_DIRECTIONS) == (3, 10_000)
    assert (GPX_MAX_TURNS, GPX_MAX_STRETCHES) == (1_000, 1_000)
    assert (GPX_MAX_OUTLINE_POINTS, GPX_MAX_WARNINGS) == (50_000, 50)


def test_the_contract_example_is_within_the_limits() -> None:
    assert gpx_result_problem(_result()) is None


@pytest.mark.parametrize(
    ("field", "most"),
    [
        ("points", MAX_ROUTE_POINTS),
        ("directions", GPX_MAX_DIRECTIONS),
        ("turns", GPX_MAX_TURNS),
        ("on_foot", GPX_MAX_STRETCHES),
        ("warnings", GPX_MAX_WARNINGS),
    ],
)
def test_each_list_stops_at_its_limit(field: str, most: int) -> None:
    # Only the counts matter here: the items are not validated again.
    result = _result()
    at_most = result.model_copy(update={field: [None] * most, "alternatives": []})
    assert gpx_result_problem(at_most) is None
    beyond = result.model_copy(update={field: [None] * (most + 1)})
    assert gpx_result_problem(beyond) == (
        f"the result's {field}: at most {most}, got {most + 1}"
    )


def test_the_placed_outline_counts_its_points_in_all_lines() -> None:
    line = [(46.0, 11.0)] * (GPX_MAX_OUTLINE_POINTS // 2)
    result = _result()
    assert (
        gpx_result_problem(result.model_copy(update={"placed_outline": [line, line]}))
        is None
    )
    beyond = result.model_copy(update={"placed_outline": [line, line, [(46.0, 11.0)]]})
    assert gpx_result_problem(beyond) == (
        f"the result's placed_outline points: at most {GPX_MAX_OUTLINE_POINTS}, "
        f"got {GPX_MAX_OUTLINE_POINTS + 1}"
    )


def test_an_alternative_has_the_same_limits_and_no_alternatives() -> None:
    result = _result()
    [other] = result.alternatives
    too_long = other.model_copy(update={"points": [None] * (MAX_ROUTE_POINTS + 1)})
    assert gpx_result_problem(
        result.model_copy(update={"alternatives": [too_long]})
    ) == (
        f"an alternative's points: at most {MAX_ROUTE_POINTS}, "
        f"got {MAX_ROUTE_POINTS + 1}"
    )
    nested = other.model_copy(update={"alternatives": [other]})
    assert gpx_result_problem(result.model_copy(update={"alternatives": [nested]})) == (
        "an alternative's alternatives: at most 0, got 1"
    )


def test_a_body_beyond_the_limits_is_refused_by_the_model() -> None:
    body = _request()
    other = body["result"]["alternatives"][0]
    body["result"]["alternatives"] = [copy.deepcopy(other) for _ in range(4)]
    with pytest.raises(ValidationError, match="alternatives: at most 3, got 4"):
        GpxRequestBody.model_validate(body)
    body = _request()
    body["result"]["points"] = [[46.0, 11.0]] * (MAX_ROUTE_POINTS + 1)
    with pytest.raises(ValidationError, match="points: at most 50000"):
        GpxRequestBody.model_validate(body)


def test_post_gpx_answers_422_beyond_the_limits() -> None:
    client = TestClient(create_app(FileSource(Path("unused.graphml"))))
    assert client.post("/gpx", json=_request()).status_code == 200
    body = _request()
    body["result"]["directions"] = body["result"]["directions"] * (
        GPX_MAX_DIRECTIONS // len(body["result"]["directions"]) + 1
    )
    answer = client.post("/gpx", json=body)
    assert answer.status_code == 422
    assert answer.json()["error"]["code"] == "invalid_request"
    assert "directions: at most 10000" in answer.json()["error"]["message"]


def test_a_route_answer_keeps_no_limit_of_its_own() -> None:
    # The routes' answer is the same model: it never refuses what it holds.
    result = _result()
    many = result.model_copy(update={"points": [(46.0, 11.0)] * (MAX_ROUTE_POINTS + 1)})
    RouteResultBody.model_validate(many.model_dump())
