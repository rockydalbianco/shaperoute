import assert from "node:assert/strict";
import { test } from "node:test";

import session from "../fixtures/gym-session.json" with { type: "json" };
import warmedUp from "../fixtures/gym-session-warmup.json" with { type: "json" };
import type { GymSessionRequest, GymSet, GymSetKind } from "../src/index.ts";

// The warm-up sets (TASK-623 part B1, ADR-0484); the same fixture is checked
// by the API's test_gym_warmup.py.

test("the example with warm-up sets is a request of the contract", () => {
  const request: GymSessionRequest = {
    ...warmedUp,
    sets: warmedUp.sets.map((item) => {
      const { warmup, ...rest } = item as typeof item & { warmup?: boolean };
      return {
        ...rest,
        kind: rest.kind as GymSetKind,
        ...(warmup ? { warmup: true as const } : {}),
      };
    }),
  };
  const marked = (request.sets ?? []).filter((item: GymSet) => item.warmup);
  assert.deepEqual(
    marked.map((item) => [item.kind, item.reps, item.load_kg]),
    [
      ["load", 8, 30],
      ["load", 5, 42.5],
      ["load", 2, 50],
    ],
  );
});

test("without its warm-up sets it is the example of before", () => {
  const plain = warmedUp.sets.filter((item) => !("warmup" in item));
  assert.deepEqual({ ...warmedUp, sets: plain }, session);
  assert.ok(session.sets.every((item) => !("warmup" in item)));
});
