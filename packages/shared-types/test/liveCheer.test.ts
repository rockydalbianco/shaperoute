import assert from "node:assert/strict";
import { test } from "node:test";

import pref from "../fixtures/live-cheer-pref.json" with { type: "json" };
import request from "../fixtures/live-cheer-request.json" with { type: "json" };
import sent from "../fixtures/live-cheer-sent.json" with { type: "json" };
import list from "../fixtures/live-cheers.json" with { type: "json" };
import {
  LIVE_CHEERS,
  LIVE_CHEER_ALERT_EVERY_S,
  LIVE_CHEER_EVERY_S,
  LIVE_CHEER_KEPT_DAYS,
  LIVE_CHEER_LINES_MAX,
  LIVE_CHEERS_PER_MINUTE_MAX,
  LIVE_UPDATE_EVERY_S,
  type LiveCheerPref,
  type LiveCheerRequest,
  type LiveCheerSent,
  type LiveCheers,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_live_cheers.py (TASK-592
// part B, ADR-0456).

test("the ready cheers are four, never a text", () => {
  assert.deepEqual([...LIVE_CHEERS], ["bravo", "go", "clap", "fire"]);
});

test("the example cheer is sent and says when the next one may go", () => {
  const body = request as LiveCheerRequest;
  assert.ok((LIVE_CHEERS as readonly string[]).includes(body.cheer));
  const answer = sent as LiveCheerSent;
  assert.equal(answer.cheer, body.cheer);
  assert.ok(!Number.isNaN(Date.parse(answer.again_at)));
});

test("the example list counts the people who cheered", () => {
  const body = list as LiveCheers;
  assert.ok(body.cheers.length <= LIVE_CHEER_LINES_MAX);
  for (const cheer of body.cheers) {
    assert.ok((LIVE_CHEERS as readonly string[]).includes(cheer.cheer));
    assert.equal(typeof cheer.person.username, "string");
  }
  const times = body.cheers.map((cheer) => Date.parse(cheer.at));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => a - b),
  );
  const people = new Set(body.cheers.map((cheer) => cheer.person.public_id));
  assert.equal(body.people, people.size);
  assert.equal(body.muted, false);
  assert.equal(body.thanked, false);
  assert.equal((pref as LiveCheerPref).muted, false);
});

test("the limits hold together", () => {
  assert.equal(LIVE_CHEER_EVERY_S, 300);
  assert.equal(LIVE_CHEER_ALERT_EVERY_S, 30);
  assert.equal(LIVE_CHEER_KEPT_DAYS, 7);
  // The owner's phone reads its cheers with the points it sends: more often
  // than it is told of them.
  assert.ok(LIVE_UPDATE_EVERY_S <= LIVE_CHEER_ALERT_EVERY_S);
  // One sender may cheer a few people at once, not everybody at once.
  assert.ok(LIVE_CHEERS_PER_MINUTE_MAX >= 10);
});
