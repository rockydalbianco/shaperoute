import type { MatchSport } from "@shaperoute/shared-types";

import { COURT_MATCHES_ON } from "./courtOn";
import { isMatchSport } from "./matchSport";

/**
 * Basketball among the sports of a match (TASK-552 part D2b, ADR-0436): its
 * match has its own state and its own endpoints (basketState.ts,
 * api/courtMatches.ts), and is in the app only while `COURT_MATCHES_ON`
 * (courtOn.ts). Off, a run of basketball is a run as any other, on every
 * screen. Tennis and padel come with part H2.
 */
export function isBasketMatch(
  activity: string | null | undefined,
  on: boolean = COURT_MATCHES_ON,
): activity is "basketball" {
  return on && activity === "basketball";
}

/** The sports of the mode with «Today» and «Matches» (matchesOn.ts):
 * football and five-a-side, and basketball while its matches are on. */
export type MatchesModeSport = MatchSport | "basketball";

export function isMatchesModeSport(
  sport: string,
  courtOn: boolean = COURT_MATCHES_ON,
): sport is MatchesModeSport {
  return isMatchSport(sport) || isBasketMatch(sport, courtOn);
}
