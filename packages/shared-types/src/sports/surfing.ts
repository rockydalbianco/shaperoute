import type { RecordedSport } from "./base.ts";

/** A surf session, recorded without a shape (TASK-533, ADR-0428): the waves
 * decide where a board goes; they are counted on the phone, from the track.
 * The API had it first (part A). */
export const SURFING = {
  activity: "surfing",
  recordOnly: true,
} as const satisfies RecordedSport;
