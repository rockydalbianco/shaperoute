import type {
  StretchRoutineItem,
  StretchRoutineSeconds,
} from "@shaperoute/shared-types";

import { exerciseByKey } from "./allExercises";
import { CATEGORIES } from "./categories";
import { EXERCISES, type Exercise, MORE_EXERCISES, sessionSeconds } from "./exercises";
import { NEW_EXERCISES } from "./exercisesMore";

/**
 * A routine someone made (TASK-466 part E, ADR-0378) as the stretching
 * screen does it: each exercise named by its key, held for the seconds
 * chosen (per side, when it has two). A key this version does not know,
 * from a newer app, is left out and counted, so the screen can say to
 * update the app.
 *
 * The exercises to choose from are the stretching ones (TASK-520), by area
 * of the body as the categories of «Body» list them, each once, at the
 * first area that has it; the yoga poses are not offered (the user's
 * choice of 2026-12-04, «65, per zona»): they belong to the yoga
 * practices.
 */

/** The seconds an exercise may be held, per side. */
export const ROUTINE_SECONDS: readonly StretchRoutineSeconds[] = [20, 30, 45, 60];

/** The hold a new exercise starts with: its own, near one of the four. */
export function defaultSeconds(exercise: Exercise): StretchRoutineSeconds {
  return ROUTINE_SECONDS.reduce((best, seconds) =>
    Math.abs(seconds - exercise.seconds) < Math.abs(best - exercise.seconds)
      ? seconds
      : best,
  );
}

export type RoutineExercises = {
  /** The exercises in their order, each with the seconds chosen. */
  exercises: Exercise[];
  /** How many keys this version does not know. */
  unknown: number;
};

/** The items as exercises for the stretching screen. */
export function routineExercises(
  items: readonly StretchRoutineItem[],
): RoutineExercises {
  const exercises: Exercise[] = [];
  let unknown = 0;
  for (const item of items) {
    const exercise = exerciseByKey(item.exercise);
    if (exercise === undefined) {
      unknown += 1;
    } else {
      exercises.push({ ...exercise, seconds: item.seconds });
    }
  }
  return { exercises, unknown };
}

/** How long the routine takes on the screen, «Get ready» and «Switch
 * sides» included, in whole minutes: at least one. */
export function routineMinutes(exercises: readonly Exercise[]): number {
  return Math.max(1, Math.round(sessionSeconds(exercises) / 60));
}

export type ExerciseArea = {
  /** The category of «Body» the exercises are listed under. */
  category: string;
  exercises: readonly Exercise[];
};

/** The stretching exercises (not the yoga poses), by area of the body,
 * each once; the few no area lists go with the last, «Full body». */
export function exerciseAreas(): ExerciseArea[] {
  const stretches = [...EXERCISES, ...MORE_EXERCISES, ...NEW_EXERCISES];
  const left = new Set(stretches.map((exercise) => exercise.key));
  const areas: ExerciseArea[] = [];
  for (const of of CATEGORIES.filter((one) => one.group === "body")) {
    const exercises = of.exercises
      .filter((key) => left.delete(key))
      .map((key) => exerciseByKey(key))
      .filter((exercise): exercise is Exercise => exercise !== undefined);
    areas.push({ category: of.key, exercises });
  }
  const rest = stretches.filter((exercise) => left.has(exercise.key));
  const last = areas[areas.length - 1];
  if (last !== undefined && rest.length > 0) {
    areas[areas.length - 1] = { ...last, exercises: [...last.exercises, ...rest] };
  }
  return areas.filter((area) => area.exercises.length > 0);
}
