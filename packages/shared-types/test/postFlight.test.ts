import assert from "node:assert/strict";
import { test } from "node:test";

import drawing from "../fixtures/drawing-flight.json" with { type: "json" };
import kept from "../fixtures/run-post-flight.json" with { type: "json" };
import request from "../fixtures/run-post-request-flight.json" with { type: "json" };
import plain from "../fixtures/run-post-request.json" with { type: "json" };
import {
  type Drawing,
  isPostFlightNumbers,
  POST_VARIO_MAX,
  POST_VARIO_MAX_MPS,
  type PostFlightNumbers,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_run_posts.py (TASK-479
// part F4a, ADR-0388 addition F).

const numbers = request.flight_numbers as PostFlightNumbers;

test("the example numbers are a flight's, within their limits", () => {
  assert.ok(isPostFlightNumbers(numbers));
  assert.ok(numbers.vario !== null && numbers.vario.length <= POST_VARIO_MAX);
  assert.ok(numbers.vario.every((v) => Math.abs(v) <= POST_VARIO_MAX_MPS));
  assert.equal(numbers.xc?.kind, "fai");
});

test("the post kept is the request with when it was shared", () => {
  const { shared_at, ...rest } = kept;
  assert.equal(typeof shared_at, "string");
  assert.deepEqual(rest, request);
});

test("a post without numbers is the one before: no key", () => {
  assert.ok(!("flight_numbers" in plain));
});

test("a listed flight carries the numbers of its post", () => {
  const body = drawing as unknown as Drawing;
  assert.equal(body.activity, "paragliding");
  assert.deepEqual(body.flight_numbers, numbers);
});

test("what is not a flight's numbers is refused", () => {
  const bad: unknown[] = [
    null,
    {},
    { ...numbers, xc: { points: 10, kind: "free", closed: true } },
    { ...numbers, xc: { points: -1, kind: "fai", closed: false } },
    { ...numbers, xc: { points: 10, kind: "square", closed: false } },
    { ...numbers, vario: new Array(POST_VARIO_MAX + 1).fill(0) },
    { ...numbers, vario: [POST_VARIO_MAX_MPS + 1] },
    { ...numbers, max_alt_m: "2741" },
  ];
  for (const value of bad) {
    assert.equal(isPostFlightNumbers(value), false, JSON.stringify(value));
  }
  assert.ok(
    isPostFlightNumbers({
      xc: null,
      max_alt_m: null,
      best_climb_mps: null,
      vario: null,
    }),
  );
});
