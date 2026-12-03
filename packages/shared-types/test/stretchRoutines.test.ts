import assert from "node:assert/strict";
import { test } from "node:test";

import drawingDetails from "../fixtures/drawing-details.json" with { type: "json" };
import drawings from "../fixtures/drawings-details.json" with { type: "json" };
import feed from "../fixtures/feed.json" with { type: "json" };
import mine from "../fixtures/my-routine-post.json" with { type: "json" };
import reads from "../fixtures/reads.json" with { type: "json" };
import request from "../fixtures/routine-post-request.json" with { type: "json" };
import routines from "../fixtures/stretch-routines.json" with { type: "json" };
import {
  type DrawingSource,
  type FeedPost,
  type MyRoutinePost,
  ROUTINE_POST_VISIBILITIES,
  ROUTINE_SOURCE,
  ROUTINES_READ,
  type RoutinePostRequest,
  type RoutinePostVisibility,
  STRETCH_ROUTINE_EXERCISE_PATTERN,
  STRETCH_ROUTINE_ITEMS_MAX,
  STRETCH_ROUTINE_NAME_MAX,
  STRETCH_ROUTINE_SECONDS,
  type StretchRoutine,
  type StretchRoutineRequest,
  type StretchRoutines,
  type StretchRoutineSeconds,
} from "../src/index.ts";

// The same JSON is validated by the API's test_stretch_routines.py and
// test_routine_posts.py (TASK-466 part EA, ADR-0378).
const seconds = (value: number): StretchRoutineSeconds => {
  assert.ok((STRETCH_ROUTINE_SECONDS as readonly number[]).includes(value));
  return value as StretchRoutineSeconds;
};
const visibility = (value: string): RoutinePostVisibility => {
  assert.ok((ROUTINE_POST_VISIBILITIES as readonly string[]).includes(value));
  return value as RoutinePostVisibility;
};
const kept = routines as StretchRoutines;
const sent = {
  ...request,
  visibility: visibility(request.visibility),
} as RoutinePostRequest;
const posted = { ...mine, visibility: visibility(mine.visibility) } as MyRoutinePost;

test("a routine is a name and its exercises, each with its seconds", () => {
  for (const routine of kept.routines) {
    assert.ok(routine.name.length >= 1);
    assert.ok(routine.name.length <= STRETCH_ROUTINE_NAME_MAX);
    assert.ok(routine.items.length >= 1);
    assert.ok(routine.items.length <= STRETCH_ROUTINE_ITEMS_MAX);
    for (const item of routine.items) {
      assert.match(item.exercise, STRETCH_ROUTINE_EXERCISE_PATTERN);
      seconds(item.seconds);
    }
    assert.ok(!Number.isNaN(Date.parse(routine.updated_at)));
  }
  assert.deepEqual([...STRETCH_ROUTINE_SECONDS], [20, 30, 45, 60]);
});

test("a routine sent is the routine kept without its key", () => {
  const first = kept.routines[0];
  assert.ok(first !== undefined);
  const { key, ...rest } = first;
  const asked: StretchRoutineRequest = rest;
  assert.match(key, /^[a-z0-9]{8,40}$/);
  assert.deepEqual(Object.keys(asked).sort(), [
    "items",
    "name",
    "position",
    "updated_at",
  ]);
});

test("a routine posted is the routine, a line and who sees it, never «Only me»", () => {
  assert.deepEqual(Object.keys(sent).sort(), ["description", "routine", "visibility"]);
  assert.deepEqual([...ROUTINE_POST_VISIBILITIES], ["everyone", "followers"]);
  // Only its name and exercises: never a key, a place or a time.
  assert.deepEqual(Object.keys(sent.routine).sort(), ["items", "name"]);
});

test("its owner reads the routine as it was posted, its id and when", () => {
  assert.deepEqual(posted.routine, sent.routine);
  assert.equal(posted.description, sent.description);
  assert.match(posted.id, /^[0-9a-f-]{36}$/);
  assert.ok(!Number.isNaN(Date.parse(posted.published_at)));
});

test("«Save to my routines» is a routine of one's own with a new key", () => {
  // As the phone does it: the routine posted, a key, a place and a time.
  const copy: StretchRoutine = {
    ...posted.routine,
    key: "srbobcopy001",
    position: 2,
    updated_at: "2026-12-04T10:00:00Z",
  };
  const theirs = kept.routines.find((one) => one.name === posted.routine.name);
  assert.ok(theirs !== undefined);
  assert.deepEqual(copy.items, theirs.items);
});

test("`routines` is a kind an app may read, and `routine` a source of a drawing", () => {
  const source: DrawingSource = ROUTINE_SOURCE;
  assert.equal(source, "routine");
  assert.ok(reads.kinds.includes(ROUTINES_READ));
  assert.equal(reads.kinds.indexOf(ROUTINES_READ), reads.kinds.indexOf("plans") + 1);
  // The app says it from TASK-466 part EB on: the server goes out first.
  assert.ok(!reads.this_app.split(",").includes(ROUTINES_READ));
});

test("a post written before the routines is still read, without `routine`", () => {
  // The fixtures of before have no `routine`: an app of before reads them
  // as they are, and one of today reads them as no routine.
  const before: ReadonlyArray<{
    id: string;
    source?: string;
    routine?: FeedPost["routine"];
  }> = [...feed.posts, ...drawings.drawings, drawingDetails];
  assert.ok(before.length > 0);
  for (const post of before) {
    assert.ok(!("routine" in post));
    assert.equal(post.routine ?? null, null);
    assert.notEqual(post.source, ROUTINE_SOURCE);
  }
});
