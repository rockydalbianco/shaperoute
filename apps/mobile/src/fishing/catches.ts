import { cleanNote, type Mark, type NewMark } from "../watermarks/marks";
import { FISH, type Fish } from "./fish";

/**
 * The catches of who fishes (TASK-693, ADR-0501; the user's choices of
 * 2026-12-23 and 2026-12-25): what was caught and when. Where it was is
 * private and is not here: it is only in the mark `markId` of `watermarks/`,
 * so that a catch can be shown without its place by whoever has only the
 * catch.
 *
 * Pure functions on the whole list: `catchStore` keeps it on the phone. All
 * but the instant may be filled in later, or never.
 */
export type Catch = {
  /** Never another catch's. */
  id: string;
  /** When it was caught, in milliseconds. */
  atMs: number;
  /** The mark that has its place; null when the phone had no position. The
   * mark may be gone since: the catch stays, without a place (`markOf`). */
  markId: string | null;
  /** One of FISH, or a code of a later version: read it with `fishOf`. */
  fish?: string;
  /** The name written by hand, for a fish not among FISH. */
  otherFish?: string;
  /** In metres. */
  lengthM?: number;
  /** In kilograms. */
  weightKg?: number;
  bait?: string;
  /** True when released, false when kept; absent until said. */
  released?: boolean;
  /** The name of the lake: a text, never a position. */
  lake?: string;
};

/** What is changed of a catch: null, or an empty text, takes it away, and
 * what is absent stays as it was. */
export type CatchChange = {
  fish?: Fish | null;
  otherFish?: string;
  lengthM?: number | null;
  weightKg?: number | null;
  bait?: string;
  released?: boolean | null;
  lake?: string;
};

/** Where a catch was: what its mark takes. */
export type CatchPlace = Pick<NewMark, "point" | "accuracyM">;

/** Whose the marks of the catches are. */
export const FISHING_MARKS = "fishing";

/** The most catches, with a place or without (the user's choice: «Sì,
 * 1000»). */
export const MAX_CATCHES = 1000;

/** The fish of a catch; null until chosen, for one written by hand and for
 * one this version does not know. */
export function fishOf(one: Catch): Fish | null {
  return FISH.find((fish) => fish === one.fish) ?? null;
}

/** The mark with the place of a catch, among `marks` of fishing; null for a
 * catch without a place, or whose mark is gone. */
export function markOf(one: Catch, marks: readonly Mark[]): Mark | null {
  return (
    marks.find((mark) => mark.sport === FISHING_MARKS && mark.id === one.markId) ?? null
  );
}

/** Whether no other catch fits: one has to be deleted first, none goes by
 * itself. */
export function isFull(catches: readonly Catch[]): boolean {
  return catches.length >= MAX_CATCHES;
}

/** An id no catch of `catches` has: the time, and a number after it for two
 * catches of the same instant. */
function freeId(catches: readonly Catch[], atMs: number): string {
  const taken = new Set(catches.map((one) => one.id));
  const base = `c${atMs}`;
  let id = base;
  for (let n = 2; taken.has(id); n += 1) {
    id = `${base}-${n}`;
  }
  return id;
}

/** `catches` with one more, caught at `atMs` where the mark `markId` is, and
 * that catch. Null with MAX_CATCHES already there. */
export function withCatch(
  catches: readonly Catch[],
  atMs: number,
  markId: string | null,
): { catches: Catch[]; caught: Catch } | null {
  if (isFull(catches)) {
    return null;
  }
  const caught: Catch = { id: freeId(catches, atMs), atMs, markId };
  // A new mark may take the id of one that is gone: the catch that was tied
  // to that one must not get this place.
  const others = catches.map((one) =>
    markId !== null && one.markId === markId ? { ...one, markId: null } : one,
  );
  return { catches: [...others, caught], caught };
}

/** A length or a weight: a number above zero. */
function isMeasure(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/**
 * `catches` with what `change` says of the catch `id`. A fish is one of FISH
 * or a name written by hand, never both: the last one said stays. A length
 * or a weight that is not a number above zero changes nothing.
 */
export function withCatchChange(
  catches: readonly Catch[],
  id: string,
  change: CatchChange,
): Catch[] {
  return catches.map((one) => {
    if (one.id !== id) {
      return one;
    }
    const next: Catch = { ...one };
    if (change.fish === null) {
      delete next.fish;
    } else if (change.fish !== undefined) {
      next.fish = change.fish;
      delete next.otherFish;
    }
    for (const key of ["otherFish", "bait", "lake"] as const) {
      const written = change[key];
      if (written === undefined) {
        continue;
      }
      const text = cleanNote(written);
      if (text === "") {
        delete next[key];
        continue;
      }
      next[key] = text;
      if (key === "otherFish") {
        delete next.fish;
      }
    }
    for (const key of ["lengthM", "weightKg"] as const) {
      const measure = change[key];
      if (measure === null) {
        delete next[key];
      } else if (isMeasure(measure)) {
        next[key] = measure;
      }
    }
    if (change.released === null) {
      delete next.released;
    } else if (change.released !== undefined) {
      next.released = change.released;
    }
    return next;
  });
}

/** `catches` without the catch `id`. */
export function withoutCatch(catches: readonly Catch[], id: string): Catch[] {
  return catches.filter((one) => one.id !== id);
}

function isOptional(value: unknown, type: "string" | "boolean"): boolean {
  return value === undefined || typeof value === type;
}

function isCatch(value: unknown): value is Catch {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    typeof one.id === "string" &&
    one.id !== "" &&
    typeof one.atMs === "number" &&
    Number.isFinite(one.atMs) &&
    (one.markId === null || (typeof one.markId === "string" && one.markId !== "")) &&
    isOptional(one.fish, "string") &&
    isOptional(one.otherFish, "string") &&
    (one.lengthM === undefined || isMeasure(one.lengthM)) &&
    (one.weightKg === undefined || isMeasure(one.weightKg)) &&
    isOptional(one.bait, "string") &&
    isOptional(one.released, "boolean") &&
    isOptional(one.lake, "string")
  );
}

/** What a kept file holds: every catch that reads, the rest left out, and of
 * two with one id the first. */
export function catchesFrom(data: unknown): Catch[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const seen = new Set<string>();
  return data.filter(isCatch).filter((one) => {
    if (seen.has(one.id)) {
      return false;
    }
    seen.add(one.id);
    return true;
  });
}
