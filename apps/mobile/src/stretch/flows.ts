import { exerciseByKey } from "./allExercises";
import type { Composed } from "./compose";
import { type Exercise, READY_S } from "./exercises";

/**
 * Sequences, «flows» (TASK-531 part D, ADR-0426): poses one after the
 * other, with no «Get ready» between them, each held for a few breaths, the
 * way a sun salutation is done.
 *
 * A step of a sequence is a copy of an approved pose, held on one side only
 * for its breaths. Which steps are chained, the side each one is on, the
 * breath it goes with and where a half salutation ends are kept here, in a
 * `WeakMap` on the copies: the `Exercise` type, the stretching screen's
 * callers and the session host stay as they are, and the screen asks
 * `chainOf` what to do.
 */

/** One breath, in and out, in seconds. */
export const BREATH_S = 5;

/**
 * Half a sun salutation (chosen by the user on 2026-12-04: the approved
 * poses only, no new figures). In the first half the right leg goes back
 * for the lunge and comes forward again; in the second, the left. The two
 * halves meet at Mountain, done once.
 */
export const SUN_HALF: readonly string[] = [
  "mountain",
  "forwardFold",
  "lowLunge",
  "plank",
  "cobra",
  "downDog",
  "lowLunge",
  "forwardFold",
  "mountain",
];

/** What the screen needs to know of a chained step. */
export type Chain = {
  /** The side it is done on: the second half of a salutation is mirrored. */
  side: 0 | 1;
  /** Whether the pose is one held on each side (the lunge): its side is said. */
  sided: boolean;
  /** Breathe in or out on it, when it is held for one breath; else none. */
  breath: "in" | "out" | null;
  /** Whether a half salutation ends on it: the session counts those. */
  ends: boolean;
};

const CHAINS = new WeakMap<Exercise, Chain>();

/** What a step of a sequence is; none for any other exercise. */
export function chainOf(exercise: Exercise): Chain | undefined {
  return CHAINS.get(exercise);
}

/** Whether an exercise is a step of a sequence. */
export function isChained(exercise: Exercise): boolean {
  return CHAINS.has(exercise);
}

function pose(key: string): Exercise {
  const found = exerciseByKey(key);
  if (found === undefined) {
    throw new Error(`no pose ${key}`);
  }
  return found;
}

/**
 * The steps of `halves` half salutations, each pose held `breaths` breaths:
 * the first half whole, every one after it without the Mountain the one
 * before ended on. Held for one breath, the steps breathe in and out in
 * turn, Mountain in.
 */
export function flowSteps(
  half: readonly string[],
  halves: number,
  breaths: number,
): Exercise[] {
  const steps: Exercise[] = [];
  for (let h = 0; h < halves; h += 1) {
    const keys = h === 0 ? half : half.slice(1);
    keys.forEach((key, i) => {
      const base = pose(key);
      const step: Exercise = { ...base, sides: false, seconds: breaths * BREATH_S };
      const at = steps.length;
      CHAINS.set(step, {
        side: h % 2 === 0 ? 0 : 1,
        sided: base.sides,
        breath: breaths === 1 ? (at % 2 === 0 ? "in" : "out") : null,
        ends: i === keys.length - 1,
      });
      steps.push(step);
    });
  }
  return steps;
}

/** How long a sequence lasts on the screen: one «Get ready», then its steps. */
export function flowSeconds(steps: readonly Exercise[]): number {
  return READY_S + steps.reduce((sum, step) => sum + step.seconds, 0);
}

/**
 * A session of half salutations for about `minutes`, each pose held
 * `breaths` breaths: an even number of halves, so both legs do the same, two
 * at least. Always the same one for the same asking.
 */
export function flowSession(
  half: readonly string[],
  minutes: number,
  breaths: number,
): Composed {
  const hold = breaths * BREATH_S;
  // One «Get ready», the first half's poses, then each half after it one
  // pose shorter (its Mountain is the one before's).
  const each = (half.length - 1) * hold;
  const room = minutes * 60 - READY_S - hold;
  const halves = Math.max(2, 2 * Math.round(room / each / 2));
  const exercises = flowSteps(half, halves, breaths);
  return {
    choice: { minutes, level: "gentle", where: "any" },
    exercises,
    hold,
    seconds: flowSeconds(exercises),
  };
}

/**
 * The poses a session's page lists: a sequence's once each, in the order
 * they first come; any other session's as they are.
 */
export function posesOf(exercises: readonly Exercise[]): readonly Exercise[] {
  if (!exercises.some(isChained)) {
    return exercises;
  }
  const seen = new Set<string>();
  return exercises.filter((exercise) => {
    if (seen.has(exercise.key)) {
      return false;
    }
    seen.add(exercise.key);
    return true;
  });
}
