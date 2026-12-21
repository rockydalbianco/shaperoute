"""`prefer` in the API's request (TASK-601 part B1, ADR-0467): missing or
empty, every request is the one of before (the same engine request, the
same kept file, the same fingerprint); another value is invalid_request
without the value said back; a route that prefers some roads is kept apart
from the plain one, and the archive, which cannot tell them apart, never
answers one nor keeps it."""

from __future__ import annotations

import hashlib
import json
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.models import PREFER_VALUES, RouteRequest, RouteResult
from route_engine.network import FileSource
from route_engine.optimizer import GraphLoader, Plan

from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.images import route_request_of
from shaperoute_api.route_archive import RouteArchive, _kept
from shaperoute_api.route_store import RouteStore, cell, kept_engine
from shaperoute_api.schemas import RouteRequestBody

ROVERETO = (45.8906, 11.0401)
BODY: dict[str, Any] = {"start": list(ROVERETO), "shape": "heart", "distance_m": 5000}
HEART = RouteRequest(start=ROVERETO, shape="heart", distance_m=5000)
QUIET = replace(HEART, prefer=("quiet",))
RESULT = RouteResult(
    points=[(45.8906, 11.0401), (45.8915, 11.0420), (45.8906, 11.0401)],
    distance_m=5100.0,
    similarity=0.9,
    shape="heart",
)


def _request(**fields: Any) -> RouteRequest:
    return route_request_of(RouteRequestBody.model_validate({**BODY, **fields}))


def test_missing_or_empty_is_the_request_of_before() -> None:
    assert _request() == HEART
    assert _request(prefer=[]) == HEART
    assert _request(prefer=["quiet"]) == QUIET
    assert _request(prefer=["quiet", "lit"]).prefer == ("lit", "quiet")


def _app(asked: list[RouteRequest]) -> TestClient:
    def planner(request: RouteRequest, source: GraphLoader) -> Plan:
        asked.append(request)
        return Plan(result=RESULT, search=None)

    unused = Path(__file__).parent / "unused.graphml"
    return TestClient(create_app(FileSource(unused), planner=planner))


def test_the_api_passes_it_on_to_the_engine() -> None:
    asked: list[RouteRequest] = []
    client = _app(asked)
    assert client.post("/routes", json=BODY).status_code == 200
    assert client.post("/routes", json={**BODY, "prefer": ["quiet"]}).status_code == 200
    assert asked == [HEART, QUIET]


@pytest.mark.parametrize(
    "prefer",
    [
        ["green"],
        ["quiet", "<script>alert(1)</script>"],
        "quiet",
        [12345],
        ["quiet", "lit", "quiet"],  # more than there are
        {"quiet": True},
    ],
)
def test_another_value_is_invalid_and_never_said_back(prefer: Any) -> None:
    asked: list[RouteRequest] = []
    response = _app(asked).post("/routes", json={**BODY, "prefer": prefer})
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "invalid_request"
    for said in ("green", "script", "12345", "True"):
        assert said not in response.text
    assert asked == []


def test_an_unknown_value_says_which_are_known() -> None:
    response = _app([]).post("/routes", json={**BODY, "prefer": ["green"]})
    assert response.json()["error"]["message"] == PREFER_VALUES


def _name_of_before(engine: str, request: RouteRequest) -> str:
    """The kept file's name as route_store wrote it before TASK-601 B1."""
    same = {
        "shape": request.shape,
        "word": request.word,
        "style": request.style,
        "distance_m": request.distance_m,
        "activity": request.activity,
        "start": cell(request.start),
    }
    text = json.dumps([kept_engine(request, engine), same], sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()[:24] + ".json"


def test_a_kept_route_keeps_its_file_and_one_that_prefers_is_apart(
    tmp_path: Path,
) -> None:
    kept = RouteStore(tmp_path, engine="engine-a")
    kept.learn([ROVERETO])
    assert kept.put(_request(prefer=[]), RESULT) is True
    assert [p.name for p in tmp_path.glob("*.json")] == [
        _name_of_before("engine-a", HEART)
    ]
    assert kept.get(QUIET) is None  # never the plain route for a quiet one
    quiet = replace(RESULT, similarity=0.8)
    assert kept.put(QUIET, quiet) is True
    assert kept.get(QUIET) == quiet
    assert kept.get(HEART) == RESULT
    lit_too = replace(HEART, prefer=("lit", "quiet"))
    assert kept.get(lit_too) is None
    assert len(kept) == 2


def test_the_archive_keeps_no_route_that_prefers() -> None:
    assert _kept(HEART)
    assert not _kept(QUIET)
    assert not _kept(replace(HEART, prefer=("lit",)))


def test_the_archive_never_answers_a_request_that_prefers(
    migrated_database_url: str,
) -> None:
    database = Database(migrated_database_url)
    database.migrate()
    archive = RouteArchive(database, engine="engine-a")
    assert archive.put(HEART, RESULT) is True
    assert archive.get(HEART) is not None
    assert archive.get(QUIET) is None
    assert archive.put(QUIET, RESULT) is False
    with database.connect() as conn:
        count = conn.execute("SELECT count(*) AS n FROM drawn_routes").fetchone()
    assert count is not None and count["n"] == 1
