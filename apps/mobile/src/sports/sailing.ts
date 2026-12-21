import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * An outing under sail, recorded without a shape (TASK-533, ADR-0428): a
 * boat goes where the wind lets it. «Settings» has its row since part B,
 * «Soon» until the user says yes on the screens; «Draw» comes in a part of
 * its own (G). Its speeds are written in knots and its distance in nautical
 * miles by src/water (part B2); until then the run's card shows a ride's.
 */
export const SAILING: SportProfile = {
  activity: "sailing",
  name: tLater("Sailing"),
  emoji: "⛵",
  onWater: true,
  // `.sailing`.
  appleWorkout: 38,
  // EXERCISE_TYPE_SAILING.
  healthConnect: 58,
  // Speeds, never a pace: a ride's on the run's card.
  freeRunAs: "cycling",
  // «Sailing, boat and board sailing, windsurfing, ice sailing, general»
  // (Compendium 2024, 18120).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 3.0 }] },
};
