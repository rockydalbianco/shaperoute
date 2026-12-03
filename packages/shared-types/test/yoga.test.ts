import assert from "node:assert/strict";
import { test } from "node:test";

import contract from "../fixtures/contract.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import runActivities from "../fixtures/run-activities.json" with { type: "json" };
import stretchSession from "../fixtures/stretch-session.json" with { type: "json" };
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
  type StretchSession,
  type StretchSessionRequest,
  TRACKLESS_ACTIVITIES,
} from "../src/index.ts";
import { TRACKLESS_SPORTS, YOGA } from "../src/sports/index.ts";

// A yoga session (TASK-531 part B, ADR-0426): a stretching session saved as
// another activity. The API had it first (part B1, migration 0096); it reads
// the same names and the same fixture (services/api/tests/test_yoga_api.py).

test("yoga is saved without a track, after stretching, the last of all", () => {
  assert.deepEqual(YOGA, { activity: "yoga", trackless: true });
  assert.equal(TRACKLESS_SPORTS.at(-1), YOGA);
  assert.deepEqual([...TRACKLESS_ACTIVITIES], ["gym", "stretching", "yoga"]);
  assert.equal(RUN_ACTIVITIES.at(-1), "yoga");
  assert.equal(
    RUN_ACTIVITIES.indexOf("yoga"),
    RUN_ACTIVITIES.indexOf("stretching") + 1,
  );
  assert.deepEqual(runActivities.trackless_activities, [...TRACKLESS_ACTIVITIES]);
  assert.deepEqual(runActivities.run_activities, [...RUN_ACTIVITIES]);
});

test("it is never planned nor recorded with a track", () => {
  assert.ok(!(ACTIVITIES as readonly string[]).includes("yoga"));
  assert.ok(!(RECORD_ACTIVITIES as readonly string[]).includes("yoga"));
  assert.ok(!contract.activities.includes("yoga"));
  assert.ok(!("yoga" in contract.distance_limits_m));
});

test("an app of today reads it with what has no track, one of before does not", () => {
  assert.equal(reads.kinds.indexOf("yoga"), reads.kinds.indexOf("stretching") + 1);
  assert.equal(reads.kinds.indexOf("trackless"), reads.kinds.indexOf("yoga") + 1);
  const said = reads.this_app.split(",");
  assert.ok(said.includes("yoga") && said.includes("trackless"));
  assert.ok(!reads.old_app_activities.includes("yoga"));
});

test("a session says what it is saved as, stretching when it says nothing", () => {
  assert.deepEqual([...STRETCH_SESSION_ACTIVITIES], ["stretching", "yoga"]);
  for (const activity of STRETCH_SESSION_ACTIVITIES) {
    assert.ok((TRACKLESS_ACTIVITIES as readonly string[]).includes(activity));
  }
  // The request of before, as every app sent it: no activity.
  const before: StretchSessionRequest = stretchSession;
  assert.equal(before.activity, undefined);
  // The answer of an API of before has none either.
  const saved: StretchSession = {
    id: "0190a1b2-0000-7000-8000-000000000001",
    started_at: stretchSession.started_at,
    duration_s: 600,
    routine: stretchSession.routine,
    minutes: stretchSession.minutes,
    exercises: stretchSession.exercises,
  };
  assert.equal(saved.activity, undefined);
});

test("the example yoga session is a request of the contract", () => {
  const request: StretchSessionRequest = {
    ...yogaSession,
    activity: STRETCH_SESSION_ACTIVITIES[1],
  };
  assert.equal(yogaSession.activity, "yoga");
  const length_s =
    (Date.parse(request.ended_at) - Date.parse(request.started_at)) / 1000;
  assert.ok(length_s > 0 && length_s <= STRETCH_SESSION_MAX_S);
  assert.match(request.routine, STRETCH_ROUTINE_PATTERN);
  assert.ok(request.minutes >= 1 && request.minutes <= STRETCH_MINUTES_MAX);
  assert.ok(request.exercises >= 0 && request.exercises <= STRETCH_EXERCISES_MAX);
  for (const pause of request.pauses ?? []) {
    assert.ok(pause.from_s <= pause.to_s && pause.to_s <= length_s);
  }
  // But for the activity, the fields of a stretching session.
  assert.deepEqual(
    Object.keys(yogaSession).filter((field) => field !== "activity"),
    Object.keys(stretchSession),
  );
});
