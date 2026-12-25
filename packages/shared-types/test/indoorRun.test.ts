import assert from "node:assert/strict";
import { test } from "node:test";

import run from "../fixtures/indoor-run.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import {
  HEART_BPM_MAX,
  HEART_BPM_MIN,
  INDOOR_RUN_MAX_M,
  INDOOR_RUN_MAX_S,
  INDOOR_RUN_MAX_SPEED_M_S,
  INDOOR_RUN_READ,
  INDOOR_RUN_SPORTS,
  type IndoorRunRequest,
  RUN_ACTIVITIES,
} from "../src/index.ts";

// A run, a walk or a ride indoors added from Apple Health (TASK-672 part S2,
// ADR-0489). The same fixture is checked by the API's test_indoor_runs.py.

test("the example is a request of the contract, in its limits", () => {
  const activity = INDOOR_RUN_SPORTS.find((sport) => sport === run.activity);
  assert.equal(activity, "running");
  const request: IndoorRunRequest = { ...run, activity };
  const whole = (Date.parse(request.ended_at) - Date.parse(request.started_at)) / 1000;
  assert.ok(whole > 0 && whole <= INDOOR_RUN_MAX_S);
  // Its pauses are left out of its time, and leave some of it.
  const paused = request.paused_s ?? 0;
  assert.ok(Number.isInteger(paused) && paused > 0 && paused < whole);
  const seconds = whole - paused;
  const metres = request.distance_m ?? 0;
  assert.ok(Number.isInteger(metres));
  assert.ok(metres >= 0 && metres <= INDOOR_RUN_MAX_M);
  assert.ok(metres <= INDOOR_RUN_MAX_SPEED_M_S[request.activity] * seconds);
  const { heart_avg_bpm: avg, heart_max_bpm: max } = request;
  assert.ok(avg !== undefined && max !== undefined);
  assert.ok(HEART_BPM_MIN <= avg && avg <= max && max <= HEART_BPM_MAX);
});

test("its sports are runs with a track too: indoors they have none", () => {
  for (const sport of INDOOR_RUN_SPORTS) {
    assert.ok((RUN_ACTIVITIES as readonly string[]).includes(sport));
    assert.ok(INDOOR_RUN_MAX_SPEED_M_S[sport] > 0);
  }
});

test("an API knows the kind; the app of today does not say it yet", () => {
  assert.ok(reads.kinds.includes(INDOOR_RUN_READ));
  assert.ok(!reads.this_app.split(",").includes(INDOOR_RUN_READ));
});
