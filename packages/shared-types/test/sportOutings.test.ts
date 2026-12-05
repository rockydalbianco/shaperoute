import assert from "node:assert/strict";
import { test } from "node:test";

import outings from "../fixtures/sport-outings.json" with { type: "json" };
import water from "../fixtures/water-outings.json" with { type: "json" };
import {
  OUTING_ACTIVITIES,
  OUTINGS_MAX_DAYS,
  type OutingActivity,
  type SportOutings,
} from "../src/index.ts";

// The same JSON is validated by the API's test_sport_outings.py (TASK-526 part A).
const isOutingActivity = (value: string): value is OutingActivity =>
  (OUTING_ACTIVITIES as readonly string[]).includes(value);

test("the outings are the type, of one sport without «Draw», the latest first", () => {
  assert.ok(isOutingActivity(outings.activity));
  const body: SportOutings = { ...outings, activity: outings.activity };
  const times = body.outings.map((outing) => Date.parse(outing.started_at));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  const from = Date.parse(body.from);
  const to = Date.parse(body.to);
  assert.ok(to >= from);
  assert.ok((to - from) / 86_400_000 + 1 <= OUTINGS_MAX_DAYS);
  // Climb and top are null for a run that kept no heights.
  assert.ok(body.outings.some((outing) => outing.climb_m === null));
});

test("on the water the outings have their top speed and a surf session its waves", () => {
  // The API's test_water_outings.py validates the same JSON (TASK-533 part C).
  assert.ok(isOutingActivity(water.activity));
  const body: SportOutings = { ...water, activity: water.activity };
  const [latest, before] = body.outings;
  assert.equal(latest.top_speed_mps, 6.53);
  assert.equal(latest.waves, 6);
  assert.equal(latest.longest_wave_m, 124);
  // An outing saved before part C1 has none of them.
  assert.equal(before.top_speed_mps, null);
});
