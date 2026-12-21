import type { TracklessSport } from "./base.ts";

/** A yoga session, saved without a track as a stretching session, by the
 * same PUT /me/stretch-sessions/{key} (TASK-531 part B, ADR-0426). */
export const YOGA = {
  activity: "yoga",
  trackless: true,
} as const satisfies TracklessSport;
