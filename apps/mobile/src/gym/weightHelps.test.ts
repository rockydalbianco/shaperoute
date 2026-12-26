import type { GymSet } from "@shaperoute/shared-types";

import { liftedKg } from "./GymEndSummary";
import { bestSetIndex, liftedOf } from "./GymFeedSummary";
import { weightHelps } from "./weightHelps";

// TASK-721: on the machines whose weight helps, more of it is easier.

function set(exercise: string, load_kg: number, reps = 10): GymSet {
  return { exercise, kind: "load", load_kg, reps, at_s: 0, live: true };
}

test("the help is not lifted, at the end of a workout and in its post", () => {
  const sets = [set("bench_press", 60), set("assisted_dip", 40)];
  expect(liftedKg(sets)).toBe(600);
  expect(liftedOf(sets)).toBe(600);
});

test("the best set there is the one with the least help", () => {
  const helped = [40, 35, 45].map((kg) => set("assisted_pull_up", kg));
  expect(bestSetIndex(helped)).toBe(1);
  expect(bestSetIndex([set("assisted_dip", 35, 8), set("assisted_dip", 35, 9)])).toBe(
    1,
  );
  // Any other exercise as ever.
  expect(bestSetIndex([40, 35, 45].map((kg) => set("bench_press", kg)))).toBe(2);
});

test("an exercise of one's own never helps", () => {
  expect(weightHelps(undefined)).toBe(false);
  expect(weightHelps("bench_press")).toBe(false);
});
