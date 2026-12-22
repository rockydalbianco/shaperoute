import warmedUp from "@shaperoute/shared-types/fixtures/gym-session-warmup.json";

import { isGymExercises, isGymSession, isGymSet } from "./gym";

// TASK-623 part B1 (ADR-0484): the API answers `warmup: true` on a warm-up
// set. The app of today does not know the mark: it must still read the
// workout and the post's exercises, never «bad answer».

const WARM = warmedUp.sets.filter((item) => "warmup" in item);

test("the example has its warm-up sets, marked", () => {
  expect(WARM).toHaveLength(3);
  expect(WARM.every((item) => item.kind === "load")).toBe(true);
});

test("an app of today reads a warm-up set as a set", () => {
  for (const item of WARM) {
    expect(isGymSet(item)).toBe(true);
  }
});

test("an app of today reads a workout and a post with warm-up sets", () => {
  expect(
    isGymExercises({
      rests: warmedUp.rests,
      rest_s: warmedUp.rest_s,
      sets: warmedUp.sets,
    }),
  ).toBe(true);
  expect(
    isGymSession({
      id: "key12345",
      started_at: warmedUp.started_at,
      duration_s: 3600,
      rests: warmedUp.rests,
      rest_s: warmedUp.rest_s,
      show_exercises: true,
      sets: warmedUp.sets,
    }),
  ).toBe(true);
});
