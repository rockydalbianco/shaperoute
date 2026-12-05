import assert from "node:assert/strict";
import { test } from "node:test";

import indoor from "../fixtures/indoor-match.json" with { type: "json" };
import match from "../fixtures/match.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import {
  HEART_BPM_MAX,
  HEART_BPM_MIN,
  INDOOR_MATCH_MAX_DISTANCE_M,
  INDOOR_MATCH_MAX_S,
  INDOOR_MATCH_MAX_SPEED_M_S,
  INDOOR_MATCH_SPORTS,
  INDOOR_READ,
  type IndoorMatchRequest,
  MATCH_SPORTS,
  type MatchRequest,
} from "../src/index.ts";

// A match indoors (TASK-552 part B6a, ADR-0436). The same fixtures are
// checked by the API's test_indoor_matches.py: the run indoors, then its
// match (fixtures/match.json) on it.

test("the example match indoors is a request of the contract, in the limits", () => {
  const request: IndoorMatchRequest = indoor as IndoorMatchRequest;
  assert.ok((INDOOR_MATCH_SPORTS as readonly string[]).includes(request.activity));
  const length_s =
    (Date.parse(request.ended_at) - Date.parse(request.started_at)) / 1000;
  assert.ok(length_s > 0 && length_s <= INDOOR_MATCH_MAX_S);
  const metres = request.distance_m ?? 0;
  assert.ok(metres >= 0 && metres <= INDOOR_MATCH_MAX_DISTANCE_M);
  // 5.4 km in 70 minutes: a player's pace, under the API's limit.
  assert.ok(metres < INDOOR_MATCH_MAX_SPEED_M_S * length_s);
  const { heart_avg_bpm: avg, heart_max_bpm: max } = request;
  assert.ok(avg !== undefined && max !== undefined);
  assert.ok(HEART_BPM_MIN <= avg && avg <= max && max <= HEART_BPM_MAX);
});

test("its match fits it: the halves end before the match does", () => {
  const request = indoor as IndoorMatchRequest;
  const saved: MatchRequest = match as MatchRequest;
  const length_s =
    (Date.parse(request.ended_at) - Date.parse(request.started_at)) / 1000;
  assert.ok((saved.halves ?? []).length === 2);
  assert.ok((saved.halves ?? []).every((half) => half.to_s <= length_s));
  // Indoors there is no map: the example match has no pitch.
  assert.equal(saved.pitch, undefined);
});

test("the sports indoors are the sports of a match", () => {
  assert.deepEqual([...INDOOR_MATCH_SPORTS], [...MATCH_SPORTS]);
});

test("an app reads a match indoors with `indoor`, after `pool`", () => {
  assert.ok(reads.kinds.includes(INDOOR_READ));
  assert.equal(reads.kinds.indexOf(INDOOR_READ), reads.kinds.indexOf("pool") + 1);
  // The app says it only once it shows one (part B6b).
  assert.ok(!reads.this_app.split(",").includes(INDOOR_READ));
});
