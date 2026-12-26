import assert from "node:assert/strict";
import { test } from "node:test";

import view from "../fixtures/live-map.json" with { type: "json" };
import pref from "../fixtures/live-map-pref.json" with { type: "json" };
import request from "../fixtures/live-map-pref-request.json" with { type: "json" };
import share from "../fixtures/live-map-share-request.json" with { type: "json" };
import {
  LIVE_MAP_AUDIENCES,
  LIVE_MAP_CELL_M,
  LIVE_MAP_DOTS_MAX,
  LIVE_MAP_HIDDEN_START_M,
  LIVE_MAP_STALE_AFTER_S,
  LIVE_MAP_STRANGER_EVERY_S,
  LIVE_MAP_VIEW_EVERY_S,
  LIVE_MAP_VIEWS_PER_MINUTE_MAX,
  LIVE_UPDATE_EVERY_S,
  LIVE_PAUSED_UPDATE_EVERY_S,
  type LiveMapPref,
  type LiveMapPrefRequest,
  type LiveMapShareRequest,
  type LiveMapView,
  RUN_ACTIVITIES,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_live_map.py (TASK-592,
// ADR-0456).

test("the map starts off, and everyone is the widest choice", () => {
  assert.deepEqual([...LIVE_MAP_AUDIENCES], ["nobody", "followers", "everyone"]);
});

test("the example choice of everyone says 18 or older", () => {
  const body = request as LiveMapPrefRequest;
  assert.ok((LIVE_MAP_AUDIENCES as readonly string[]).includes(body.audience));
  assert.equal(body.audience, "everyone");
  assert.equal(body.adult, true);
  const answer = pref as LiveMapPref;
  assert.equal(answer.audience, body.audience);
  assert.equal(answer.adult_confirmed, true);
});

test("the live the app makes for the map is said to be so", () => {
  const body = share as LiveMapShareRequest;
  assert.deepEqual(body, { made_for_map: true });
});

test("the example map has a follower's dot and a stranger's", () => {
  const body = view as LiveMapView;
  assert.ok(body.dots.length <= LIVE_MAP_DOTS_MAX);
  assert.equal(body.more, false);
  for (const dot of body.dots) {
    assert.ok((RUN_ACTIVITIES as readonly string[]).includes(dot.activity));
    assert.ok(["live", "paused"].includes(dot.state));
    assert.ok(dot.lat >= -90 && dot.lat <= 90);
    assert.ok(dot.lon >= -180 && dot.lon <= 180);
  }
  const near = body.dots.filter((dot) => dot.exact);
  const far = body.dots.filter((dot) => !dot.exact);
  assert.equal(near.length, 1);
  assert.equal(far.length, 1);
  // Only who gets the point itself may open the live.
  assert.equal(typeof near[0].share_id, "string");
  assert.equal(far[0].share_id, null);
});

test("the limits hold together", () => {
  assert.equal(LIVE_MAP_CELL_M, 500);
  assert.equal(LIVE_MAP_HIDDEN_START_M, 500);
  assert.equal(LIVE_MAP_STRANGER_EVERY_S, 60);
  // A paused phone still speaks well within the time a share may be silent.
  assert.ok(LIVE_MAP_STALE_AFTER_S > 2 * LIVE_PAUSED_UPDATE_EVERY_S);
  assert.ok(LIVE_MAP_STALE_AFTER_S > 2 * LIVE_UPDATE_EVERY_S);
  // The app's own pace leaves room for the map being moved.
  assert.ok(60 / LIVE_MAP_VIEW_EVERY_S < LIVE_MAP_VIEWS_PER_MINUTE_MAX);
});
