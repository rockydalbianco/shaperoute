import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * A pilates session, saved without a track (TASK-676 part B, ADR-0492), as a
 * yoga session: no route, no distance, no network. «Soon» until part E: its
 * exercises are the ones of src/pilates (part C), its screen part D's. The
 * emoji is the user's choice (2026-12-25); there is none for pilates, and 🧘
 * and 🪷 are the stretching's and the yoga's. Apple Health and Health
 * Connect take it as pilates, with no distance of its own; its energy is
 * «Pilates, general», 2.8 MET (Compendium of Physical Activities 2024,
 * 02105): the sessions are on the mat (1.8, 02103) and with the tools.
 */
export const PILATES: SportProfile = {
  activity: "pilates",
  name: tLater("Pilates"),
  emoji: "🤸",
  // `.pilates`.
  appleWorkout: 66,
  // EXERCISE_TYPE_PILATES.
  healthConnect: 48,
  // Never a run without a route: a session has its own screen.
  freeRunAs: undefined,
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 2.8 }] },
};
