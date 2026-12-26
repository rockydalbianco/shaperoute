import type { Intensity } from "./readinessScore";

/**
 * How hard an activity was, for «Ready today?» (TASK-603 part B1,
 * ADR-0470), from what every sport has: time, distance and energy. No
 * question to the user and no heart rate read (part D may add it).
 *
 * - Calm sports (walking, yoga, pilates, stretching) are easy.
 * - A run with its distance, against the runner's 10 km pace (TASK-452):
 *   close to it is hard, up to 15% slower is moderate, slower than that is
 *   easy (the Coach's easy pace, Seiler 2010).
 * - Otherwise the energy a minute (Ainsworth et al., Compendium of
 *   Physical Activities, 2011: vigorous from 6 MET, about 7 kcal a minute
 *   for 70 kg; about 11 a minute is 9 MET).
 * - Gym, and anything without numbers, is moderate.
 */

export type ActivityKind = "run" | "ride" | "gym" | "calm" | "other";

/** What an activity says of itself, whichever app recorded it. */
export type EffortInput = {
  kind: ActivityKind;
  durationS: number;
  /** Metres; null for none. */
  metres: number | null;
  /** Active energy, kcal; null for none. */
  kcal: number | null;
};

/** A run this close to the 10 km pace is hard; up to `EASY_PACE` slower is
 * moderate. */
export const HARD_PACE = 1.05;
export const EASY_PACE = 1.15;
/** Energy a minute: from this, hard; from `MODERATE_KCAL_MIN`, moderate. */
export const HARD_KCAL_MIN = 11;
export const MODERATE_KCAL_MIN = 7;

/** Apple Health's HKWorkoutActivityType numbers MuW tells apart. */
const APPLE_KIND: Readonly<Record<number, ActivityKind>> = {
  37: "run",
  13: "ride",
  50: "gym",
  20: "gym",
  52: "calm",
  57: "calm",
  62: "calm",
  80: "calm",
};

export function kindOfApple(activityType: number): ActivityKind {
  return APPLE_KIND[activityType] ?? "other";
}

/** MuW's own activity names (the sport registry, TASK-376). */
export function kindOfMuw(activity: string | undefined): ActivityKind {
  switch (activity) {
    case undefined:
    case "running":
      return "run";
    case "cycling":
      return "ride";
    case "gym":
      return "gym";
    case "walking":
    case "yoga":
    case "pilates":
    case "stretching":
      return "calm";
    default:
      return "other";
  }
}

export function intensityOf(effort: EffortInput, pace10kS?: number | null): Intensity {
  if (effort.kind === "calm") return "easy";
  if (
    effort.kind === "run" &&
    pace10kS != null &&
    pace10kS > 0 &&
    effort.metres != null &&
    effort.metres > 0 &&
    effort.durationS > 0
  ) {
    const pace = effort.durationS / (effort.metres / 1000);
    if (pace <= pace10kS * HARD_PACE) return "hard";
    if (pace <= pace10kS * EASY_PACE) return "moderate";
    return "easy";
  }
  if (effort.kcal != null && effort.kcal > 0 && effort.durationS >= 60) {
    const perMin = effort.kcal / (effort.durationS / 60);
    if (perMin >= HARD_KCAL_MIN) return "hard";
    if (perMin >= MODERATE_KCAL_MIN) return "moderate";
    return "easy";
  }
  return "moderate";
}
