import { COURT_RULES } from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { keptList } from "../storage/keptList";
import type { BasketUnderWay } from "./basketState";
import { matchInFront } from "./matchInFront";
import { isLiveScore, isRaisedOrAbsent } from "./play/liveScore";

/**
 * The court match under way, in a file of the app's documents (TASK-552
 * part D2a), as a football match (matchStore.ts), in a file of its own: an
 * app closed in the middle, or killed by the phone, opens on it again, with
 * its quarters and its taps. At «Save» the run takes it
 * (activities/activitiesDoor.ts). A list of none or one, with the account
 * it belongs to (TASK-507). Basketball today; tennis and padel with part H2.
 */

export const COURT_MATCH_FILE = "court-match.json";

/** A court match under way, of whichever sport. */
export type CourtUnderWay = BasketUnderWay;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNameOrNull(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function isCount(value: unknown): boolean {
  return isFiniteNumber(value) && value >= 0;
}

export function isBasketUnderWay(value: unknown): value is BasketUnderWay {
  if (!isObject(value) || !isObject(value.setup)) {
    return false;
  }
  const { setup, quarters, events } = value;
  const { kinds, positions } = COURT_RULES.basketball;
  return (
    value.sport === "basketball" &&
    isFiniteNumber(value.startedMs) &&
    typeof value.set === "boolean" &&
    isNameOrNull(setup.team) &&
    isNameOrNull(setup.opponent) &&
    (setup.position === null ||
      (positions as readonly unknown[]).includes(setup.position)) &&
    Array.isArray(quarters) &&
    quarters.every(
      (quarter: unknown) =>
        isObject(quarter) &&
        isFiniteNumber(quarter.fromMs) &&
        (quarter.toMs === null || isFiniteNumber(quarter.toMs)),
    ) &&
    Array.isArray(events) &&
    events.every(
      (event: unknown) =>
        isObject(event) &&
        (kinds as readonly unknown[]).includes(event.kind) &&
        (event.atMs === null || isFiniteNumber(event.atMs)) &&
        isRaisedOrAbsent(event.raised),
    ) &&
    isCount(value.scoreUs) &&
    isCount(value.scoreThem) &&
    (value.endedMs === null || isFiniteNumber(value.endedMs)) &&
    isCount(value.raisedUs) &&
    typeof value.closedAtEnd === "boolean" &&
    // Part N3: only on a match of the playing screen.
    isLiveScore(value)
  );
}

type Kept = CourtUnderWay & { owner?: number };

function isKept(value: unknown): value is Kept {
  const owner = (value as { owner?: unknown } | null)?.owner;
  return isBasketUnderWay(value) && (owner === undefined || typeof owner === "number");
}

const kept = keptList(COURT_MATCH_FILE, isKept);
/** A workout of the watch at its end, in front of the file (matchInFront.ts). */
const front = matchInFront<CourtUnderWay>();

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): CourtUnderWay {
  const { owner, ...match } = item;
  void owner;
  return match;
}

/** The match left under way (or ended and not saved yet); null when none. */
export function loadCourtMatch(): CourtUnderWay | null {
  const shown = front.load();
  if (shown !== null) {
    return shown;
  }
  // Another account's waits in the file, hidden, until it signs in again.
  const mine = kept.load().find(isMine);
  return mine === undefined ? null : withoutOwner(mine);
}

/** Keeps `match`, or with null forgets it; false when the phone refuses. */
export function saveCourtMatch(match: CourtUnderWay | null): boolean {
  if (front.takes(match)) {
    return true;
  }
  const others = kept.load().filter((one) => !isMine(one));
  if (match === null) {
    return kept.save(others);
  }
  const owner = currentOwner();
  return kept.save([...others, owner === null ? match : { ...match, owner }]);
}

/** Shows `match`, the match of a workout of the watch, in front of the one kept
 * here, which stays for the end of its own run. */
export function putCourtMatchInFront(match: CourtUnderWay): void {
  front.put(match);
}

/** Deletes the match of `owner` left on the phone: the account is deleted,
 * or its number is now somebody else's (account/phoneOwners.ts). */
export function forgetCourtMatchOf(owner: number): void {
  front.forgetOf(owner);
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
