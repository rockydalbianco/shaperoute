import assert from "node:assert/strict";
import { test } from "node:test";

import contract from "../fixtures/contract.json" with { type: "json" };
import pilatesSession from "../fixtures/pilates-session.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import runActivities from "../fixtures/run-activities.json" with { type: "json" };
import yogaSession from "../fixtures/yoga-session.json" with { type: "json" };
import {
  ACTIVITIES,
  RECORD_ACTIVITIES,
  RUN_ACTIVITIES,
  STRETCH_EXERCISES_MAX,
  STRETCH_MINUTES_MAX,
  STRETCH_ROUTINE_PATTERN,
  STRETCH_SESSION_ACTIVITIES,
  STRETCH_SESSION_MAX_S,
  type StretchSessionRequest,
  TRACKLESS_ACTIVITIES,
} from "../src/index.ts";
import { PILATES, TRACKLESS_SPORTS } from "../src/sports/index.ts";

// A pilates session (TASK-676 part B, ADR-0492): a stretching session saved
// as another activity, as yoga. The API had it first (part A, migration
// 0137); it reads the same names and the same fixture
// (services/api/tests/test_pilates_api.py).

test("pilates is saved without a track, after yoga, the last of all", () => {
  assert.deepEqual(PILATES, { activity: "pilates", trackless: true });
  assert.equal(TRACKLESS_SPORTS.at(-1), PILATES);
  assert.deepEqual([...TRACKLESS_ACTIVITIES], ["gym", "stretching", "yoga", "pilates"]);
  assert.equal(RUN_ACTIVITIES.at(-1), "pilates");
  assert.equal(RUN_ACTIVITIES.at(-2), "yoga");
  assert.deepEqual(runActivities.trackless_activities, [...TRACKLESS_ACTIVITIES]);
  assert.deepEqual(runActivities.run_activities, [...RUN_ACTIVITIES]);
});

test("it is never planned nor recorded with a track", () => {
  assert.ok(!(ACTIVITIES as readonly string[]).includes("pilates"));
  assert.ok(!(RECORD_ACTIVITIES as readonly string[]).includes("pilates"));
  assert.ok(!contract.activities.includes("pilates"));
  assert.ok(!("pilates" in contract.distance_limits_m));
});

test("an app of today reads it with what has no track, one of before does not", () => {
  assert.equal(reads.kinds.indexOf("pilates"), reads.kinds.indexOf("yoga") + 1);
  assert.equal(reads.kinds.indexOf("trackless"), reads.kinds.indexOf("pilates") + 1);
  const said = reads.this_app.split(",");
  assert.ok(said.includes("pilates") && said.includes("trackless"));
  assert.ok(!reads.old_app_activities.includes("pilates"));
});

test("the example pilates session is a request of the contract", () => {
  assert.equal(STRETCH_SESSION_ACTIVITIES.at(-1), "pilates");
  const request: StretchSessionRequest = {
    ...pilatesSession,
    activity: STRETCH_SESSION_ACTIVITIES[2],
  };
  assert.equal(pilatesSession.activity, "pilates");
  const length_s =
    (Date.parse(request.ended_at) - Date.parse(request.started_at)) / 1000;
  assert.ok(length_s > 0 && length_s <= STRETCH_SESSION_MAX_S);
  assert.match(request.routine, STRETCH_ROUTINE_PATTERN);
  assert.ok(request.minutes >= 1 && request.minutes <= STRETCH_MINUTES_MAX);
  assert.ok(request.exercises >= 0 && request.exercises <= STRETCH_EXERCISES_MAX);
  for (const pause of request.pauses ?? []) {
    assert.ok(pause.from_s <= pause.to_s && pause.to_s <= length_s);
  }
  // The fields of a yoga session, no more.
  assert.deepEqual(Object.keys(pilatesSession), Object.keys(yogaSession));
});
