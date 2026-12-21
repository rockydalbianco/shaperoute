import assert from "node:assert/strict";
import { test } from "node:test";

import heat from "../fixtures/match-heat.json" with { type: "json" };
import post from "../fixtures/match-post.json" with { type: "json" };
import {
  MATCH_HEAT_COLUMNS,
  MATCH_HEAT_ROWS,
  MATCH_SCORE_MAX,
  MATCH_SPORTS,
  type MatchPost,
} from "../src/index.ts";

// The match of a post (TASK-552 part G1, ADR-0436). The same fixture is
// checked by the API's test_match_posts.py.

test("the example match of a post is of the contract", () => {
  const match: MatchPost = post as MatchPost;
  assert.ok((MATCH_SPORTS as readonly string[]).includes(match.activity));
  assert.equal(match.indoor, false);
  assert.ok(match.score_us <= MATCH_SCORE_MAX && match.score_them <= MATCH_SCORE_MAX);
  // Each goal its minute, or null for one added at the end; never more
  // than the team scored.
  assert.ok(match.goals.length <= match.score_us);
  for (const minute of match.goals) {
    assert.ok(minute === null || (Number.isInteger(minute) && minute >= 1));
  }
  assert.deepEqual(match.pitch, heat.pitch);
  assert.equal(match.heat?.length, MATCH_HEAT_COLUMNS * MATCH_HEAT_ROWS);
});

test("it shows nothing the post does not", () => {
  for (const hidden of ["position", "events", "halves", "id", "updated_at"]) {
    assert.ok(!(hidden in post), hidden);
  }
});
