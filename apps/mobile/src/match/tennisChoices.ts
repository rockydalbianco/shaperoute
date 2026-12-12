import type { CourtFormat } from "@shaperoute/shared-types";

import { currentOwner } from "../account/currentOwner";
import { keptList } from "../storage/keptList";
import { PADEL_SIDES, type PadelSide, TENNIS_FORMATS } from "./tennisState";

/**
 * What the sheet before a match of tennis or padel chose last (TASK-552
 * part H2a, part 0 choice 1 bis): «Singles» or «Doubles» for tennis, the
 * side for padel, offered again the next time. Each account its own; a
 * choice left empty does not wipe the one remembered.
 */

export const TENNIS_CHOICES_FILE = "tennis-choices.json";

export type TennisChoices = { format: CourtFormat | null; side: PadelSide | null };

type Kept = TennisChoices & { owner?: number };

function isKept(value: unknown): value is Kept {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    (item.format === null ||
      (TENNIS_FORMATS as readonly unknown[]).includes(item.format)) &&
    (item.side === null || (PADEL_SIDES as readonly unknown[]).includes(item.side)) &&
    (item.owner === undefined || typeof item.owner === "number")
  );
}

const kept = keptList(TENNIS_CHOICES_FILE, isKept);

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

const NONE: TennisChoices = { format: null, side: null };

/** The choices remembered for the account signed in; none at first. */
export function loadTennisChoices(): TennisChoices {
  const mine = kept.load().find(isMine);
  return mine === undefined ? NONE : { format: mine.format, side: mine.side };
}

/** Remembers what was chosen; an empty choice keeps the one before. False
 * when the phone refuses: the match goes on all the same. */
export function rememberTennisChoices(chosen: TennisChoices): boolean {
  const before = loadTennisChoices();
  const next: TennisChoices = {
    format: chosen.format ?? before.format,
    side: chosen.side ?? before.side,
  };
  if (next.format === before.format && next.side === before.side) {
    return true;
  }
  const others = kept.load().filter((one) => !isMine(one));
  const owner = currentOwner();
  return kept.save([...others, owner === null ? next : { ...next, owner }]);
}

/** Lets go of the choices of `owner` (account/phoneOwners.ts). */
export function forgetTennisChoicesOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((one) => one.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
