import type { KeptValue } from "../storage/keptValue";
import { ownedKept } from "../storage/ownedKept";
import type { Feeling } from "./readinessScore";

/**
 * «How do you feel?» (TASK-603 part B1, ADR-0470; the user's choice of
 * 2026-12-09: asked in the morning, optional): the face of today, kept on
 * this phone in a file of the account signed in, as the body and the heart
 * are (`ownedKept`, TASK-507). One face, with its day: a face of another
 * day reads as no answer, so the file never holds more than one morning.
 * Nothing goes to the server.
 */

export const FEELING_FILE = "readiness-feeling.json";

/** The phone's calendar day, YYYY-MM-DD. */
export function dayKey(today: Date): string {
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function isFeeling(value: unknown): value is Feeling {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

/** Today's face from what the file holds; null for none, another day's,
 * or anything that does not read. */
export function feelingOf(data: unknown, today: Date): Feeling | null {
  if (typeof data !== "object" || data === null) return null;
  const { day, feeling } = data as { day?: unknown; feeling?: unknown };
  return day === dayKey(today) && isFeeling(feeling) ? feeling : null;
}

export type FeelingStore = {
  load(today: Date): Feeling | null;
  /** Keeps today's face; null takes it back. False when the phone refuses. */
  keep(today: Date, feeling: Feeling | null): boolean;
};

export function feelingStore(kept: () => KeptValue): FeelingStore {
  return {
    load: (today) => feelingOf(kept().load(), today),
    keep: (today, feeling) =>
      kept().save(feeling === null ? null : { day: dayKey(today), feeling }),
  };
}

let file: KeptValue | null = null;

/** The store of the account signed in, made the first time it is used. */
export const phoneFeeling: FeelingStore = feelingStore(() => {
  file ??= ownedKept(FEELING_FILE);
  return file;
});
