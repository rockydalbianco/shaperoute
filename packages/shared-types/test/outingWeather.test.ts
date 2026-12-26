import assert from "node:assert/strict";
import { test } from "node:test";

import answer from "../fixtures/outing-weather.json" with { type: "json" };
import type { OutingWeatherAnswer } from "../src/index.ts";

// The weather of a group outing (TASK-616, ADR-0477): the body of
// services/api/shaperoute_api/outing_weather.py.

const FORECAST = [
  "at",
  "temperature_c",
  "symbol",
  "wind_ms",
  "precipitation_mm",
  "updated_at",
  "stale",
];

test("the answer has the forecast and its source, nothing else", () => {
  const body = answer as OutingWeatherAnswer;
  assert.deepEqual(Object.keys(body).sort(), ["source", "weather"]);
  assert.equal(body.source, "MET Norway");
  assert.ok(body.weather !== null);
  assert.deepEqual(Object.keys(body.weather).sort(), [...FORECAST].sort());
});

test("the forecast is numbers and times: never a place nor a person", () => {
  const body = answer as OutingWeatherAnswer;
  const forecast = body.weather;
  assert.ok(forecast !== null);
  assert.ok(!Number.isNaN(Date.parse(forecast.at)));
  assert.ok(
    forecast.updated_at !== null && !Number.isNaN(Date.parse(forecast.updated_at)),
  );
  assert.equal(typeof forecast.temperature_c, "number");
  assert.equal(typeof forecast.stale, "boolean");
  const text = JSON.stringify(body);
  for (const word of ["lat", "lon", "public_id", "username"]) {
    assert.ok(!text.includes(`"${word}"`));
  }
});
