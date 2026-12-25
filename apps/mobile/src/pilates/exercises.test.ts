import {
  breathAt,
  exerciseByKey,
  exercisesWith,
  PILATES_EXERCISES,
  TOOLS,
} from "./exercises";

// TASK-676 part C1: the 27 exercises approved on 2026-12-23.

test("27 exercises: twelve on the mat, three for each small tool, six on the reformer", () => {
  expect(PILATES_EXERCISES).toHaveLength(27);
  expect(
    TOOLS.map((tool) => PILATES_EXERCISES.filter((e) => e.tool === tool).length),
  ).toEqual([12, 3, 3, 3, 6]);
});

test("every key is its own, and one the server takes", () => {
  const keys = PILATES_EXERCISES.map(({ key }) => key);
  expect(new Set(keys).size).toBe(27);
  for (const key of keys) {
    expect(key).toMatch(/^[A-Za-z0-9_]{1,40}$/);
    expect(exerciseByKey(key)?.key).toBe(key);
  }
  expect(exerciseByKey("squat")).toBeUndefined();
});

test.each(PILATES_EXERCISES.map((e) => [e.key, e] as const))(
  "%s: slow repetitions, breathing in and out by turns",
  (_, { repMs, reps, breaths }) => {
    expect(repMs).toBeGreaterThanOrEqual(4000);
    expect(repMs).toBeLessThanOrEqual(10000);
    expect(reps.min).toBeGreaterThan(0);
    expect(reps.max).toBeGreaterThan(reps.min);
    expect(breaths[0].from).toBe(0);
    expect(breaths.length % 2).toBe(0);
    breaths.slice(1).forEach((breath, i) => {
      expect(breath.from).toBeGreaterThan(breaths[i].from);
      expect(breath.from).toBeLessThan(1);
      expect(breath.way).not.toBe(breaths[i].way);
    });
  },
);

test("the breath at a moment of the repetition", () => {
  const rollUp = PILATES_EXERCISES.filter(({ key }) => key === "rollUp")[0];
  expect([0, 0.13, 0.14, 0.5, 0.55, 0.6, 1].map((t) => breathAt(rollUp, t))).toEqual([
    "in",
    "in",
    "out",
    "out",
    "in",
    "out",
    "out",
  ]);
});

test("only what can be done with the tools one has, the mat always", () => {
  expect(exercisesWith([]).every(({ tool }) => tool === "mat")).toBe(true);
  expect(exercisesWith([])).toHaveLength(12);
  expect(exercisesWith(["ball"])).toHaveLength(15);
  expect(exercisesWith([...TOOLS])).toHaveLength(27);
});
