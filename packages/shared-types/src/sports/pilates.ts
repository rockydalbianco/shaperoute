import type { TracklessSport } from "./base.ts";

/** A pilates session, saved without a track as a yoga session, by the same
 * PUT /me/stretch-sessions/{key} (TASK-676 part B, ADR-0492). */
export const PILATES = {
  activity: "pilates",
  trackless: true,
} as const satisfies TracklessSport;
