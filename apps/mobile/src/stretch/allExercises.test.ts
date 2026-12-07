import { YOGA_EXERCISES } from "../yoga/exercisesYoga";
import { YOGA_MORE_EXERCISES } from "../yoga/exercisesYogaMore";
import { ALL_EXERCISES, exerciseByKey, isMove } from "./allExercises";
import { EXERCISES, MORE_EXERCISES } from "./exercises";
import { NEW_EXERCISES } from "./exercisesMore";

/**
 * The keys in use before TASK-520. A saved or published routine names its
 * exercises by key (TASK-466 part E): none of these may change or go.
 */
const KEYS_IN_USE = [
  "quad",
  "hamstring",
  "calf",
  "hipFlexor",
  "glute",
  "neck",
  "overheadReach",
  "shoulder",
  "chest",
  "triceps",
  "upperBack",
  "forwardFold",
  "cat",
  "child",
  "kneeHug",
];

describe("every stretching exercise in one list", () => {
  it("holds the five after a run and the ten of the routines, in their order", () => {
    expect(ALL_EXERCISES.slice(0, EXERCISES.length)).toEqual(EXERCISES);
    for (const exercise of MORE_EXERCISES) {
      expect(ALL_EXERCISES).toContain(exercise);
    }
  });

  it("puts the new exercises after them, so the old ones keep their place", () => {
    const old = EXERCISES.length + MORE_EXERCISES.length;
    expect(ALL_EXERCISES.slice(old, old + NEW_EXERCISES.length)).toEqual(NEW_EXERCISES);
  });

  it("ends with the 37 yoga poses of TASK-531, then the ones of TASK-584", () => {
    const stretching = EXERCISES.length + MORE_EXERCISES.length + NEW_EXERCISES.length;
    expect(stretching).toBe(65);
    expect(ALL_EXERCISES.slice(stretching, stretching + 37)).toEqual(YOGA_EXERCISES);
    expect(ALL_EXERCISES.slice(stretching + 37)).toEqual(YOGA_MORE_EXERCISES);
    expect(ALL_EXERCISES).toHaveLength(102 + YOGA_MORE_EXERCISES.length);
    expect(exerciseByKey("crow")).toBe(YOGA_EXERCISES[YOGA_EXERCISES.length - 1]);
  });

  it("keeps every key that a saved routine may name", () => {
    const keys = ALL_EXERCISES.map((exercise) => exercise.key);
    for (const key of KEYS_IN_USE) {
      expect(keys).toContain(key);
    }
  });

  it("never gives one key to two exercises", () => {
    const keys = ALL_EXERCISES.map((exercise) => exercise.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("finds an exercise by its key, and nothing for a key it does not know", () => {
    expect(exerciseByKey("quad")).toBe(EXERCISES[0]);
    expect(exerciseByKey("fromANewerVersion")).toBeUndefined();
  });

  it("gives every exercise a name, a line on how, seconds and a pose", () => {
    for (const exercise of ALL_EXERCISES) {
      expect(exercise.name.length).toBeGreaterThan(0);
      expect(exercise.howTo.length).toBeGreaterThan(0);
      expect(exercise.seconds).toBeGreaterThan(0);
      expect(exercise.pose).toBeDefined();
    }
  });

  it("holds the exercises of before TASK-520: none is a movement or seen from the front", () => {
    for (const key of KEYS_IN_USE) {
      const exercise = exerciseByKey(key);
      expect(exercise).toBeDefined();
      if (exercise !== undefined) {
        expect(isMove(exercise)).toBe(false);
        expect(exercise.front).toBeUndefined();
      }
    }
    expect(isMove({ ...EXERCISES[0], kind: "move" })).toBe(true);
  });
});
