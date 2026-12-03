import type { RecordedSport } from "./base.ts";

/** A kitesurf session, recorded without a shape (TASK-533, ADR-0428): the
 * wind decides where a kite goes. The API had it first (part A). */
export const KITESURFING = {
  activity: "kitesurfing",
  recordOnly: true,
} as const satisfies RecordedSport;
