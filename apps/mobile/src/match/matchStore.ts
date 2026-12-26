import {
  MATCH_EVENT_KINDS,
  MATCH_HEAT_COLUMNS,
  MATCH_HEAT_ROWS,
  MATCH_SPORTS,
  PITCH_SOURCES,
} from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { keptList } from "../storage/keptList";
import { matchInFront } from "./matchInFront";
import type { MatchUnderWay } from "./matchState";
import { isLiveScore, isRaisedOrAbsent } from "./play/liveScore";

/**
 * The match under way, in a file of the app's documents (TASK-552 part B3),
 * as a swim in a pool (pool/poolStore.ts): an app closed in the middle, or
 * killed by the phone, opens on it again, with its halves and its taps. At
 * «Save» the run takes it (activities/activitiesDoor.ts). A list of none or
 * one, with the account it belongs to (TASK-507).
 */

export const MATCH_FILE = "match.json";

/** A pitch kept with the match (part B5b): absent or null in one kept
 * before, or without a pitch. */
function isPitchOrNone(value: unknown): boolean {
  if (value === undefined || value === null) {
    return true;
  }
  if (!isObject(value) || !Array.isArray(value.corners)) {
    return false;
  }
  return (
    value.corners.length === 4 &&
    value.corners.every(
      (corner: unknown) =>
        Array.isArray(corner) && corner.length === 2 && corner.every(isFiniteNumber),
    ) &&
    (PITCH_SOURCES as readonly unknown[]).includes(value.source)
  );
}

/** The heat map kept with the match (part B5e): absent or null in one
 * kept before, or without a pitch; else a number of seconds per zone. */
function isHeatOrNone(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (Array.isArray(value) &&
      value.length === MATCH_HEAT_COLUMNS * MATCH_HEAT_ROWS &&
      value.every(isFiniteNumber))
  );
}

function isNameOrNull(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isMatchUnderWay(value: unknown): value is MatchUnderWay {
  if (!isObject(value) || !isObject(value.setup)) {
    return false;
  }
  const { setup, halves, events } = value;
  return (
    (MATCH_SPORTS as readonly unknown[]).includes(value.sport) &&
    isFiniteNumber(value.startedMs) &&
    typeof value.set === "boolean" &&
    isNameOrNull(setup.format) &&
    isNameOrNull(setup.team) &&
    isNameOrNull(setup.opponent) &&
    isNameOrNull(setup.position) &&
    Array.isArray(halves) &&
    halves.every(
      (half: unknown) =>
        isObject(half) &&
        isFiniteNumber(half.fromMs) &&
        (half.toMs === null || isFiniteNumber(half.toMs)),
    ) &&
    Array.isArray(events) &&
    events.every(
      (event: unknown) =>
        isObject(event) &&
        (MATCH_EVENT_KINDS as readonly unknown[]).includes(event.kind) &&
        (event.atMs === null || isFiniteNumber(event.atMs)) &&
        isRaisedOrAbsent(event.raised),
    ) &&
    isFiniteNumber(value.scoreUs) &&
    isFiniteNumber(value.scoreThem) &&
    (value.endedMs === null || isFiniteNumber(value.endedMs)) &&
    isPitchOrNone(value.pitch) &&
    isHeatOrNone(value.heat) &&
    // Part B7: absent in a match kept before.
    (value.raisedUs === undefined ||
      (isFiniteNumber(value.raisedUs) && value.raisedUs >= 0)) &&
    (value.closedAtEnd === undefined || typeof value.closedAtEnd === "boolean") &&
    // Part N2: only on a match of the playing screen.
    isLiveScore(value)
  );
}

type Kept = MatchUnderWay & { owner?: number };

function isKept(value: unknown): value is Kept {
  const owner = (value as { owner?: unknown } | null)?.owner;
  return isMatchUnderWay(value) && (owner === undefined || typeof owner === "number");
}

const kept = keptList(MATCH_FILE, isKept);
/** A workout of the watch at its end, in front of the file (matchInFront.ts). */
const front = matchInFront<MatchUnderWay>();

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): MatchUnderWay {
  const { owner, ...match } = item;
  void owner;
  return match;
}

/** The match left under way (or ended and not saved yet); null when none. */
export function loadMatch(): MatchUnderWay | null {
  const shown = front.load();
  if (shown !== null) {
    return shown;
  }
  // Another account's waits in the file, hidden, until it signs in again.
  const mine = kept.load().find(isMine);
  return mine === undefined ? null : withoutOwner(mine);
}

/** Keeps `match`, or with null forgets it; false when the phone refuses. */
export function saveMatch(match: MatchUnderWay | null): boolean {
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
export function putMatchInFront(match: MatchUnderWay): void {
  front.put(match);
}

/** Deletes the match of `owner` left on the phone: the account is deleted,
 * or its number is now somebody else's (account/phoneOwners.ts). */
export function forgetMatchOf(owner: number): void {
  front.forgetOf(owner);
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
