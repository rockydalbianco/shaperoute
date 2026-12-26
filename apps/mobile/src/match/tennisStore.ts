import { COURT_RULES } from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { keptList } from "../storage/keptList";
import { matchInFront } from "./matchInFront";
import { isTennisSport, type TennisUnderWay } from "./tennisState";

/**
 * The match of tennis or padel under way, in a file of the app's documents
 * (TASK-552 part H2a), as basketball's (courtStore.ts), in a file of its
 * own: an app closed in the middle, or killed by the phone, opens on it
 * again, with its sets and its taps. At «Save» the run takes it
 * (tennisOut.ts). A list of none or one, with the account it belongs to
 * (TASK-507).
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
/** A workout of the watch at its end, in front of the file (matchInFront.ts). */
const front = matchInFront<TennisUnderWay>();

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): TennisUnderWay {
  const { owner, ...match } = item;
  void owner;
  return match;
}

/** The match left under way (or ended and not saved yet); null when none. */
export function loadTennisMatch(): TennisUnderWay | null {
  const shown = front.load();
  if (shown !== null) {
    return shown;
  }
  // Another account's waits in the file, hidden, until it signs in again.
  const mine = kept.load().find(isMine);
  return mine === undefined ? null : withoutOwner(mine);
}

/** Keeps `match`, or with null forgets it; false when the phone refuses. */
export function saveTennisMatch(match: TennisUnderWay | null): boolean {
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
export function putTennisMatchInFront(match: TennisUnderWay): void {
  front.put(match);
}

/** Deletes the match of `owner` left on the phone: the account is deleted,
 * or its number is now somebody else's (account/phoneOwners.ts). */
export function forgetTennisMatchOf(owner: number): void {
  front.forgetOf(owner);
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
