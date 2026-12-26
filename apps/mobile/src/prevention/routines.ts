import { exerciseByKey } from "../stretch/allExercises";
import { type Exercise, sessionSeconds } from "../stretch/exercises";
import { PREVENTION_EXERCISES } from "./exercisesPrevention";
import { type Zone, ZONE_EXERCISES } from "./zones";

const OWN: ReadonlyMap<string, Exercise> = new Map(
  PREVENTION_EXERCISES.map((exercise) => [exercise.key, exercise]),
);

/**
 * The routine of a zone as exercises the stretching screen runs (TASK-634
 * part B): this section's own first, then the stretches the app has. A key
 * this version does not know is left out, as a saved routine's is.
 */
export function routineOf(zone: Zone): Exercise[] {
  return ZONE_EXERCISES[zone]
    .map((key) => OWN.get(key) ?? exerciseByKey(key))
    .filter((exercise): exercise is Exercise => exercise !== undefined);
}

/** The exercise with this key, this section's own or a stretch; none,
 * when this version does not know it (a post from a newer app). */
export function exerciseOf(key: string): Exercise | undefined {
  return OWN.get(key) ?? exerciseByKey(key);
}

/** About how many minutes a zone's routine takes on the screen. */
export function routineMinutes(zone: Zone): number {
  return Math.max(1, Math.round(sessionSeconds(routineOf(zone)) / 60));
}
