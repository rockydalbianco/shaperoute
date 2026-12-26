import type { StretchDone } from "../stretch/StretchScreen";
import { doneOf } from "./postOutbox";
import { routineOf } from "./routines";
import { ZONE_EXERCISES } from "./zones";

// TASK-634 part D: what the post of a session says, and when there is none.

const ALL = routineOf("shoulder").length;

function session(more: Partial<StretchDone> = {}): StretchDone {
  return {
    routine: "prevention:shoulder",
    minutes: 6,
    startedAt: 0,
    endedAt: 6 * 60_000,
    pauses: [],
    exercises: ALL,
    ...more,
  };
}

test("a routine done whole: its zone, its minutes and its exercises in order", () => {
  expect(doneOf("shoulder", session())).toEqual({
    zone: "shoulder",
    minutes: 6,
    exercises: [...ZONE_EXERCISES.shoulder],
  });
});

test("one exercise skipped: no post, it would name what was not done", () => {
  expect(doneOf("shoulder", session({ exercises: ALL - 1 }))).toBeNull();
  expect(doneOf("shoulder", session({ exercises: 0 }))).toBeNull();
});

test("the minutes are the time on the exercises: pauses out, 1 to 60", () => {
  expect(
    doneOf("knee", session({ pauses: [{ from_s: 60, to_s: 180 }] }))?.minutes,
  ).toBe(4);
  expect(doneOf("knee", session({ endedAt: 10_000 }))?.minutes).toBe(1);
  expect(doneOf("knee", session({ endedAt: 3 * 3_600_000 }))?.minutes).toBe(60);
});
