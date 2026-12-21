import assert from "node:assert/strict";
import { test } from "node:test";

import {
  GOLF_BADGES,
  MATCH_SPORT_NAMES,
  PLAYED_SPORT_NAMES,
  PROFILE_BADGES,
  READS_GOLF_BADGES,
  ROUND_HOLES,
  UNDER_100,
  UNDER_90,
} from "../src/index.ts";

// The badges of golf (TASK-552 part G5, ADR-0436). The API's
// test_match_badges.py checks PROFILE_BADGES against badges.py,
// test_golf_badges.py the sport, the numbers and the read.

test("the badges of golf come last, in their order", () => {
  assert.deepEqual(PROFILE_BADGES.slice(-GOLF_BADGES.length), [...GOLF_BADGES]);
  assert.deepEqual(GOLF_BADGES, [
    "first_par",
    "first_birdie",
    "under_hundred",
    "under_ninety",
  ]);
});

test("golf after the sports of a match, the numbers and the read", () => {
  assert.deepEqual(PLAYED_SPORT_NAMES, [...MATCH_SPORT_NAMES, "golf"]);
  assert.equal(READS_GOLF_BADGES, "golf_badges");
  assert.equal(ROUND_HOLES, 18);
  assert.equal(UNDER_100, 100);
  assert.equal(UNDER_90, 90);
});
