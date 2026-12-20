import { GOLF_ON } from "./golfOn";

/**
 * Golf among the sports of a match (TASK-552 part C4, ADR-0436): its round
 * has its own state and its own endpoints (golfState.ts,
 * api/golfRounds.ts), and is in the app only while `GOLF_ON` (golfOn.ts).
 * Off, a run of golf is a run as any other, on every screen, as today.
 */
export function isGolfRound(
  activity: string | null | undefined,
  on: boolean = GOLF_ON,
): activity is "golf" {
  return on && activity === "golf";
}
