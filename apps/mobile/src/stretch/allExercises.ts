import { YOGA_EXERCISES } from "../yoga/exercisesYoga";
import { YOGA_MORE_EXERCISES } from "../yoga/exercisesYogaMore";
import { type Exercise, EXERCISES, MORE_EXERCISES } from "./exercises";
import { NEW_EXERCISES } from "./exercisesMore";

/**
 * Every stretching exercise the app knows, in one list (TASK-520,
 * ADR-0415): the five after a run, the ten of the routines, and the ones
 * the new categories add as they arrive. A routine someone saved or
 * published names its exercises by `key` (TASK-466 part E), so a key is
 * never changed or given to another exercise: `allExercises.test.ts` keeps
 * the ones in use.
 *
 * The 37 yoga poses come last (TASK-531 part B3, ADR-0426): the yoga
 * practices make their sessions from them, and from the stretches before
 * them that are yoga poses too. The ones TASK-584 adds come after them.
 */
export const ALL_EXERCISES: readonly Exercise[] = [
  ...EXERCISES,
  ...MORE_EXERCISES,
  ...NEW_EXERCISES,
  ...YOGA_EXERCISES,
  ...YOGA_MORE_EXERCISES,
];

const BY_KEY: ReadonlyMap<string, Exercise> = new Map(
  ALL_EXERCISES.map((exercise) => [exercise.key, exercise]),
);

/** The exercise with this key; none, when this version does not know it. */
export function exerciseByKey(key: string): Exercise | undefined {
  return BY_KEY.get(key);
}

/** Whether the exercise is a movement, done again and again for its time. */
export function isMove(exercise: Exercise): boolean {
  return exercise.kind === "move";
}
