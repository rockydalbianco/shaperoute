import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A round of golf, recorded without a shape (TASK-552, ADR-0436): a
 * pitch or a course decides where the player goes. «Settings» has its row
 * since part B1, «Soon» until the six are turned on together.
 */
export const GOLF: SportProfile = {
  activity: "golf",
  name: tLater("Golf"),
  emoji: "⛳",
  // `.golf`.
  appleWorkout: 21,
  // EXERCISE_TYPE_GOLF.
  healthConnect: 32,
  // Walked from hole to hole: a walk's numbers on the run's card.
  freeRunAs: "walking",
  // «Golf, general» (Compendium of Physical Activities).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 4.8 }] },
};
