import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A windsurf session, recorded without a shape (TASK-533, ADR-0428): the
 * wind decides where a board goes. «Settings» has its row since part B,
 * «Soon» until the user says yes on the screens. Its speeds are written in
 * knots by src/water (part B2); until then the run's card shows a ride's.
 */
export const WINDSURFING: SportProfile = {
  activity: "windsurfing",
  name: tLater("Windsurf"),
  emoji: "🌬️",
  onWater: true,
  // `.surfingSports`: Apple Health has no type of its own for it.
  appleWorkout: 45,
  // EXERCISE_TYPE_SURFING: nor has Health Connect.
  healthConnect: 72,
  // Speeds, never a pace: a ride's on the run's card.
  freeRunAs: "cycling",
  // «Windsurfing, not pumping for speed» (Compendium 2024, 18380).
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 5.0 }] },
};
