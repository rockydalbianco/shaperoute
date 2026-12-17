import assert from "node:assert/strict";
import { test } from "node:test";

import courtMatch from "../fixtures/court-match-request-basketball.json" with { type: "json" };
import request from "../fixtures/indoor-court-match-request.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import {
  COURT_SPORTS,
  type CourtMatchRequest,
  INDOOR_COURT_MATCH_SPORTS,
  INDOOR_COURT_READ,
  INDOOR_MATCH_MAX_DISTANCE_M,
  INDOOR_MATCH_MAX_S,
  INDOOR_MATCH_MAX_SPEED_M_S,
  INDOOR_MATCH_SPORTS,
  INDOOR_READ,
  type IndoorCourtMatchRequest,
} from "../src/index.ts";

// A match indoors of basketball, tennis or padel (TASK-552 part D1b). The
// same fixtures are checked by the API's test_indoor_court_matches.py: the
// run indoors, then its match (court-match-request-basketball.json) on it.

test("the example is a request of the contract, in the limits", () => {
  const body: IndoorCourtMatchRequest = request as IndoorCourtMatchRequest;
  assert.ok((INDOOR_COURT_MATCH_SPORTS as readonly string[]).includes(body.activity));
  const length_s = (Date.parse(body.ended_at) - Date.parse(body.started_at)) / 1000;
  assert.ok(length_s > 0 && length_s <= INDOOR_MATCH_MAX_S);
  const metres = body.distance_m ?? 0;
  assert.ok(metres <= INDOOR_MATCH_MAX_DISTANCE_M);
  assert.ok(metres <= INDOOR_MATCH_MAX_SPEED_M_S * length_s);
  // Its match fits in its seconds.
  const match = courtMatch as CourtMatchRequest;
  assert.ok((match.periods ?? []).every((period) => period.to_s <= length_s));
});

test("the sports are the court sports, apart from those of football", () => {
  assert.deepEqual([...INDOOR_COURT_MATCH_SPORTS], [...COURT_SPORTS]);
  for (const sport of INDOOR_COURT_MATCH_SPORTS) {
    assert.ok(!(INDOOR_MATCH_SPORTS as readonly string[]).includes(sport));
  }
});

test("an app reads one with `indoor_court`, right after `indoor`", () => {
  assert.equal(
    reads.kinds.indexOf(INDOOR_COURT_READ),
    reads.kinds.indexOf(INDOOR_READ) + 1,
  );
  // This app does not say it yet: it shows none (part D1b-A).
  assert.ok(!reads.this_app.split(",").includes(INDOOR_COURT_READ));
});
