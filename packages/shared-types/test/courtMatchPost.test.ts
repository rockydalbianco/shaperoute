import assert from "node:assert/strict";
import { test } from "node:test";

import post from "../fixtures/court-match-post.json" with { type: "json" };
import tennis from "../fixtures/court-match-request-tennis.json" with { type: "json" };
import {
  COURT_GAMES_MAX,
  COURT_RULES,
  COURT_SCORE_MAX,
  COURT_SPORTS,
  type CourtMatchPost,
} from "../src/index.ts";

// The match of a post of basketball, tennis or padel (TASK-552 part L,
// ADR-0436). The same fixture is checked by the API's
// test_court_match_posts.py.

test("the example match of a post is of the contract", () => {
  const match: CourtMatchPost = post as CourtMatchPost;
  assert.ok((COURT_SPORTS as readonly string[]).includes(match.activity));
  assert.equal(match.indoor, false);
  assert.ok(match.score_us <= COURT_SCORE_MAX && match.score_them <= COURT_SCORE_MAX);
  // Tennis: the sets won and lost are the score, as the request's.
  assert.deepEqual(match.sets, tennis.sets);
  assert.ok((match.sets ?? []).length <= COURT_RULES.tennis.maxSets);
  for (const set of match.sets ?? []) {
    assert.ok(set.us <= COURT_GAMES_MAX && set.them <= COURT_GAMES_MAX);
  }
  assert.equal(match.points, null);
});

test("it shows nothing the post does not", () => {
  for (const hidden of ["position", "events", "periods", "id", "updated_at", "taps"]) {
    assert.ok(!(hidden in post), hidden);
  }
});
