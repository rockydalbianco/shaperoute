"""POST /pitch-shape (TASK-552 part I2, ADR-0436): a shape, a number or a
word drawn on a pitch by the engine, for the signed in, a few a minute,
422 for what the pitch cannot hold, 503 past the time the engine has."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from route_engine.pitch_shape import PITCH_SHAPES
from test_personal_bests import (
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    signed_up,
)

import shaperoute_api.pitch_shapes as pitch_shapes
from shaperoute_api.db import Database
from shaperoute_api.pitch_shapes import (
    DRAWS_PER_MINUTE,
    PitchShapeRequestBody,
    answer_of,
    plan,
)

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"

# A futsal court, 40 by 20 m (as test_pitches.COURT): too small for a shape.
COURT = [
    [46.0657805, 11.1215022],
    [46.0655742, 11.1219269],
    [46.0657215, 11.1220756],
    [46.0659279, 11.1216508],
]


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def request(**changes: Any) -> dict[str, Any]:
    """The fixture's request, with `changes`; None takes a field out."""
    body = {**_load("pitch-shape-request.json"), **changes}
    return {key: value for key, value in body.items() if value is not None}


# --- Without the server ---


def test_the_fixtures_agree() -> None:
    body = PitchShapeRequestBody.model_validate(_load("pitch-shape-request.json"))
    answer = answer_of(body, plan(body)).model_dump(mode="json")
    assert answer == _load("pitch-shape.json")


def test_the_route_is_closed_and_measured() -> None:
    answer = _load("pitch-shape.json")
    assert answer["points"][0] == answer["points"][-1]
    assert answer["number"] == 23 and answer["shape"] is None
    assert 1000 < answer["distance_m"] < 1500


def test_the_pitch_shapes_are_the_engine_s() -> None:
    for shape in PITCH_SHAPES:
        PitchShapeRequestBody.model_validate(request(number=None, shape=shape))


@pytest.mark.parametrize(
    "changes",
    [
        {"number": None},  # nothing to draw
        {"shape": "heart"},  # two things
        {"number": 0},
        {"number": 100},
        {"number": "23"},
        {"number": None, "word": "GO!"},
        {"number": None, "word": "CAMPIONES"},  # nine letters
        {"number": None, "shape": "smiley"},
        {"near": [91, 11]},
        {"pitch": {"corners": COURT[:3], "source": "osm"}},
        {"pitch": {"corners": COURT, "source": "gps"}},
        {"colour": "red"},
    ],
)
def test_a_wrong_request_is_refused(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        PitchShapeRequestBody.model_validate(request(**changes))


def test_a_word_is_answered_in_capitals() -> None:
    body = PitchShapeRequestBody.model_validate(request(number=None, word="goal"))
    answer = answer_of(body, plan(body))
    assert (answer.word, answer.number, answer.shape) == ("GOAL", None, None)


# --- The endpoint ---


def test_post_pitch_shape_draws_it(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    answer = client.post("/pitch-shape", json=request(), headers=me)
    assert answer.status_code == 200, answer.text
    assert answer.json() == _load("pitch-shape.json")


def test_post_pitch_shape_is_for_the_signed_in(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    assert client.post("/pitch-shape", json=request()).status_code == 401


def test_a_shape_on_a_small_pitch_is_not_drawable(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    body = request(
        number=None, shape="heart", pitch={"corners": COURT, "source": "taps"}
    )
    answer = client.post("/pitch-shape", json=body, headers=me)
    assert answer.status_code == 422
    error = answer.json()["error"]
    assert error["code"] == "shape_not_drawable"
    assert "40 m" in error["message"]


def test_a_word_too_long_for_a_small_pitch_is_not_drawable(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    body = request(
        number=None, word="FORZA", pitch={"corners": COURT, "source": "taps"}
    )
    answer = client.post("/pitch-shape", json=body, headers=me)
    assert answer.status_code == 422
    assert answer.json()["error"]["code"] == "shape_not_drawable"


def test_a_wrong_request_is_422(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    answer = client.post("/pitch-shape", json=request(number=100), headers=me)
    assert answer.status_code == 422


def test_an_account_draws_a_few_a_minute(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    for _ in range(DRAWS_PER_MINUTE):
        assert (
            client.post("/pitch-shape", json=request(), headers=me).status_code == 200
        )
    answer = client.post("/pitch-shape", json=request(), headers=me)
    assert answer.status_code == 429
    assert answer.json()["error"]["code"] == "too_many_requests"
    # Another account is not held up.
    other = signed_up(client, 2)
    assert client.post("/pitch-shape", json=request(), headers=other).status_code == 200


def test_an_engine_too_slow_is_503(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def slow(body: PitchShapeRequestBody) -> Any:
        time.sleep(0.5)
        return plan(body)

    monkeypatch.setattr(pitch_shapes, "plan", slow)
    monkeypatch.setattr(pitch_shapes, "PLAN_TIMEOUT_S", 0.05)
    me = signed_up(client, 1)
    answer = client.post("/pitch-shape", json=request(), headers=me)
    assert answer.status_code == 503
    assert answer.json()["error"]["code"] == "engine_error"


def test_the_contract_has_the_api_s_numbers() -> None:
    from route_engine.numbers import HIGHEST, LOWEST
    from route_engine.pitch_shape import (
        BIG_SHORT_SIDE_M,
        BIG_WORD_LETTERS,
        SMALL_WORD_LETTERS,
    )

    contract = (REPO / "packages" / "shared-types" / "src" / "pitchShape.ts").read_text(
        encoding="utf-8"
    )
    for name, value in (
        ("PITCH_NUMBER_MIN", LOWEST),
        ("PITCH_NUMBER_MAX", HIGHEST),
        ("PITCH_WORD_SMALL", SMALL_WORD_LETTERS),
        ("PITCH_WORD_BIG", BIG_WORD_LETTERS),
        ("PITCH_SHAPE_BIG_SIDE_M", int(BIG_SHORT_SIDE_M)),
        ("PITCH_DRAWS_PER_MINUTE", DRAWS_PER_MINUTE),
    ):
        assert f"export const {name} = {value};" in contract, name
    shapes = ", ".join(f'"{shape}"' for shape in PITCH_SHAPES)
    assert f"export const PITCH_SHAPES = [{shapes}] as const;" in contract
