import type { RunActivity } from "@shaperoute/shared-types";

/**
 * The water sports (TASK-533, ADR-0428) and what each writes its numbers in
 * (the user's choices of 2026-12-02): under sail, on a windsurf and with a
 * kite the speeds are in knots, always, with no switch in «Settings»; only
 * a boat's distance is in nautical miles, a board's stays in km or miles; a
 * surf session has its waves in metres and its speed in km/h or mph.
 */

/** The four, in the contract's order. */
export const WATER_SPORTS = [
  "sailing",
  "windsurfing",
  "kitesurfing",
  "surfing",
] as const satisfies readonly RunActivity[];

export type WaterSport = (typeof WATER_SPORTS)[number];

/** Moved by the wind: their speeds are in knots. */
const IN_KNOTS: readonly string[] = ["sailing", "windsurfing", "kitesurfing"];

export function isWaterSport(activity: string | undefined): activity is WaterSport {
  return (WATER_SPORTS as readonly string[]).includes(activity ?? "");
}

/** Whether the speeds of `activity` are written in knots. */
export function inKnots(activity: string | undefined): boolean {
  return IN_KNOTS.includes(activity ?? "");
}

/** Whether the distance of `activity` is written in nautical miles. */
export function inNauticalMiles(activity: string | undefined): boolean {
  return activity === "sailing";
}

/** Whether `activity` counts its waves. */
export function countsWaves(activity: string | undefined): boolean {
  return activity === "surfing";
}
