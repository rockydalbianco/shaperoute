import type { PlannedSport } from "./base.ts";

/** An e-bike ride, drawn as a ride on the bike network (TASK-605 part A1,
 * ADR-0471): 10–30 km. */
export const E_BIKING = {
  activity: "e_biking",
  distanceM: [10_000, 30_000],
} as const satisfies PlannedSport;
