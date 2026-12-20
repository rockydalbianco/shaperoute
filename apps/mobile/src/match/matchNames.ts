import { currentOwner } from "../account/currentOwner";
import { keptList } from "../storage/keptList";
import { cleanName } from "./matchState";

/**
 * The teams and opponents already written (TASK-552 part B3, part 0 choice
 * 6): offered again before the next whistle, the last used first. Free
 * text until the team becomes a group (part E). Each account its own.
 */

export const MATCH_NAMES_FILE = "match-names.json";
/** As many as fit two rows of choices. */
export const NAMES_SHOWN = 6;
/** Kept for each side. */
const NAMES_KEPT = 20;

export type NameSide = "team" | "opponent";

type KeptName = { side: NameSide; name: string; owner?: number };

function isKeptName(value: unknown): value is KeptName {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    (item.side === "team" || item.side === "opponent") &&
    typeof item.name === "string" &&
    (item.owner === undefined || typeof item.owner === "number")
  );
}

const kept = keptList(MATCH_NAMES_FILE, isKeptName);

function isMine(item: KeptName): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function same(a: string, b: string): boolean {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

/** The names of `side`, the last used first. */
export function namesOf(side: NameSide): string[] {
  return kept
    .load()
    .filter((item) => item.side === side && isMine(item))
    .map((item) => item.name)
    .reverse()
    .slice(0, NAMES_SHOWN);
}

/** Remembers the names written for a match, each at the head of its side;
 * the same name in other capitals is one. */
export function rememberNames(team: string | null, opponent: string | null): boolean {
  const owner = currentOwner();
  let list = kept.load();
  for (const [side, raw] of [
    ["team", team],
    ["opponent", opponent],
  ] as const) {
    const name = cleanName(raw);
    if (name === null) {
      continue;
    }
    list = list.filter(
      (item) => !(item.side === side && isMine(item) && same(item.name, name)),
    );
    list.push(owner === null ? { side, name } : { side, name, owner });
    const mine = list.filter((item) => item.side === side && isMine(item));
    if (mine.length > NAMES_KEPT) {
      const oldest = mine[0];
      list = list.filter((item) => item !== oldest);
    }
  }
  return kept.save(list);
}

/** Forgets the names of `owner` (account/phoneOwners.ts). */
export function forgetNamesOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
