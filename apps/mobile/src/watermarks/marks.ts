import type { LatLon } from "@shaperoute/shared-types";

import { POOR_FIX_M } from "../navigation/navigator";

/**
 * The places a person marks on the map during an outing (TASK-687, ADR-0497;
 * the user's choices of 2026-12-23). One module for whoever marks places:
 * canoe and paddle first, fishing (TASK-693) and «My spot» (TASK-695) after.
 * Each mark says whose it is (`sport`), and each sport sees and counts only
 * its own; what is only one sport's, as a catch, stays with that sport, tied
 * to the mark by its `id`.
 *
 * Pure functions on the whole list: `marksStore` keeps it on the phone. A
 * mark is a reminder of its owner's: it never changes a route, and nothing
 * here warns of a danger near.
 */
export type Mark = {
  /** Never another mark's, whatever the sport: what a sport ties to it. */
  id: string;
  /** Whose it is: the activity's name, or the feature's when no sport. */
  sport: string;
  point: LatLon;
  /** How far off the GPS may have been, in metres; null for a point chosen
   * on the map, or when the phone did not say. */
  accuracyM: number | null;
  /** When it was marked, in milliseconds. */
  atMs: number;
  /** What kind of place, among the kinds of `sport`; absent until chosen. */
  kind?: string;
  /** What its owner wrote about it; absent with nothing written. */
  note?: string;
};

/** A place to mark, before it has an id. */
export type NewMark = Pick<Mark, "sport" | "point" | "accuracyM" | "atMs" | "kind">;

/** Whose the marks of canoe and paddle are. */
export const PADDLE_MARKS = "paddling";

/** The most marks of canoe and paddle (the user's choice: «Sì, 200»). */
export const MAX_PADDLE_MARKS = 200;

/** The kinds of place on the water, in the order they are offered. */
export const PADDLE_KINDS = [
  "beach",
  "view",
  "swim",
  "stop",
  "danger",
  "other",
] as const;

export type PaddleKind = (typeof PADDLE_KINDS)[number];

/** The longest note, in characters. */
export const MARK_NOTE_MAX = 200;

/** The kind of a mark on the water: «other» until one is chosen, and for one
 * this version does not know. */
export function paddleKindOf(mark: Mark): PaddleKind {
  return PADDLE_KINDS.find((kind) => kind === mark.kind) ?? "other";
}

/** Whether the place is only roughly known: the GPS was poor by the
 * navigation's own measure. A point chosen on the map is where it was put. */
export function isApproximate(mark: Mark): boolean {
  return mark.accuracyM !== null && mark.accuracyM > POOR_FIX_M;
}

/** `text` as kept: on one line, without spaces at the ends, at most
 * MARK_NOTE_MAX characters. */
export function cleanNote(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, MARK_NOTE_MAX).trim();
}

/** The marks of `sport`, in the order they were made. */
export function marksOf(marks: readonly Mark[], sport: string): Mark[] {
  return marks.filter((mark) => mark.sport === sport);
}

/** An id no mark of `marks` has: the time, and a number after it for two
 * marks of the same instant. */
function freeId(marks: readonly Mark[], atMs: number): string {
  const taken = new Set(marks.map((mark) => mark.id));
  const base = `m${atMs}`;
  let id = base;
  for (let n = 2; taken.has(id); n += 1) {
    id = `${base}-${n}`;
  }
  return id;
}

/**
 * `marks` with `place` marked, and its mark. Null with `max` marks of that
 * sport already there: one has to be deleted first, none goes by itself.
 */
export function withMark(
  marks: readonly Mark[],
  place: NewMark,
  max: number,
): { marks: Mark[]; mark: Mark } | null {
  if (marksOf(marks, place.sport).length >= max) {
    return null;
  }
  const mark: Mark = { ...place, id: freeId(marks, place.atMs) };
  return { marks: [...marks, mark], mark };
}

/** `marks` with the kind or the note of the mark `id` changed; an empty note
 * takes the note away. */
export function withChange(
  marks: readonly Mark[],
  id: string,
  change: { kind?: string; note?: string },
): Mark[] {
  return marks.map((mark) => {
    if (mark.id !== id) {
      return mark;
    }
    const next: Mark = { ...mark };
    if (change.kind !== undefined) {
      next.kind = change.kind;
    }
    if (change.note !== undefined) {
      const note = cleanNote(change.note);
      if (note === "") {
        delete next.note;
      } else {
        next.note = note;
      }
    }
    return next;
  });
}

/** `marks` without the mark `id`. */
export function withoutMark(marks: readonly Mark[], id: string): Mark[] {
  return marks.filter((mark) => mark.id !== id);
}

function within(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= max;
}

function isPoint(value: unknown): value is LatLon {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    within(value[0], 90) &&
    within(value[1], 180)
  );
}

function isMark(value: unknown): value is Mark {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    typeof one.id === "string" &&
    one.id !== "" &&
    typeof one.sport === "string" &&
    one.sport !== "" &&
    isPoint(one.point) &&
    (one.accuracyM === null ||
      (within(one.accuracyM, Number.MAX_VALUE) && one.accuracyM >= 0)) &&
    within(one.atMs, Number.MAX_SAFE_INTEGER) &&
    (one.kind === undefined || typeof one.kind === "string") &&
    (one.note === undefined || typeof one.note === "string")
  );
}

/** What a kept file holds: every mark that reads, the rest left out, and of
 * two with one id the first. */
export function marksFrom(data: unknown): Mark[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const seen = new Set<string>();
  return data.filter(isMark).filter((mark) => {
    if (seen.has(mark.id)) {
      return false;
    }
    seen.add(mark.id);
    return true;
  });
}
