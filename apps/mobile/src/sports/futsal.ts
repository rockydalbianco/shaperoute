import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A five-a-side match, recorded without a shape (TASK-552, ADR-0436): a
 * pitch or a course decides where the player goes. «Settings» has its row
 * since part B1, «Soon» until the six are turned on together.
 */
export const FUTSAL: SportProfile = {
  activity: "futsal",
  name: tLater("Five-a-side"),
  emoji: "⚽",
  // `.soccer`: Apple Health has no five-a-side.
  appleWorkout: 41,
  // EXERCISE_TYPE_SOCCER: nor has Health Connect.
  healthConnect: 64,
  // A run's numbers on the run's card until the match has its screen
  // (part B).
  freeRunAs: undefined,
  // A football match's, «soccer, casual, general» (Compendium of Physical
  // Activities).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 7.0 }] },
};
