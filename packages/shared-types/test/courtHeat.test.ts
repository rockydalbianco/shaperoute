import assert from "node:assert/strict";
import { test } from "node:test";

import heat from "../fixtures/court-match-request-heat.json" with { type: "json" };
import courts from "../fixtures/courts.json" with { type: "json" };
import {
  COURT_HEAT_ZONE_MAX_S,
  COURT_HEAT_ZONES,
  COURT_NEAR_M,
  COURT_RULES,
  COURT_SIDE_MAX_M,
  COURT_SIDE_MIN_M,
  COURT_SPORTS,
  COURTS_MAX,
  type CourtMatchRequest,
  type Courts,
  PITCH_SOURCES,
  READS_COURT_HEAT,
} from "../src/index.ts";

// The court of a match of basketball or tennis and its heat map on half
// the court (TASK-552 part J1, ADR-0436). The same fixtures are checked by
// the API's test_courts.py and test_court_match_heat.py.

test("only basketball and tennis have a heat map, padel none", () => {
  assert.deepEqual(Object.keys(COURT_HEAT_ZONES), ["basketball", "tennis"]);
  assert.equal(COURT_HEAT_ZONES.basketball, 3);
  assert.equal(COURT_HEAT_ZONES.tennis, 6);
  assert.ok(!("padel" in COURT_HEAT_ZONES));
  for (const sport of Object.keys(COURT_HEAT_ZONES)) {
    assert.ok((COURT_SPORTS as readonly string[]).includes(sport));
  }
  assert.equal(READS_COURT_HEAT, "court_heat");
});

test("the courts of the example are of one sport, near and the nearest first", () => {
  const answer = courts as Courts;
  assert.ok(answer.courts.length >= 1 && answer.courts.length <= COURTS_MAX);
  const distances = answer.courts.map((court) => court.distance_m);
  assert.deepEqual(
    distances,
    [...distances].sort((a, b) => a - b),
  );
  for (const court of answer.courts) {
    assert.ok((COURT_SPORTS as readonly string[]).includes(court.sport));
    assert.match(court.id, /^(way|relation)\/\d+$/);
    assert.equal(court.corners.length, 4);
    assert.ok(court.length_m >= court.width_m);
    assert.ok(court.width_m >= COURT_SIDE_MIN_M && court.length_m <= COURT_SIDE_MAX_M);
    assert.ok(court.distance_m >= 0 && court.distance_m <= COURT_NEAR_M);
  }
});

test("the example match of tennis keeps its court and six zones", () => {
  const request = heat as CourtMatchRequest;
  assert.ok(request.court != null && request.heat != null);
  assert.ok((PITCH_SOURCES as readonly string[]).includes(request.court.source));
  assert.equal(request.court.corners.length, 4);
  assert.equal(request.heat.length, COURT_HEAT_ZONES.tennis);
  const played = (request.periods ?? []).reduce(
    (sum, period) => sum + period.to_s - period.from_s,
    0,
  );
  const inZones = request.heat.reduce((sum, seconds) => sum + seconds, 0);
  assert.ok(inZones <= played);
  for (const seconds of request.heat) {
    assert.ok(Number.isInteger(seconds) && seconds >= 0);
    assert.ok(seconds <= COURT_HEAT_ZONE_MAX_S);
  }
  // Five sets of three hours: no zone holds more.
  assert.equal(
    COURT_HEAT_ZONE_MAX_S,
    COURT_RULES.tennis.maxSets * COURT_RULES.tennis.maxPeriodS,
  );
});
