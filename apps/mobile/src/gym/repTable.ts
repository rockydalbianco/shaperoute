import type { Units } from "../units/units";
import { estimated1rm, weightStepKg } from "./exerciseHistory";

/**
 * «For reps» (TASK-640): what an estimated max means at fewer or more reps,
 * by the app's own estimate (exerciseHistory.estimated1rm, Epley) turned
 * round. Only the sums; RepTableCard.tsx shows them.
 */

/** The reps of the rows, up to the most a max is estimated from. */
export const TABLE_REPS = [1, 3, 5, 8, 10, 12] as const;

/** Under this many of the user's steps (40 kg, or 80 lb) a max is light: by
 * the whole step its rows would read the same, three of them at 30 kg and
 * five at 10 kg. */
const LIGHT_MAX_STEPS = 16;

/** A light max goes by a fifth of the step, 0.5 kg or 1 lb. Not by 1 kg or
 * 2 lb: a set of 12.5 kg or of 15 lb would come back as another weight. */
const LIGHT_STEP_PARTS = 5;

/** One row: the weight for `reps`, and the share of the max they ask. */
export type RepRow = { reps: number; kg: number; percent: number };

/** What the weights of the rows go by: the user's step (2.5 kg or 5 lb) for
 * the barbell, whose plates make no less; for the rest, dumbbells and
 * machines, a finer one when the max is light. */
function stepOf(maxKg: number, units: Units, barbell: boolean): number {
  const whole = weightStepKg(units);
  return barbell || maxKg >= LIGHT_MAX_STEPS * whole ? whole : whole / LIGHT_STEP_PARTS;
}

/**
 * The rows for a max of `maxKg`, rounded for whoever weighs in `units`; none
 * for a max under the smallest step.
 *
 * One rep is the max itself, not rounded: it is the number of the card over
 * the table, and the nearest step could read as more than it (97.5 kg under
 * 96.3). The other rows go to the nearest step, or to the one under it when
 * the nearest is over the max (1.5 kg for a max of 1.4). The percentage is
 * the estimate's own, the same for every max: it does not follow the
 * rounding of the weight.
 */
export function repTable(maxKg: number, units: Units, barbell: boolean): RepRow[] {
  const step = stepOf(maxKg, units, barbell);
  if (maxKg < step) {
    return [];
  }
  return TABLE_REPS.map((reps) => {
    // How many times the weight of these reps goes into the max.
    const times = estimated1rm(1, reps);
    // In whole steps, so two rows of the same weight are the same number.
    const nearest = Math.round(maxKg / times / step);
    const steps = nearest * step > maxKg ? nearest - 1 : nearest;
    return {
      reps,
      kg: reps === 1 ? maxKg : steps * step,
      percent: Math.round(100 / times),
    };
  });
}
