import type { RecordedSport } from "./base.ts";

/** An outing under sail, recorded without a shape (TASK-533, ADR-0428), as a
 * day of mountaineering and a paragliding flight: a boat goes where the wind
 * lets it. It will draw shapes on the water in a part of its own (G). The
 * API had it first (part A). */
export const SAILING = {
  activity: "sailing",
  recordOnly: true,
} as const satisfies RecordedSport;
