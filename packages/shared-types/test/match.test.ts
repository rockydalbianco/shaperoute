import assert from "node:assert/strict";
import { test } from "node:test";

import match from "../fixtures/match.json" with { type: "json" };
import {
  MATCH_CARDS_MAX,
  MATCH_EVENT_KINDS,
  MATCH_FORMATS,
  MATCH_HALF_MAX_S,
  MATCH_NAME_MAX,
  MATCH_POSITIONS,
  MATCH_SCORE_MAX,
  MATCH_SPORTS,
  type MatchRequest,
} from "../src/index.ts";

// A football or five-a-side match (TASK-552 part B2, ADR-0436). The same
// fixture is checked by the API's test_matches.py.

const request = match as MatchRequest;

test("a match is of the two footballs", () => {
  // Both recorded without a shape (sports/football.ts and futsal.ts, part
  // B1); their positions are each its own.
  assert.deepEqual([...MATCH_SPORTS], ["football", "futsal"]);
  assert.deepEqual(Object.keys(MATCH_POSITIONS), [...MATCH_SPORTS]);
});

test("the positions are those of part 0, choice 6", () => {
  assert.deepEqual(
    [...MATCH_POSITIONS.football],
    ["goalkeeper", "defender", "midfielder", "forward"],
  );
  assert.deepEqual(
    [...MATCH_POSITIONS.futsal],
    ["goalkeeper", "winger", "pivot", "universal"],
  );
});

test("the example match is a request of the contract, of football", () => {
  assert.ok(request.format && MATCH_FORMATS.includes(request.format));
  for (const name of [request.team, request.opponent]) {
    assert.ok(name && name.trim() === name && name.length <= MATCH_NAME_MAX);
  }
  assert.ok(
    (MATCH_POSITIONS.football as readonly string[]).includes(request.position ?? ""),
  );
  assert.ok(
    request.score_us <= MATCH_SCORE_MAX && request.score_them <= MATCH_SCORE_MAX,
  );
});

test("its halves follow one another, each within an hour", () => {
  const halves = request.halves ?? [];
  assert.equal(halves.length, 2);
  let reached = 0;
  for (const half of halves) {
    assert.ok(half.from_s >= reached);
    assert.ok(half.to_s - half.from_s > 0);
    assert.ok(half.to_s - half.from_s <= MATCH_HALF_MAX_S);
    reached = half.to_s;
  }
});

test("its events are inside their half, within what the score allows", () => {
  const halves = request.halves ?? [];
  const events = request.events ?? [];
  const count = (kind: string) => events.filter((event) => event.kind === kind).length;
  for (const event of events) {
    assert.ok(MATCH_EVENT_KINDS.includes(event.kind));
    assert.equal(event.half === null, event.second === null);
    if (event.half !== null && event.second !== null) {
      const half = halves[event.half - 1];
      assert.ok(half && event.second <= half.to_s - half.from_s);
    }
  }
  // One added at the end, on the summary, has no time.
  assert.ok(events.some((event) => event.half === null));
  assert.ok(count("goal") + count("assist") <= request.score_us);
  assert.ok(count("yellow") <= MATCH_CARDS_MAX.yellow);
  assert.ok(count("red") <= MATCH_CARDS_MAX.red);
});
