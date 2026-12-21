import type { RecordedSport } from "./base.ts";

/** A windsurf session, recorded without a shape (TASK-533, ADR-0428): the
 * wind decides where a board goes. The API had it first (part A). */
export const WINDSURFING = {
  activity: "windsurfing",
  recordOnly: true,
} as const satisfies RecordedSport;
