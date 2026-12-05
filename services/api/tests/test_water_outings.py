"""The outings on the water for their «Today» (TASK-533 part C1, ADR-0428).

At the end of an outing under sail, on a windsurf, with a kite or on a
surfboard the phone sends its top speed (held ten seconds, three on a
surfboard) with the figures of PUT /me/activities/{key}/stats, and a surf
session its waves and its longest wave. The API keeps the top speed for the
four, the waves for surfing alone, and GET /me/sport-outings gives them back
with each outing; an outing saved before, and every other sport, has none.

The outings are the 5.1 km of the bests' tests (test_personal_bests.py), on
the first of November 2026 plus `day`.
"""

from __future__ import annotations

import json
from typing import Any, get_args

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_personal_bests import (
    FIXTURES,
    KEYS,
    database,  # noqa: F401  (the fixture of the bests' tests)
    five_k,
    saved,
    signed_up,
)
from test_sport_outings import client  # noqa: F401  (the outings' client)

from shaperoute_api.activities import RunActivity
from shaperoute_api.run_stats import (
    MAX_WAVE_M,
    MAX_WAVES,
    SURF,
    WATER_SPORTS,
    RunStatsRequestBody,
)
from shaperoute_api.sport_outings import OutingActivity, SportOutingsBody

NOVEMBER = {"from": "2026-11-01", "to": "2026-11-30"}
Headers = dict[str, str]


def _sent() -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads(
        (FIXTURES / "water-stats-request.json").read_text(encoding="utf-8")
    )
    return loaded


def _figures(
    client: TestClient, headers: Headers, key: str, **changes: Any  # noqa: F811
) -> None:
    answer = client.put(
        f"/me/activities/{key}/stats", json={**_sent(), **changes}, headers=headers
    )
    assert answer.status_code == 200, answer.text


def _outings(
    client: TestClient, headers: Headers, activity: str  # noqa: F811
) -> list[dict[str, Any]]:
    answer = client.get(
        "/me/sport-outings", params={**NOVEMBER, "activity": activity}, headers=headers
    )
    assert answer.status_code == 200, answer.text
    outings: list[dict[str, Any]] = answer.json()["outings"]
    return outings


def test_the_water_sports_are_activities_with_outings() -> None:
    assert set(WATER_SPORTS) <= set(get_args(RunActivity))
    assert set(WATER_SPORTS) <= set(get_args(OutingActivity))
    assert SURF in WATER_SPORTS


def test_the_example_is_a_request() -> None:
    sent = RunStatsRequestBody.model_validate(_sent())
    assert (sent.top_speed_mps, sent.waves, sent.longest_wave_m) == (6.53, 6, 124.0)


def test_the_water_outings_example_is_the_body() -> None:
    # packages/shared-types/fixtures/water-outings.json, read by the app (C2).
    example = json.loads((FIXTURES / "water-outings.json").read_text(encoding="utf-8"))
    body = SportOutingsBody.model_validate(
        {**example, "from_day": example["from"], "to_day": example["to"]}
    )
    assert body.activity == SURF
    assert (body.outings[0].waves, body.outings[1].waves) == (6, None)


@pytest.mark.parametrize(
    "changes",
    [
        {"waves": -1},
        {"waves": MAX_WAVES + 1},
        {"waves": 2.5},
        {"longest_wave_m": -0.1},
        {"longest_wave_m": MAX_WAVE_M + 1},
    ],
)
def test_what_the_phone_may_not_send(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        RunStatsRequestBody.model_validate({**_sent(), **changes})


def test_a_surf_session_keeps_its_top_speed_and_its_waves(
    client: TestClient, database: Any  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(30, day=1, activity="surfing"))
    _figures(client, me, KEYS[0], top_speed_mps=6.534, longest_wave_m=124.04)
    (outing,) = _outings(client, me, "surfing")
    assert outing["id"] == KEYS[0]
    assert (outing["top_speed_mps"], outing["waves"], outing["longest_wave_m"]) == (
        6.53,
        6,
        124.0,
    )
    # Sent again without them: the whole of it each time.
    _figures(client, me, KEYS[0], top_speed_mps=None, waves=None, longest_wave_m=None)
    (outing,) = _outings(client, me, "surfing")
    assert (outing["top_speed_mps"], outing["waves"], outing["longest_wave_m"]) == (
        None,
        None,
        None,
    )


@pytest.mark.parametrize("sport", ["sailing", "windsurfing", "kitesurfing"])
def test_under_sail_the_top_speed_and_no_waves(
    client: TestClient, database: Any, sport: str  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(30, day=2, activity=sport))
    # An app that sends waves for a boat: ignored, not refused.
    _figures(client, me, KEYS[0], top_speed_mps=11.2)
    (outing,) = _outings(client, me, sport)
    assert (outing["top_speed_mps"], outing["waves"], outing["longest_wave_m"]) == (
        11.2,
        None,
        None,
    )


def test_an_outing_without_figures_and_another_sport_have_none(
    client: TestClient, database: Any  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    # Saved before part C1: no figures at all.
    saved(client, me, KEYS[0], five_k(30, day=1, activity="windsurfing"))
    (outing,) = _outings(client, me, "windsurfing")
    assert (outing["top_speed_mps"], outing["waves"], outing["longest_wave_m"]) == (
        None,
        None,
        None,
    )
    # Up a mountain they are not kept, even when an app sends them.
    saved(client, me, KEYS[1], five_k(30, day=2, activity="alpinism"))
    _figures(client, me, KEYS[1])
    (climb,) = _outings(client, me, "alpinism")
    assert (climb["top_speed_mps"], climb["waves"], climb["longest_wave_m"]) == (
        None,
        None,
        None,
    )
    # Each sport its own outings.
    assert [o["id"] for o in _outings(client, me, "surfing")] == []
