import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ANY_MATCH_BADGES,
  BASKETBALL_BADGES,
  FOOTBALL_BADGES,
  MATCH_BADGES,
  MATCH_SPORT_NAMES,
  PROFILE_BADGES,
  RACKET_BADGES,
  READS_COURT_BADGES,
  TEN_ACES,
  TWENTY_POINTS,
} from "../src/index.ts";

// The badges of basketball, tennis and padel (TASK-552 part G4, ADR-0436).
// The API's test_match_badges.py checks PROFILE_BADGES against badges.py,
// test_court_badges.py the sports and the read.

test("the badges of a court come after those of football, in their groups", () => {
  assert.deepEqual(PROFILE_BADGES.slice(9, 13), [
    ...BASKETBALL_BADGES,
    ...RACKET_BADGES,
  ]);
  assert.deepEqual(
    [...ANY_MATCH_BADGES, ...FOOTBALL_BADGES].sort(),
    [...MATCH_BADGES].sort(),
  );
});

test("the sports of a match and the read", () => {
  assert.deepEqual(MATCH_SPORT_NAMES, [
    "football",
    "futsal",
    "basketball",
    "tennis",
    "padel",
  ]);
  assert.equal(READS_COURT_BADGES, "court_badges");
  assert.equal(TWENTY_POINTS, 20);
  assert.equal(TEN_ACES, 10);
});
