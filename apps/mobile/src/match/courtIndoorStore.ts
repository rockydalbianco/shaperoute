import { ownedKept } from "../storage/ownedKept";
import type { CourtIndoor } from "./courtIndoor";
import { isBasketUnderWay } from "./courtStore";
import { isTennisUnderWay } from "./tennisStore";

/**
 * The match of basketball, tennis or padel indoors under way (TASK-552 part
 * D1b-A), in a file of the account signed in (ADR-0446: `ownedKept`), as
 * football's (indoorMatchStore.ts): an app closed in the middle opens on it
 * again, with its quarters or sets and its taps. Another account signing in
 * on this phone does not find it. Its own file, not the one of a court
 * match with its track (courtStore.ts, tennisStore.ts), which a run takes
 * at «Save».
 */

export const COURT_INDOOR_FILE = "court-indoor-match.json";

export function isCourtIndoor(value: unknown): value is CourtIndoor {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.key === "string" &&
    item.key.length > 0 &&
    (isBasketUnderWay(item.match) || isTennisUnderWay(item.match))
  );
}

const kept = ownedKept(COURT_INDOOR_FILE);

/** The match left under way (or ended and not saved yet); null when none,
 * or when the file does not read as one. */
export function loadCourtIndoor(): CourtIndoor | null {
  const value = kept.load();
  return isCourtIndoor(value) ? value : null;
}

/** Keeps `indoor`, or with null forgets it; false when the phone refuses. */
export function saveCourtIndoor(indoor: CourtIndoor | null): boolean {
  return kept.save(indoor);
}
