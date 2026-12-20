import type { RecordedSport } from "./base.ts";

/** A football match, eleven or seven a side, recorded without a shape (TASK-552, ADR-0436), as
 * the water sports: a pitch or a course decides where the player goes. The
 * API had it first (part A). */
export const FOOTBALL = {
  activity: "football",
  recordOnly: true,
} as const satisfies RecordedSport;
