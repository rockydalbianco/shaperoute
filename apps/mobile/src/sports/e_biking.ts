import { CYCLING_BEST_DISTANCES, DISTANCE_LIMITS_M } from "@shaperoute/shared-types";

import { tLater } from "../i18n";
import type { SportProfile } from "./base";

/**
 * An e-bike ride (TASK-605 part A1, ADR-0471): 10–30 km, drawn by the server
 * as a ride on the bike network. Hidden until part A2 gives it its row in
 * «Settings», «Soon» until the server has part A1.
 */
export const E_BIKING: SportProfile = {
  activity: "e_biking",
  // «E-bike» in every language (the user's choice 2): no translation, and
  // not `tLater` while it is hidden, as the site names every sport that has
  // one (site/tests); part A2 makes it `tLater` with its texts and part A3
  // the site's.
  name: "E-bike",
  emoji: "⚡",
  // A ride's texts between the parts and the letters.
  partsBetween: {
    km: tLater("{drawn} km of drawing + {between} km riding between the parts"),
    mi: tLater("{drawn} mi of drawing + {between} mi riding between the parts"),
  },
  lettersBetween: {
    km: tLater("{letters} km of letters + {between} km riding between them"),
    mi: tLater("{letters} mi of letters + {between} mi riding between them"),
  },
  // A ride's distances, bests of its own (the user's choice 2).
  bests: { distances: CYCLING_BEST_DISTANCES, named: "km" },
  drawKm: [DISTANCE_LIMITS_M.e_biking[0] / 1000, DISTANCE_LIMITS_M.e_biking[1] / 1000],
  // `.cycling`: Apple Health keeps it as a ride (the user's choice 2).
  appleWorkout: 13,
  appleDistance: "HKQuantityTypeIdentifierDistanceCycling",
  // EXERCISE_TYPE_BIKING: Health Connect has no e-bike of its own either.
  healthConnect: 8,
  // E-bike, electrically assisted, Compendium 2024 16005: 6.8 at any speed
  // (the motor gives the speed, not the legs). A sport's file imports no
  // other sport's.
  energy: { kind: "met", bands: [{ belowKmh: Infinity, met: 6.8 }] },
  freeRunAs: "e_biking",
  rides: true,
};
