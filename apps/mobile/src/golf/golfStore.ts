import { GOLF_HOLE_COUNTS } from "@shaperoute/shared-types/src/golf";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { matchInFront } from "../match/matchInFront";
import { keptList } from "../storage/keptList";
import type { GolfUnderWay } from "./golfState";

/**
 * The round of golf under way (TASK-552 part C3, ADR-0436), in a file of
 * the app's documents, as a court match (match/courtStore.ts): an app
 * closed in the middle, or killed by the phone, opens on it again, with its
 * holes and its taps. At «Save» the run takes it (golfOut.ts). A list of
 * none or one, with the account it belongs to (TASK-507).
 */

export const GOLF_ROUND_FILE = "golf-round.json";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const isCount = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";

export function isGolfUnderWay(value: unknown): value is GolfUnderWay {
  if (!isObject(value) || !isObject(value.course)) {
    return false;
  }
  const { holes, taps, course } = value;
  return (
    value.sport === "golf" &&
    isFiniteNumber(value.startedMs) &&
    (value.endedMs === null || isFiniteNumber(value.endedMs)) &&
    (GOLF_HOLE_COUNTS as readonly unknown[]).includes(value.holesCount) &&
    isTextOrNull(course.osm) &&
    isTextOrNull(course.name) &&
    isCount(value.current) &&
    (value.current as number) >= 1 &&
    (value.current as number) <= (value.holesCount as number) &&
    Array.isArray(holes) &&
    holes.length === value.holesCount &&
    holes.every(
      (hole: unknown, index: number) =>
        isObject(hole) &&
        hole.number === index + 1 &&
        (hole.par === null || isCount(hole.par)) &&
        isCount(hole.strokes) &&
        isCount(hole.putts) &&
        (hole.fairwayHit === null || typeof hole.fairwayHit === "boolean"),
    ) &&
    Array.isArray(taps) &&
    taps.every(
      (tap: unknown) =>
        isObject(tap) &&
        isCount(tap.hole) &&
        (tap.kind === "stroke" ||
          tap.kind === "putt" ||
          (tap.kind === "fairway" &&
            (tap.was === null || typeof tap.was === "boolean"))),
    )
  );
}

type Kept = GolfUnderWay & { owner?: number };

function isKept(value: unknown): value is Kept {
  const owner = (value as { owner?: unknown } | null)?.owner;
  return isGolfUnderWay(value) && (owner === undefined || typeof owner === "number");
}

const kept = keptList(GOLF_ROUND_FILE, isKept);
/** A workout of the watch at its end, in front of the file (matchInFront.ts). */
const front = matchInFront<GolfUnderWay>();

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): GolfUnderWay {
  const { owner, ...round } = item;
  void owner;
  return round;
}

/** The round left under way (or ended and not saved yet); null when none. */
export function loadGolfRound(): GolfUnderWay | null {
  const shown = front.load();
  if (shown !== null) {
    return shown;
  }
  // Another account's waits in the file, hidden, until it signs in again.
  const mine = kept.load().find(isMine);
  return mine === undefined ? null : withoutOwner(mine);
}

/** Keeps `round`, or with null forgets it; false when the phone refuses. */
export function saveGolfRound(round: GolfUnderWay | null): boolean {
  if (front.takes(round)) {
    return true;
  }
  const others = kept.load().filter((one) => !isMine(one));
  if (round === null) {
    return kept.save(others);
  }
  const owner = currentOwner();
  return kept.save([...others, owner === null ? round : { ...round, owner }]);
}

/** Shows `round`, the round of a workout of the watch, in front of the one kept
 * here, which stays for the end of its own run. */
export function putGolfRoundInFront(round: GolfUnderWay): void {
  front.put(round);
}

/** Deletes the round of `owner` left on the phone (account/phoneOwners.ts). */
export function forgetGolfRoundOf(owner: number): void {
  front.forgetOf(owner);
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
