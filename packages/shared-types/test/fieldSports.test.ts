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
  BASKETBALL,
  FOOTBALL,
  FUTSAL,
  GOLF,
  PADEL,
  RECORDED_SPORTS,
  TENNIS,
} from "../src/sports/index.ts";

// The field sports (TASK-552, ADR-0436): a football match, a five-a-side
// match, a basketball game, a round of golf, a tennis match and a padel
// match, recorded without a shape, after the water sports. The API had them
// first (part A); it reads the same names
// (services/api/tests/test_field_sports_api.py).

const FIELD = ["football", "futsal", "basketball", "golf", "tennis", "padel"] as const;
const SPORTS = [FOOTBALL, FUTSAL, BASKETBALL, GOLF, TENNIS, PADEL];

test("the six field sports are recorded without a shape, never planned", () => {
  assert.deepEqual(
    SPORTS.map((sport) => sport.activity),
    [...FIELD],
  );
  for (const sport of SPORTS) {
    assert.equal(sport.recordOnly, true);
  }
  for (const activity of FIELD) {
    assert.ok((RECORD_ACTIVITIES as readonly string[]).includes(activity));
    assert.ok(!(ACTIVITIES as readonly string[]).includes(activity));
    assert.ok(!(API_ACTIVITIES as readonly string[]).includes(activity));
    assert.ok(!(activity in DISTANCE_LIMITS_M));
    // The contract of the routes keeps only what is drawn.
    assert.ok(!contract.activities.includes(activity));
    assert.ok(!(activity in contract.distance_limits_m));
  }
});

test("they come after the water sports, before the gym, in their order", () => {
  assert.deepEqual(RECORDED_SPORTS.slice(-6), SPORTS);
  const first = RUN_ACTIVITIES.indexOf("football");
  assert.equal(first, RUN_ACTIVITIES.indexOf("surfing") + 1);
  assert.deepEqual(RUN_ACTIVITIES.slice(first, first + 6), [...FIELD]);
  assert.equal(RUN_ACTIVITIES.indexOf("gym"), first + 6);
  assert.deepEqual(runActivities.run_activities, [...RUN_ACTIVITIES]);
  assert.deepEqual(runActivities.record_activities, [...RECORD_ACTIVITIES]);
});

test("an app of today reads them, one of before does not", () => {
  const kinds = reads.kinds.indexOf("football");
  assert.equal(kinds, reads.kinds.indexOf("surfing") + 1);
  assert.deepEqual(reads.kinds.slice(kinds, kinds + 6), [...FIELD]);
  const app = reads.this_app.split(",");
  for (const activity of FIELD) {
    assert.ok(app.includes(activity));
    assert.ok(!reads.old_app_activities.includes(activity));
  }
});
