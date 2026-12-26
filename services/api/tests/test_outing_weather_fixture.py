"""The app's example of GET /group-runs/{id}/weather (TASK-616 part B,
ADR-0477): packages/shared-types/fixtures/outing-weather.json is what the
API's own body gives, field by field, so the app reads what the API says."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from shaperoute_api.outing_weather import OutingWeatherAnswerBody, OutingWeatherBody
from shaperoute_api.resort_weather import ATTRIBUTION

FIXTURE = (
    Path(__file__).resolve().parents[3]
    / "packages"
    / "shared-types"
    / "fixtures"
    / "outing-weather.json"
)


def _fixture() -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads(FIXTURE.read_text(encoding="utf-8"))
    return loaded


def test_the_fixture_is_the_api_body() -> None:
    example = _fixture()
    body = OutingWeatherAnswerBody.model_validate(example)
    assert body.weather is not None
    assert body.source == ATTRIBUTION
    dumped = json.loads(body.model_dump_json())
    assert set(dumped) == set(example)
    assert set(dumped["weather"]) == set(example["weather"])


def test_the_fixture_has_every_field_of_the_forecast() -> None:
    assert set(_fixture()["weather"]) == set(OutingWeatherBody.model_fields)


def test_no_weather_is_a_body_too() -> None:
    body = OutingWeatherAnswerBody.model_validate({**_fixture(), "weather": None})
    assert body.weather is None
