import type { GymPlanSession } from "@shaperoute/shared-types";

import { mended, withEdits } from "./planWizardDays";
import { placedOn } from "./proposal";

// TASK-704, the review of the first version: by their order the workouts
// changed places, and the one that leads to the race could go.

const ride = (day: number, kind: "easy" | "long", km: number): GymPlanSession => ({
  day,
  name: kind,
  items: [],
  outing: { sport: "bike", kind, distance_m: km * 1000 },
});

test.each([
  // days now, where the easy one of Wednesday and the long one of Sunday go
  [[3, 7], { 3: 3, 7: 7 }],
  [[7], { 7: 7 }],
  [[3], { 7: 3 }],
  [[3, 5, 7], { 3: 3, 7: 7 }],
  [[2, 3, 7], { 3: 3, 7: 7 }],
  [[4, 7], { 3: 4, 7: 7 }],
  [[3, 6], { 3: 3, 7: 6 }],
  [[2, 6], { 3: 2, 7: 6 }],
  [[], {}],
] as const)("an easy and a long ride toward a race on the days %j", (days, where) => {
  const own = [ride(3, "easy", 15), ride(7, "long", 30)];
  expect(Object.fromEntries(placedOn(own, days, true))).toEqual(where);
});

test("of two long rides the one that leads to the race stays the last", () => {
  const own = [ride(1, "long", 20), ride(5, "long", 30)];
  expect([...placedOn(own, [5, 7], true)].sort()).toEqual([
    [1, 5],
    [5, 7],
  ]);
});

test("without a race the easy ride keeps its day too", () => {
  const own = [ride(3, "easy", 15), ride(7, "long", 30)];
  expect([...placedOn(own, [3], false)]).toEqual([[3, 3]]);
  // On a day of neither, the long one.
  expect([...placedOn(own, [5], false)]).toEqual([[7, 5]]);
});

test("a change by hand stays with its own ride, not with its twin", () => {
  const made = [ride(3, "easy", 15), ride(5, "easy", 15), ride(7, "long", 30)];
  const current = [ride(3, "easy", 16), made[1], made[2]];
  expect(withEdits([made[1], made[2]], made, current)).toEqual([made[1], made[2]]);
  expect(withEdits(made, made, current)).toEqual(current);
});

test("the long ride changed by hand stays so with a day more or less", () => {
  const made = [ride(2, "easy", 15), ride(6, "long", 30)];
  const current = [made[0], ride(6, "long", 35)];
  const more = [ride(2, "easy", 15), ride(4, "easy", 15), ride(6, "long", 30)];
  expect(withEdits(more, made, current)).toEqual([more[0], more[1], current[1]]);
  expect(withEdits([ride(6, "long", 30)], made, current)).toEqual([current[1]]);
});

test("a sound plan is opened as it is", () => {
  const program = {
    starts_on: "2026-12-28",
    weeks: 14,
    mode: "load" as const,
    step_kg: 2.5,
    sessions: [ride(7, "long", 30)],
    custom: [{ week: 2, sessions: [ride(7, "long", 31)] }],
    target: { sport: "bike" as const, distance_m: 60_000 },
  };
  expect(mended(program)).toBe(program);
});
