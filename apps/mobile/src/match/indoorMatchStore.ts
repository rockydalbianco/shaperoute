import { INDOOR_MATCH_SPORTS } from "@shaperoute/shared-types";

import { ownedKept } from "../storage/ownedKept";
import type { IndoorMatch } from "./indoorMatch";
import { isMatchUnderWay } from "./matchStore";

/**
 * The match indoors under way (TASK-552 part B6b), in a file of the
 * account signed in (ADR-0446: `ownedKept`, written through a copy beside
 * it): an app closed in the middle, or killed by the phone, opens on it
 * again, with its halves and its taps. Another account signing in on this
 * phone does not find it. Its own file, not the one of a match with its
 * track (matchStore.ts), which a run takes at «Save».
 */

export const INDOOR_MATCH_FILE = "indoor-match.json";

export function isIndoorMatch(value: unknown): value is IndoorMatch {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.key === "string" &&
    item.key.length > 0 &&
    isMatchUnderWay(item.match) &&
    (INDOOR_MATCH_SPORTS as readonly string[]).includes(item.match.sport)
  );
}

const kept = ownedKept(INDOOR_MATCH_FILE);

/** The match left under way (or ended and not saved yet); null when none,
 * or when the file does not read as one. */
export function loadIndoorMatch(): IndoorMatch | null {
  const value = kept.load();
  return isIndoorMatch(value) ? value : null;
}

/** Keeps `indoor`, or with null forgets it; false when the phone refuses. */
export function saveIndoorMatch(indoor: IndoorMatch | null): boolean {
  return kept.save(indoor);
}
