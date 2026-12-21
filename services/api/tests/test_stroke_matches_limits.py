"""POST /stroke-matches within its limits (TASK-565 part B, ADR-0443):
`from`, where the stroke before ended, is at most 10 km from the stroke's
first point, or the area read would hold everything between them."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from route_engine.geo import local_to_latlon
from route_engine.network import BBox, Graph

from shaperoute_api.app import create_app
from shaperoute_api.stroke_matches import (
    FROM_TOO_FAR,
    MAX_FROM_M,
    MAX_STROKE_M,
    StrokeMatchRequestBody,
)

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"


def _request() -> dict[str, Any]:
    body: dict[str, Any] = json.loads(
        (FIXTURES / "stroke-match-request.json").read_text("utf-8")
    )
    return body


def _from_at(metres: float) -> dict[str, Any]:
    """The fixture's request with `from` `metres` east of its first point."""
    body = _request()
    lat, lon = body["line"][0]
    body["from"] = list(local_to_latlon((lat, lon), metres, 0.0))
    return body


def test_from_may_be_as_far_as_a_stroke_is_long() -> None:
    assert MAX_FROM_M == MAX_STROKE_M == 10_000
    assert FROM_TOO_FAR == "`from` is more than 10 km from the stroke's first point"


def test_a_from_within_ten_km_is_taken() -> None:
    StrokeMatchRequestBody.model_validate(_request())
    StrokeMatchRequestBody.model_validate(_from_at(9_900))


def test_a_from_farther_is_refused() -> None:
    with pytest.raises(ValidationError, match="more than 10 km"):
        StrokeMatchRequestBody.model_validate(_from_at(10_100))


def test_the_first_stroke_has_no_from_and_no_limit() -> None:
    body = _request()
    del body["from"]
    StrokeMatchRequestBody.model_validate(body)


def test_a_far_from_is_refused_before_any_map_is_read() -> None:
    class _Roads:
        def __init__(self) -> None:
            self.loaded: list[BBox] = []

        def load(self, bbox: BBox) -> Graph:
            self.loaded.append(bbox)
            raise AssertionError("no map is read for a refused stroke")

    roads = _Roads()
    body = _request()
    body["from"] = [41.9028, 12.4964]  # Rome, for a stroke in Trento
    answer = TestClient(create_app(roads)).post("/stroke-matches", json=body)
    assert answer.status_code == 422
    assert answer.json()["error"]["code"] == "invalid_request"
    assert FROM_TOO_FAR in answer.json()["error"]["message"]
    assert roads.loaded == []
