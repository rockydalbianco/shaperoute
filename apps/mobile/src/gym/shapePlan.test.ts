import type { GymPlanRun, GymProgram } from "@shaperoute/shared-types";

import { dayShapeText, leadsToShapedRun, RACE_SHAPE, shapeOfRun } from "./shapePlan";

// TASK-600 (ADR-0466): the table «v1» the user approved on 2026-12-08
// («Sì, questa»): blocks of 4 weeks, the easy runs the week's shape, the
// long run the block's hardest, the lighter week its own, the race day the
// trophy, intervals nothing, a word only with room for its letters.

type Plan = Pick<GymProgram, "shapes" | "target" | "weeks">;

const TEN: Plan = {
  shapes: "v1",
  target: { sport: "run", distance_m: 10_000 },
  weeks: 20,
};

const easy = (distance_m: number): GymPlanRun => ({ kind: "easy", distance_m });
const long = (distance_m: number): GymPlanRun => ({ kind: "long", distance_m });

test("the first block: circle, heart, star, the long run the star, the moon in the 4th", () => {
  expect(shapeOfRun(TEN, 1, easy(3000))).toEqual({ kind: "shape", shape: "circle" });
  expect(shapeOfRun(TEN, 2, easy(3000))).toEqual({ kind: "shape", shape: "heart" });
  expect(shapeOfRun(TEN, 3, easy(3000))).toEqual({ kind: "shape", shape: "star" });
  expect(shapeOfRun(TEN, 1, long(6000))).toEqual({ kind: "shape", shape: "star" });
  expect(shapeOfRun(TEN, 4, easy(3000))).toEqual({ kind: "shape", shape: "moon" });
  expect(shapeOfRun(TEN, 4, long(5000))).toEqual({ kind: "shape", shape: "moon" });
});

test("the second block is of animals, the fourth of things", () => {
  expect(shapeOfRun(TEN, 5, easy(3000))).toEqual({ kind: "shape", shape: "fish" });
  expect(shapeOfRun(TEN, 6, easy(3000))).toEqual({ kind: "shape", shape: "turtle" });
  expect(shapeOfRun(TEN, 7, long(7000))).toEqual({ kind: "shape", shape: "snail" });
  expect(shapeOfRun(TEN, 8, easy(3000))).toEqual({ kind: "shape", shape: "smiley" });
  expect(shapeOfRun(TEN, 13, easy(4000))).toEqual({ kind: "shape", shape: "sun" });
  expect(shapeOfRun(TEN, 15, long(8000))).toEqual({ kind: "shape", shape: "leaf" });
  expect(shapeOfRun(TEN, 16, easy(4000))).toEqual({ kind: "shape", shape: "moon" });
});

test("a word only with room for its letters, else the block's basic shape", () => {
  // RUN needs 9 km (3 km a letter), GO 6 km.
  expect(shapeOfRun(TEN, 9, long(9000))).toEqual({ kind: "word", word: "RUN" });
  expect(shapeOfRun(TEN, 9, long(8000))).toEqual({ kind: "shape", shape: "heart" });
  expect(shapeOfRun(TEN, 10, easy(6000))).toEqual({ kind: "word", word: "GO" });
  expect(shapeOfRun(TEN, 10, easy(4000))).toEqual({ kind: "shape", shape: "heart" });
  expect(shapeOfRun(TEN, 11, { kind: "easy", duration_s: 3600 })).toEqual({
    kind: "shape",
    shape: "heart",
  });
  expect(shapeOfRun(TEN, 12, easy(4000))).toEqual({ kind: "shape", shape: "smiley" });
});

test("a longer plan starts the blocks again; the last week's long run is the race", () => {
  expect(shapeOfRun(TEN, 17, easy(4000))).toEqual({ kind: "shape", shape: "circle" });
  expect(shapeOfRun(TEN, 20, long(10_000))).toEqual(RACE_SHAPE);
  expect(RACE_SHAPE).toEqual({ kind: "shape", shape: "trophy" });
  // The other runs of the last week keep the table's.
  expect(shapeOfRun(TEN, 20, easy(5000))).toEqual({ kind: "shape", shape: "moon" });
});

test("intervals draw nothing", () => {
  expect(shapeOfRun(TEN, 1, { kind: "intervals", reps: 6, rep_m: 400 })).toBeNull();
  expect(shapeOfRun(TEN, 1, { kind: "intervals", reps: 8, rep_s: 60 })).toBeNull();
});

test("a plan without shapes, or toward another target, or of a newer table: none", () => {
  expect(shapeOfRun({ ...TEN, shapes: undefined }, 1, easy(3000))).toBeNull();
  for (const target of [
    { sport: "run" as const, distance_m: 42_195 },
    { sport: "run" as const, distance_m: 15_000 },
    { sport: "bike" as const, distance_m: 10_000 },
    undefined,
  ]) {
    expect(shapeOfRun({ ...TEN, target }, 1, easy(3000))).toBeNull();
  }
  const newer = { ...TEN, shapes: "v9" } as unknown as Plan;
  expect(shapeOfRun(newer, 1, easy(3000))).toBeNull();
  expect(leadsToShapedRun({ target: { sport: "run", distance_m: 5000 } })).toBe(true);
  expect(leadsToShapedRun({ target: { sport: "run", distance_m: 21_097 } })).toBe(true);
});

test("the shape as the plan writes it", () => {
  expect(dayShapeText({ kind: "shape", shape: "heart" })).toBe("Heart");
  expect(dayShapeText({ kind: "word", word: "RUN" })).toBe("RUN");
});
