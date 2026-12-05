import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A basketball game, recorded without a shape (TASK-552, ADR-0436): a
 * pitch or a course decides where the player goes. «Settings» has its row
 * since part B1, «Soon» until the six are turned on together.
 */
export const BASKETBALL: SportProfile = {
  activity: "basketball",
  name: tLater("Basketball"),
  emoji: "🏀",
  // `.basketball`.
  appleWorkout: 6,
  // EXERCISE_TYPE_BASKETBALL.
  healthConnect: 5,
  // A run's numbers on the run's card until the match has its screen
  // (part B).
  freeRunAs: undefined,
  // «Basketball, general» (Compendium of Physical Activities).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 6.5 }] },
};
