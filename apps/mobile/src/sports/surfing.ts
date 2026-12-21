import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A surf session, recorded without a shape (TASK-533, ADR-0428): the waves
 * decide where a board goes. «Settings» has its row since part B, «Soon»
 * until the user says yes on the screens. Its waves are counted from the
 * track by src/water (part B2); its speeds stay in km/h or mph.
 */
export const SURFING: SportProfile = {
  activity: "surfing",
  name: tLater("Surf"),
  emoji: "🏄",
  onWater: true,
  // `.surfingSports`.
  appleWorkout: 45,
  // EXERCISE_TYPE_SURFING.
  healthConnect: 72,
  // Speeds, never a pace: a ride's on the run's card.
  freeRunAs: "cycling",
  // «Surfing, body or board, general» (Compendium 2024, 18220).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 3.0 }] },
};
