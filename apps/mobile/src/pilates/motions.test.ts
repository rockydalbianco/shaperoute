import { exercisesWith, PILATES_EXERCISES } from "./exercises";
import { MOTIONS } from "./motions";

// TASK-676 part C: each exercise and its moving figure.

test("every exercise but the reformer's has its figure, each its own", () => {
  for (const { key } of exercisesWith(["ring", "ball", "band"])) {
    expect(MOTIONS[key]).toBeDefined();
  }
  const ids = Object.values(MOTIONS).map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
});

test("a repetition is one cycle of the figure", () => {
  for (const [key, motion] of Object.entries(MOTIONS)) {
    const exercise = PILATES_EXERCISES.find((one) => one.key === key);
    expect([key, exercise?.repMs]).toEqual([key, motion.ms]);
  }
});
