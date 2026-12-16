import assert from "node:assert/strict";
import { test } from "node:test";

import { LONG_MATCH_M, MATCH_BADGES, PROFILE_BADGES } from "../src/index.ts";

// The badges of a match (TASK-552 part G3, ADR-0436). The API's
// test_match_badges.py checks PROFILE_BADGES against badges.py.

test("the badges of a match are badges of a profile, after those of the drawings", () => {
  assert.deepEqual(PROFILE_BADGES.slice(0, 3), [
    "first_drawing",
    "ten_drawings",
    "long_drawing",
  ]);
  assert.deepEqual(PROFILE_BADGES.slice(3, 9), [...MATCH_BADGES]);
  assert.equal(new Set(PROFILE_BADGES).size, PROFILE_BADGES.length);
});

test("10 km in a match", () => {
  assert.equal(LONG_MATCH_M, 10_000);
});
