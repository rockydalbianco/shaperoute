import { ownedKept } from "../storage/ownedKept";
import { type LocalDay, weekOf } from "./localDay";

/**
 * The ticks of the shopping list (TASK-637), kept on the phone only, until
 * Monday (the user's choice, «Sì, fino a lunedì»): they are written with
 * the Monday of their week, and read in another week they are none. No
 * timer clears them. A change of the plan leaves a food's tick where it is.
 * Each account on the phone has its own (`ownedKept`), let go with the
 * account (`account/phoneOwners.ts`).
 */

export const SHOPPING_TICKS_FILE = "nutrition-shopping-ticks.json";

const ticksFile = ownedKept(SHOPPING_TICKS_FILE);

/** The Monday of the week `day` is in. */
export function mondayOf(day: LocalDay): LocalDay {
  return weekOf(day)[0];
}

/** The keys ticked in `data` when today is `today`: none from another week,
 * or when `data` does not read. */
export function ticksFrom(data: unknown, today: LocalDay): ReadonlySet<string> {
  if (typeof data !== "object" || data === null) {
    return new Set();
  }
  const raw = data as Record<string, unknown>;
  if (raw.week !== mondayOf(today) || !Array.isArray(raw.keys)) {
    return new Set();
  }
  return new Set(raw.keys.filter((key): key is string => typeof key === "string"));
}

/** What the file keeps for `ticked` in the week of `today`. */
export function ticksDocument(
  ticked: ReadonlySet<string>,
  today: LocalDay,
): { week: LocalDay; keys: string[] } {
  return { week: mondayOf(today), keys: [...ticked].sort() };
}

/** `ticked` with `key` ticked if it was not, and not if it was. */
export function toggled(ticked: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(ticked);
  if (!next.delete(key)) {
    next.add(key);
  }
  return next;
}

export function loadTicks(today: LocalDay): ReadonlySet<string> {
  return ticksFrom(ticksFile.load(), today);
}

/** Whether the phone kept them: a full phone refuses, and the ticks then
 * hold only while the list is open. */
export function saveTicks(ticked: ReadonlySet<string>, today: LocalDay): boolean {
  return ticksFile.save(ticksDocument(ticked, today));
}
