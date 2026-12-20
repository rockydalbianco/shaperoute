import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A padel match, always doubles, recorded without a shape (TASK-552, ADR-0436): a
 * pitch or a course decides where the player goes. «Settings» has its row
 * since part B1, «Soon» until the six are turned on together.
 */
export const PADEL: SportProfile = {
  activity: "padel",
  name: tLater("Padel"),
  emoji: "🎾",
  // `.tennis`: Apple Health has no padel.
  appleWorkout: 48,
  // EXERCISE_TYPE_TENNIS: nor has Health Connect.
  healthConnect: 76,
  // A run's numbers on the run's card until the match has its screen
  // (part B).
  freeRunAs: undefined,
  // A tennis match in doubles, «tennis, doubles, general» (Compendium of
  // Physical Activities).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 6.0 }] },
};
