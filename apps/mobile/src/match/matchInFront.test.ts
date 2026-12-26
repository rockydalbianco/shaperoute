import { setCurrentOwner } from "../account/currentOwner";
import { matchInFront } from "./matchInFront";

// The match of a workout of the watch, in front of the one the phone keeps
// (TASK-552 part F6).

type Match = { startedMs: number; goals: number };

beforeEach(() => {
  setCurrentOwner(7);
});

test("takes nothing while there is none in front", () => {
  const front = matchInFront<Match>();
  expect(front.load()).toBeNull();
  expect(front.takes({ startedMs: 1, goals: 0 })).toBe(false);
  expect(front.takes(null)).toBe(false);
});

test("takes the changes of the one in front, until it is done with", () => {
  const front = matchInFront<Match>();
  front.put({ startedMs: 1, goals: 0 });
  expect(front.takes({ startedMs: 1, goals: 2 })).toBe(true);
  expect(front.load()).toEqual({ startedMs: 1, goals: 2 });
  expect(front.takes(null)).toBe(true);
  expect(front.load()).toBeNull();
  expect(front.takes(null)).toBe(false);
});

test("a match with another start goes to the file, and leaves none in front", () => {
  const front = matchInFront<Match>();
  front.put({ startedMs: 1, goals: 1 });
  expect(front.takes({ startedMs: 2, goals: 0 })).toBe(false);
  expect(front.load()).toBeNull();
});

test("another account does not see it, and takes nothing from it", () => {
  const front = matchInFront<Match>();
  front.put({ startedMs: 1, goals: 1 });
  setCurrentOwner(8);
  expect(front.load()).toBeNull();
  expect(front.takes(null)).toBe(false);
  front.forgetOf(8);
  setCurrentOwner(7);
  expect(front.load()).toEqual({ startedMs: 1, goals: 1 });
  front.forgetOf(7);
  expect(front.load()).toBeNull();
});
