import { COURT_RULES } from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { keptList } from "../storage/keptList";
import { basketBelongsToRun, type BasketUnderWay } from "./basketState";
import { waitingAfter } from "./matchWaiting";
import { isLiveScore, isRaisedOrAbsent } from "./play/liveScore";
import { untouchedBasket } from "./untouched";

/**
 * The court match under way, in a file of the app's documents (TASK-552
 * part D2a), as a football match (matchStore.ts), in a file of its own: an
 * app closed in the middle, or killed by the phone, opens on it again, with
 * its quarters and its taps. At «Save» the run takes it
 * (activities/activitiesDoor.ts). A list, as football's (matchStore.ts).
 * Basketball today; tennis and padel with part H2.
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

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): CourtUnderWay {
  const { owner, ...match } = item;
  void owner;
  return match;
}

/** The match left under way (or ended and not saved yet); with `of`, the
 * first it says yes to, one that waits after it too. Null when none. */
export function loadCourtMatch(
  of: (match: CourtUnderWay) => boolean = () => true,
): CourtUnderWay | null {
  // Another account's waits in the file, hidden, until it signs in again.
  return kept.load().filter(isMine).map(withoutOwner).find(of) ?? null;
}

/** Keeps `match` as the one under way, or with null forgets that one; false
 * when the phone refuses. The match of a run of the phone not saved yet is
 * never written over by another: it waits after it (matchWaiting.ts). */
export function saveCourtMatch(match: CourtUnderWay | null): boolean {
  const list = kept.load();
  const mine = list.filter(isMine);
  const others = list.filter((one) => !isMine(one));
  if (match === null) {
    return kept.save([...others, ...mine.slice(1)]);
  }
  const owner = currentOwner();
  return kept.save([
    ...others,
    owner === null ? match : { ...match, owner },
    ...waitingAfter(match, mine, untouchedBasket, basketBelongsToRun),
  ]);
}

/** Deletes the match of `owner` left on the phone: the account is deleted,
 * or its number is now somebody else's (account/phoneOwners.ts). */
export function forgetCourtMatchOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
