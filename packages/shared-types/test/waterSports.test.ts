import assert from "node:assert/strict";
import { test } from "node:test";

import contract from "../fixtures/contract.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import runActivities from "../fixtures/run-activities.json" with { type: "json" };
import {
  ACTIVITIES,
  API_ACTIVITIES,
  DISTANCE_LIMITS_M,
  RECORD_ACTIVITIES,
  RUN_ACTIVITIES,
} from "../src/index.ts";
import {
  KITESURFING,
  RECORDED_SPORTS,
  SAILING,
  SURFING,
  WINDSURFING,
} from "../src/sports/index.ts";

// The water sports (TASK-533, ADR-0428): an outing under sail, on a
// windsurf, with a kite or on a surfboard, recorded without a shape, after a
// day of mountaineering. The API had them first (part A); it reads the same
// names (services/api/tests/test_water_sports_api.py).

const WATER = ["sailing", "windsurfing", "kitesurfing", "surfing"] as const;

test("the four water sports are recorded without a shape, never planned", () => {
  assert.deepEqual(
    [SAILING, WINDSURFING, KITESURFING, SURFING].map((sport) => sport.activity),
    [...WATER],
  );
  for (const sport of [SAILING, WINDSURFING, KITESURFING, SURFING]) {
    assert.equal(sport.recordOnly, true);
  }
  for (const activity of WATER) {
    assert.ok((RECORD_ACTIVITIES as readonly string[]).includes(activity));
    assert.ok(!(ACTIVITIES as readonly string[]).includes(activity));
    assert.ok(!(API_ACTIVITIES as readonly string[]).includes(activity));
    assert.ok(!(activity in DISTANCE_LIMITS_M));
    // The contract of the routes keeps only what is drawn.
    assert.ok(!contract.activities.includes(activity));
    assert.ok(!(activity in contract.distance_limits_m));
  }
});

test("they come after a day of mountaineering, before the field sports, in their order", () => {
  // The six field sports (TASK-552) come after them, then the gym.
  assert.deepEqual(RECORDED_SPORTS.slice(5, 9), [
    SAILING,
    WINDSURFING,
    KITESURFING,
    SURFING,
  ]);
  const first = RUN_ACTIVITIES.indexOf("sailing");
  assert.equal(first, RUN_ACTIVITIES.indexOf("alpinism") + 1);
  assert.deepEqual(RUN_ACTIVITIES.slice(first, first + 4), [...WATER]);
  assert.equal(RUN_ACTIVITIES.indexOf("football"), first + 4);
  assert.deepEqual(runActivities.run_activities, [...RUN_ACTIVITIES]);
  assert.deepEqual(runActivities.record_activities, [...RECORD_ACTIVITIES]);
});

test("an app of today reads them, one of before does not", () => {
  const kinds = reads.kinds.indexOf("sailing");
  assert.equal(kinds, reads.kinds.indexOf("alpinism") + 1);
  assert.deepEqual(reads.kinds.slice(kinds, kinds + 4), [...WATER]);
  const app = reads.this_app.split(",");
  for (const activity of WATER) {
    assert.ok(app.includes(activity));
    assert.ok(!reads.old_app_activities.includes(activity));
  }
});
