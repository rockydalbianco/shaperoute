import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A football match, eleven or seven a side, recorded without a shape (TASK-552, ADR-0436): a
 * pitch or a course decides where the player goes. «Settings» has its row
 * since part B1, «Soon» until the six are turned on together.
 */
export const FOOTBALL: SportProfile = {
  activity: "football",
  name: tLater("Football@@sport"),
  emoji: "⚽",
  // `.soccer`.
  appleWorkout: 41,
  // EXERCISE_TYPE_SOCCER.
  healthConnect: 64,
  // A run's numbers on the run's card until the match has its screen
  // (part B).
  freeRunAs: undefined,
  // «Soccer, casual, general» (Compendium of Physical Activities).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 7.0 }] },
};
