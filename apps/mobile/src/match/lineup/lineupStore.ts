import type { MatchSport } from "@shaperoute/shared-types";

import { ownedKept } from "../../storage/ownedKept";
import { firstLineup, isLineup, type Lineup } from "./lineupState";

/**
 * The lineup kept on this phone, one for each sport (TASK-579 part A1). The
 * nicknames may be of people without an account, so they never leave the
 * phone (ADR-0459, clarification A): not to the API, a post, a picture, a
 * message or MuW's copy of one's data. The file is of the account signed
 * in, and goes with it (account/phoneOwners.ts).
 */
export const LINEUP_FILE = "lineups.json";

const kept = ownedKept(LINEUP_FILE);

function all(): Record<string, unknown> {
  const value = kept.load();
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** The lineup of `sport`; the first formation, no names, when none is kept
 * or it does not read as one. */
export function loadLineup(sport: MatchSport): Lineup {
  const value = all()[sport];
  return isLineup(value, sport) ? value : firstLineup(sport);
}

/** Keeps it; false when the phone refuses. The other sport's stays. */
export function saveLineup(sport: MatchSport, lineup: Lineup): boolean {
  return kept.save({ ...all(), [sport]: lineup });
}
