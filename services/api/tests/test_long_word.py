"""A word of too many letters is refused before the engine is asked
(TASK-707): the time to compose one can double with every letter, hours for
30. The engine's check of a word and its `compose` fail here, so that a word
of 30 letters is never composed, not even by a test."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.models import InvalidRequestError, RouteRequest
from route_engine.network import FileSource
from route_engine.optimizer import GraphLoader, Plan
from route_engine.words import MAX_WORD_LETTERS

from shaperoute_api import replay
from shaperoute_api.app import create_app, to_request
from shaperoute_api.kept_routes import install_kept_routes
from shaperoute_api.schemas import RouteRequestBody

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
TRENTO = [46.0671, 11.1214]
# 3 km for each of 8 letters: the length is the only thing wrong below.
WORD: dict[str, Any] = {"start": TRENTO, "distance_m": 24000, "activity": "running"}
# H is one of the letters that may be joined along the top line too: here each
# one more does double the work.
TOO_LONG = [9, 30]


def refused(letters: int) -> dict[str, Any]:
    """The answer of the API, as it was when the engine alone refused."""
    return {
        "error": {
            "code": "invalid_request",
            "message": f"a word has at most 8 letters, got {letters}",
            "suggested_distance_m": None,
            "reason": None,
        }
    }


@pytest.fixture
def never_composed(monkeypatch: pytest.MonkeyPatch) -> None:
    def asked(*args: object, **kwargs: object) -> None:
        raise AssertionError("a word too long must never reach the engine")

    # Its check too: the API's own must refuse, also once the engine counts
    # the letters before it composes them.
    monkeypatch.setattr("route_engine.models.compose", asked)
    monkeypatch.setattr("route_engine.models.check_word", asked)


@pytest.fixture
def client() -> TestClient:
    def planner(request: RouteRequest, source: GraphLoader) -> Plan:
        raise AssertionError("a word too long must never be drawn")

    app = create_app(FileSource(Path("unused.graphml")), planner=planner)
    install_kept_routes(app, None)
    return TestClient(app)


@pytest.mark.parametrize("letters", TOO_LONG)
@pytest.mark.parametrize("placement", ["free", "anchored"])
@pytest.mark.usefixtures("never_composed")
def test_a_long_word_is_refused_before_it_is_composed(
    letters: int, placement: str
) -> None:
    body = RouteRequestBody(**WORD, word="H" * letters, placement=placement)
    with pytest.raises(InvalidRequestError) as refusal:
        to_request(body)
    assert str(refusal.value) == f"a word has at most 8 letters, got {letters}"


@pytest.mark.parametrize("letters", TOO_LONG)
@pytest.mark.parametrize("path", ["/route-jobs", "/routes"])
@pytest.mark.usefixtures("never_composed")
def test_a_route_is_refused_with_the_error_of_before(
    client: TestClient, path: str, letters: int
) -> None:
    answer = client.post(path, json={**WORD, "word": "H" * letters})
    assert answer.status_code == 422, answer.text
    assert answer.json() == refused(letters)


@pytest.mark.parametrize("letters", TOO_LONG)
@pytest.mark.usefixtures("never_composed")
def test_so_are_the_kept_routes_the_gpx_and_the_replay(
    client: TestClient, letters: int
) -> None:
    long = {**WORD, "word": "H" * letters}
    kept = client.post("/kept-routes", json={"requests": [long]})
    assert (kept.status_code, kept.json()) == (422, refused(letters))
    gpx = json.loads((FIXTURES / "gpx-request.json").read_text(encoding="utf-8"))
    file = client.post("/gpx", json={**gpx, "request": long})
    assert (file.status_code, file.json()) == (422, refused(letters))
    with pytest.raises(InvalidRequestError, match=f"got {letters}$"):
        replay.request_of({"kind": "word", "request": long})


def test_the_words_of_the_refusal_are_the_engines() -> None:
    # One letter over: a few milliseconds, whatever the engine does with it.
    word = "H" * (MAX_WORD_LETTERS + 1)
    with pytest.raises(InvalidRequestError) as engine:
        RouteRequest(start=(TRENTO[0], TRENTO[1]), distance_m=30000, word=word)
    with pytest.raises(InvalidRequestError) as api:
        to_request(RouteRequestBody(**{**WORD, "distance_m": 30000}, word=word))
    assert str(api.value) == str(engine.value)


@pytest.mark.parametrize(
    ("word", "name"),
    [
        ("HHHHHHHH", "HHHHHHHH"),
        ("  ciaociao ", "CIAOCIAO"),  # the spaces around do not count
        ("straßen", "STRASSEN"),  # seven typed, eight in capitals
    ],
)
def test_a_word_of_eight_letters_still_passes(word: str, name: str) -> None:
    request = to_request(RouteRequestBody(**WORD, word=word))
    assert isinstance(request, RouteRequest)
    assert request.name == name


@pytest.mark.usefixtures("never_composed")
def test_the_letters_are_counted_in_capitals_as_the_engine_does() -> None:
    # Eight typed, nine in capitals: STRASSENN.
    with pytest.raises(InvalidRequestError, match="at most 8 letters, got 9$"):
        to_request(RouteRequestBody(**WORD, word="straßenn"))
