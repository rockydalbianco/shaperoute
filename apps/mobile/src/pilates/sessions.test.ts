import { exerciseByKey, PILATES_EXERCISES } from "./exercises";
import { planOf, sessionByKey, SESSIONS, sessionsWith, stepSeconds } from "./sessions";

// TASK-676 part C1: the ten sessions approved on 2026-12-23.

test("ten sessions, with what they need, their level and their minutes", () => {
  expect(SESSIONS.map((s) => [s.key, s.tool, s.level, s.minutes])).toEqual([
    ["pilates_firstSteps", "mat", "gentle", 10],
    ["pilates_core", "mat", "moderate", 10],
    ["pilates_strongCore", "mat", "intense", 15],
    ["pilates_legsGlutes", "mat", "moderate", 10],
    ["pilates_fullBody", "mat", "moderate", 20],
    ["pilates_ring", "ring", "moderate", 15],
    ["pilates_ball", "ball", "gentle", 15],
    ["pilates_band", "band", "gentle", 15],
    ["pilates_reformerBasics", "reformer", "gentle", 15],
    ["pilates_reformerFull", "reformer", "moderate", 20],
  ]);
  for (const { key } of SESSIONS) {
    expect(key).toMatch(/^pilates_[A-Za-z0-9_]{1,32}$/);
    expect(sessionByKey(key)?.key).toBe(key);
  }
});

test("a session asks for no tool but its own and the mat", () => {
  for (const { tool, exercises } of SESSIONS) {
    for (const key of exercises) {
      expect(["mat", tool]).toContain(exerciseByKey(key)?.tool);
    }
  }
});

test("every exercise is in a session, and none twice in the same", () => {
  const used = new Set(SESSIONS.flatMap(({ exercises }) => exercises));
  expect([...used].sort()).toEqual(PILATES_EXERCISES.map(({ key }) => key).sort());
  for (const { exercises } of SESSIONS) {
    expect(new Set(exercises).size).toBe(exercises.length);
  }
});

test("only the sessions of the tools one has, those on the mat always", () => {
  const keys = (...owned: Parameters<typeof sessionsWith>[0]) =>
    sessionsWith(owned).map(({ key }) => key);
  expect(keys()).toEqual(SESSIONS.slice(0, 5).map(({ key }) => key));
  expect(keys("band")).toEqual([...keys(), "pilates_band"]);
  expect(keys("reformer")).toEqual([
    ...keys(),
    "pilates_reformerBasics",
    "pilates_reformerFull",
  ]);
  expect(keys("ring", "ball", "band", "reformer")).toHaveLength(10);
});

test.each(SESSIONS.map((s) => [s.key, s] as const))(
  "%s lasts about its minutes, within each exercise's repetitions",
  (_, session) => {
    const plan = planOf(session);
    expect(Math.abs(plan.seconds / 60 - session.minutes)).toBeLessThan(1);
    expect(plan.rounds).toBeLessThanOrEqual(3);
    expect(plan.steps.map(({ exercise }) => exercise.key)).toEqual(session.exercises);
    for (const { exercise, reps } of plan.steps) {
      expect(reps).toBeGreaterThanOrEqual(exercise.reps.min);
      expect(reps).toBeLessThanOrEqual(exercise.reps.max);
    }
    expect(plan.seconds).toBe(
      plan.rounds * plan.steps.reduce((sum, step) => sum + stepSeconds(step), 0),
    );
    expect(planOf(session)).toEqual(plan);
  },
);
