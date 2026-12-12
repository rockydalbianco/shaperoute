import assert from "node:assert/strict";
import { test } from "node:test";

import bell from "../fixtures/live-bell.json" with { type: "json" };
import {
  LIVE_BELL_EVERY_H,
  type LiveBell,
  type LiveStartedPushData,
} from "../src/index.ts";

// The same fixture is checked by the API's test_live_bells.py (TASK-592
// part C, ADR-0456).

test("the example bell is on, and says nothing else", () => {
  const body = bell as LiveBell;
  assert.equal(body.on, true);
  assert.deepEqual(Object.keys(body), ["on"]);
});

test("a person's bell rings at most once a day", () => {
  assert.equal(LIVE_BELL_EVERY_H, 24);
});

test("the notification carries the share and never a place", () => {
  const data: LiveStartedPushData = {
    kind: "live_started",
    share_id: "0b3c6f0e-6d0f-4c58-9d3e-2f6f3f1d2a11",
  };
  assert.deepEqual(Object.keys(data).sort(), ["kind", "share_id"]);
});
