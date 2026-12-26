import { COURT_RULES } from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { keptList } from "../storage/keptList";
import { waitingAfter } from "./matchWaiting";
import { isTennisSport, tennisBelongsToRun, type TennisUnderWay } from "./tennisState";
import { untouchedTennis } from "./untouched";

/**
 * The match of tennis or padel under way, in a file of the app's documents
 * (TASK-552 part H2a), as basketball's (courtStore.ts), in a file of its
 * own: an app closed in the middle, or killed by the phone, opens on it
 * again, with its sets and its taps. At «Save» the run takes it
 * (tennisOut.ts). A list, as football's (matchStore.ts).
 */

export const TENNIS_MATCH_FILE = "tennis-match.json";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNameOrNull(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function isCount(value: unknown): boolean {
  return isFiniteNumber(value) && value >= 0;
}

function isTimeOrNull(value: unknown): boolean {
  return value === null || isFiniteNumber(value);
}

/** The points of a game (part N): absent at 0-0, and in every match kept by
 * an app that counted games alone. */
function isPointsOrAbsent(value: unknown): boolean {
  return (
    value === undefined || (isObject(value) && isCount(value.us) && isCount(value.them))
  );
}

function isStep(value: unknown): boolean {
  if (!isObject(value)) {
    return false;
  }
  if (value.kind === "tap") {
    return true;
  }
  if (value.side !== "us" && value.side !== "them") {
    return false;
  }
  return (
    value.kind === "point" ||
    (value.kind === "game" &&
      typeof value.closed === "boolean" &&
      isPointsOrAbsent(value.points))
  );
}

export function isTennisUnderWay(value: unknown): value is TennisUnderWay {
  if (!isObject(value) || !isObject(value.setup)) {
    return false;
  }
  const { setup, sets, events, steps } = value;
  const kinds: readonly unknown[] = COURT_RULES.tennis.kinds;
  return (
    isTennisSport(value.sport) &&
    isFiniteNumber(value.startedMs) &&
    typeof value.set === "boolean" &&
    (setup.format === null ||
      (COURT_RULES.tennis.formats as readonly unknown[]).includes(setup.format)) &&
    (setup.side === null ||
      (COURT_RULES.padel.positions as readonly unknown[]).includes(setup.side)) &&
    isNameOrNull(setup.team) &&
    isNameOrNull(setup.opponent) &&
    Array.isArray(sets) &&
    sets.every(
      (one: unknown) =>
        isObject(one) &&
        isTimeOrNull(one.fromMs) &&
        isTimeOrNull(one.toMs) &&
        isCount(one.us) &&
        isCount(one.them),
    ) &&
    Array.isArray(events) &&
    events.every(
      (event: unknown) =>
        isObject(event) && kinds.includes(event.kind) && isTimeOrNull(event.atMs),
    ) &&
    Array.isArray(steps) &&
    steps.every(isStep) &&
    isPointsOrAbsent(value.points) &&
    isTimeOrNull(value.endedMs) &&
    typeof value.closedAtEnd === "boolean"
  );
}

type Kept = TennisUnderWay & { owner?: number };

function isKept(value: unknown): value is Kept {
  const owner = (value as { owner?: unknown } | null)?.owner;
  return isTennisUnderWay(value) && (owner === undefined || typeof owner === "number");
}

const kept = keptList(TENNIS_MATCH_FILE, isKept);

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): TennisUnderWay {
  const { owner, ...match } = item;
  void owner;
  return match;
}

/** The match left under way (or ended and not saved yet); with `of`, the
 * first it says yes to, one that waits after it too. Null when none. */
export function loadTennisMatch(
  of: (match: TennisUnderWay) => boolean = () => true,
): TennisUnderWay | null {
  // Another account's waits in the file, hidden, until it signs in again.
  return kept.load().filter(isMine).map(withoutOwner).find(of) ?? null;
}

/** Keeps `match` as the one under way, or with null forgets that one; false
 * when the phone refuses. The match of a run of the phone not saved yet is
 * never written over by another: it waits after it (matchWaiting.ts). */
export function saveTennisMatch(match: TennisUnderWay | null): boolean {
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
    ...waitingAfter(match, mine, untouchedTennis, tennisBelongsToRun),
  ]);
}

/** Deletes the match of `owner` left on the phone: the account is deleted,
 * or its number is now somebody else's (account/phoneOwners.ts). */
export function forgetTennisMatchOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
