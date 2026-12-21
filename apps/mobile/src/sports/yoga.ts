import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A yoga session, saved without a track (TASK-531 part B, ADR-0426), as a
 * stretching session: no route, no distance, no network. Its poses are the
 * ones of src/yoga on the engine of src/stretch, with its own mode (part B3)
 * and on since part B4 (the user's yes on 2026-12-03). The lotus is its
 * emoji (the user's «Usa 🪷», part B4): 🧘 is the stretching's. Apple
 * Health and Health Connect take it as yoga, with no distance of its own;
 * its energy a Hatha practice's, 2.5 MET (Compendium of Physical Activities,
 * 02150).
 */
export const YOGA: SportProfile = {
  activity: "yoga",
  name: tLater("Yoga"),
  emoji: "🪷",
  // `.yoga`.
  appleWorkout: 57,
  // EXERCISE_TYPE_YOGA.
  healthConnect: 83,
  // Never a run without a route: a session has its own screen.
  freeRunAs: undefined,
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 2.5 }] },
};
