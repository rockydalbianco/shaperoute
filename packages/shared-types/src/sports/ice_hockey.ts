import type { TracklessSport } from "./base.ts";

/** A match of ice hockey, saved without a track nor metres: it is played on
 * a rink indoors, with the phone on the bench (TASK-692 part A, ADR-0505). */
export const ICE_HOCKEY = {
  activity: "ice_hockey",
  trackless: true,
} as const satisfies TracklessSport;
