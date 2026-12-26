import assert from "node:assert/strict";
import { test } from "node:test";

import drawingDetails from "../fixtures/drawing-details.json" with { type: "json" };
import drawings from "../fixtures/drawings-details.json" with { type: "json" };
import feed from "../fixtures/feed.json" with { type: "json" };
import mine from "../fixtures/my-prevention-post.json" with { type: "json" };
import request from "../fixtures/prevention-post-request.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import {
  type DrawingSource,
  type FeedPost,
  type MyPreventionPost,
  PREVENTION_EXERCISE_PATTERN,
  PREVENTION_EXERCISES_MAX,
  PREVENTION_MINUTES_MAX,
  PREVENTION_POST_VISIBILITIES,
  PREVENTION_READ,
  PREVENTION_SOURCE,
  PREVENTION_ZONES,
  type PreventionDone,
  type PreventionPostRequest,
} from "../src/index.ts";

// The same JSON is validated by the API's test_prevention_posts.py: the two
// sides of the contract read one example (TASK-634 part C, ADR-0481).

function checked(done: PreventionDone): void {
  assert.ok(PREVENTION_ZONES.includes(done.zone));
  assert.ok(Number.isInteger(done.minutes));
  assert.ok(done.minutes >= 1 && done.minutes <= PREVENTION_MINUTES_MAX);
  assert.ok(done.exercises.length >= 1);
  assert.ok(done.exercises.length <= PREVENTION_EXERCISES_MAX);
  for (const key of done.exercises) {
    assert.match(key, PREVENTION_EXERCISE_PATTERN);
  }
}

test("the request says what was done, a line and who sees it", () => {
  const body = request as PreventionPostRequest;
  checked(body.prevention);
  assert.ok(PREVENTION_POST_VISIBILITIES.includes(body.visibility));
  assert.deepEqual(Object.keys(body).sort(), [
    "description",
    "prevention",
    "visibility",
  ]);
  // Nothing about pain or health travels: three fields, no more.
  assert.deepEqual(Object.keys(body.prevention).sort(), [
    "exercises",
    "minutes",
    "zone",
  ]);
});

test("the post of its owner carries what was posted", () => {
  const post = mine as MyPreventionPost;
  checked(post.prevention);
  assert.deepEqual(post.prevention, (request as PreventionPostRequest).prevention);
  assert.ok(!Number.isNaN(Date.parse(post.published_at)));
  assert.ok(PREVENTION_POST_VISIBILITIES.includes(post.visibility));
});

test("never «Only me»: with the switch off nothing is sent", () => {
  assert.deepEqual([...PREVENTION_POST_VISIBILITIES], ["everyone", "followers"]);
});

test("`prevention` is a kind an app may read, and a source of a drawing", () => {
  const source: DrawingSource = PREVENTION_SOURCE;
  assert.equal(source, "prevention");
  assert.ok(reads.kinds.includes(PREVENTION_READ));
  assert.equal(
    reads.kinds.indexOf(PREVENTION_READ),
    reads.kinds.indexOf("recipes") + 1,
  );
  // The app says it since part D, whether the section is on or not: it
  // draws the posts of others.
  assert.ok(reads.this_app.split(",").includes(PREVENTION_READ));
});

test("a post written before is still read, without `prevention`", () => {
  const before: ReadonlyArray<{
    id: string;
    source?: string;
    prevention?: FeedPost["prevention"];
  }> = [...feed.posts, ...drawings.drawings, drawingDetails];
  assert.ok(before.length > 0);
  for (const post of before) {
    assert.ok(!("prevention" in post));
    assert.equal(post.prevention ?? null, null);
    assert.notEqual(post.source, PREVENTION_SOURCE);
  }
});
