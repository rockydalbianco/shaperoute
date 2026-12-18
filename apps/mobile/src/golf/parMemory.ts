import {
  GOLF_HOLES_MAX,
  GOLF_OSM_ID_PATTERN,
  GOLF_PAR_MAX,
  GOLF_PAR_MIN,
} from "@shaperoute/shared-types/src/golf";

import { keptList } from "../storage/keptList";

/**
 * The pars remembered (TASK-552 part C3, ADR-0436): when OpenStreetMap has
 * no par for a hole, the player sets it by hand once, and the next round on
 * the same course finds it. Kept by account and by course (its OSM id); a
 * round with no course found remembers nothing. At most `PAR_COURSES_MAX`
 * courses an account, the one played longest ago leaving first.
 */

export const PAR_MEMORY_FILE = "golf-pars.json";
export const PAR_COURSES_MAX = 30;

type Remembered = {
  owner: number;
  course: string;
  /** Hole number → par. */
  pars: Record<string, number>;
};

function isPar(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= GOLF_PAR_MIN &&
    value <= GOLF_PAR_MAX
  );
}

function isHole(key: string): boolean {
  const number = Number(key);
  return Number.isInteger(number) && number >= 1 && number <= GOLF_HOLES_MAX;
}

function isRemembered(value: unknown): value is Remembered {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const pars = item.pars;
  return (
    typeof item.owner === "number" &&
    typeof item.course === "string" &&
    typeof pars === "object" &&
    pars !== null &&
    Object.entries(pars).every(([hole, par]) => isHole(hole) && isPar(par))
  );
}

const kept = keptList(PAR_MEMORY_FILE, isRemembered);

/** The pars `owner` set on `course`, hole number → par; none for none. */
export function rememberedPars(
  owner: number,
  course: string | null,
): Record<number, number> {
  if (course === null) {
    return {};
  }
  const found = kept
    .load()
    .find((item) => item.owner === owner && item.course === course);
  const pars: Record<number, number> = {};
  for (const [hole, par] of Object.entries(found?.pars ?? {})) {
    pars[Number(hole)] = par;
  }
  return pars;
}

/** Remembers `pars` of `course` for `owner`, with those remembered before
 * (a par set now wins); false when the phone refuses. */
export function rememberPars(
  owner: number,
  course: string | null,
  pars: Readonly<Record<number, number>>,
): boolean {
  if (course === null || !GOLF_OSM_ID_PATTERN.test(course)) {
    return false;
  }
  const list = kept.load();
  const before = list.find((item) => item.owner === owner && item.course === course);
  const merged: Record<string, number> = { ...(before?.pars ?? {}) };
  for (const [hole, par] of Object.entries(pars)) {
    if (isHole(hole) && isPar(par)) {
      merged[hole] = par;
    }
  }
  const others = list.filter((item) => item !== before);
  const mine = others.filter((item) => item.owner === owner);
  const gone = new Set(mine.slice(0, Math.max(0, mine.length + 1 - PAR_COURSES_MAX)));
  return kept.save([
    ...others.filter((item) => !gone.has(item)),
    { owner, course, pars: merged },
  ]);
}

/** Lets go of the pars `owner` remembered (account/phoneOwners.ts). */
export function forgetParsOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
