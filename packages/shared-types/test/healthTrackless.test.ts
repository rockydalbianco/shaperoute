import assert from "node:assert/strict";
import { test } from "node:test";

import gym from "../fixtures/gym-session-health.json" with { type: "json" };
import swim from "../fixtures/pool-swim-health.json" with { type: "json" };
import session from "../fixtures/stretch-session-health.json" with { type: "json" };
import {
  GYM_SOURCES,
  type GymSessionRequest,
  HEART_BPM_MAX,
  HEART_BPM_MIN,
  POOL_SWIM_SOURCES,
  type PoolSwimRequest,
  RUN_SOURCES,
  STRETCH_HEALTH_ROUTINE,
  STRETCH_MINUTES_MAX,
  STRETCH_ROUTINE_PATTERN,
  STRETCH_SESSION_ACTIVITIES,
  STRETCH_SESSION_SOURCES,
  type StretchSessionRequest,
} from "../src/index.ts";

// The workouts of Apple Health with no route, added as imported activities
// without a track (TASK-672 part S, ADR-0489). The same fixtures are checked
// by the API's test_health_trackless.py.

function heartOf(request: { heart_avg_bpm?: number; heart_max_bpm?: number }) {
  const { heart_avg_bpm: avg, heart_max_bpm: max } = request;
  assert.ok(avg !== undefined && max !== undefined);
  assert.ok(HEART_BPM_MIN <= avg && avg <= max && max <= HEART_BPM_MAX);
}

test("every source of the three is a source of a run, and «file» is one of each", () => {
  for (const sources of [GYM_SOURCES, STRETCH_SESSION_SOURCES, POOL_SWIM_SOURCES]) {
    assert.ok(sources.every((s) => (RUN_SOURCES as readonly string[]).includes(s)));
    assert.ok((sources as readonly string[]).includes("file"));
  }
});

test("a gym workout of another app has its times and its heart rate, no sets", () => {
  const source = GYM_SOURCES.find((s) => s === gym.source);
  assert.equal(source, "file");
  const request: GymSessionRequest = { ...gym, source };
  assert.ok(Date.parse(request.ended_at) > Date.parse(request.started_at));
  assert.equal(request.sets, undefined);
  assert.equal(request.pauses, undefined);
  assert.equal(request.plan, undefined);
  heartOf(request);
});

test("a session of another app follows no routine of MuW's", () => {
  const source = STRETCH_SESSION_SOURCES.find((s) => s === session.source);
  const activity = STRETCH_SESSION_ACTIVITIES.find((a) => a === session.activity);
  assert.equal(source, "file");
  assert.equal(activity, "yoga");
  const request: StretchSessionRequest = { ...session, source, activity };
  assert.equal(request.routine, STRETCH_HEALTH_ROUTINE);
  assert.match(STRETCH_HEALTH_ROUTINE, STRETCH_ROUTINE_PATTERN);
  // Not a yoga course's key (`course_…`), which the app reads as a day of it.
  assert.ok(!STRETCH_HEALTH_ROUTINE.startsWith("course_"));
  assert.equal(request.exercises, 0);
  assert.equal(request.pauses, undefined);
  assert.ok(request.minutes >= 1 && request.minutes <= STRETCH_MINUTES_MAX);
  heartOf(request);
});

test("a swim of another app has its pool and its lengths", () => {
  const source = POOL_SWIM_SOURCES.find((s) => s === swim.source);
  assert.equal(source, "file");
  const request: PoolSwimRequest = { ...swim, source };
  assert.ok(request.pool_length_m > 0 && request.lengths >= 1);
  assert.equal(request.pauses, undefined);
  heartOf(request);
});
