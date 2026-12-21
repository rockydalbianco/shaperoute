import { useCallback, useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import type { SkiDaySent } from "../api/skiDays";
import { ownedKept } from "../storage/ownedKept";

/**
 * The rating and the après-ski of a day of skiing (TASK-549 part E,
 * ADR-0433; the user's «Solo sul telefono», question 7): only on this
 * phone, in a file of the account signed in (TASK-566, the user's choice
 * «Sì, per account»: another account on the same phone sees none of them,
 * and its shares go with its own token). Nothing here goes to the server
 * and nobody else sees it; a new phone starts without. A day is found by its key, the one the phone gives its run
 * (`activityKey`), the same as GET /me/ski-days. No drinks: taken away
 * by the user on 2026-12-04, for privacy.
 *
 * A day's notes go to our server only when the skier turns on «Share rating
 * and après-ski» on it (part G, the user's choice of 2026-12-04: off by
 * default), for the evenings' leaderboard; turned off, the server forgets
 * them. The file says what the server still has to hear of each day
 * (`sharing`), so that a day still on its way, or a connection that fails,
 * is sent again later (`sendShares`).
 */

export const DAY_NOTES_FILE = "ski-notes.json";

export const MAX_RATING = 5;

/** What the server has to hear of a day: «put», its notes, shared; «sent»,
 * nothing, it has them; «delete», to forget them. Absent: never shared. */
export type Sharing = "put" | "sent" | "delete";

const SHARINGS: readonly string[] = ["put", "sent", "delete"];

export type DayNotes = {
  /** 1 to MAX_RATING; null without. */
  rating: number | null;
  /** Null: not said. */
  apres: boolean | null;
  /** Absent: on this phone only. */
  sharing?: Sharing;
};

export const NO_NOTES: DayNotes = { rating: null, apres: null };

type Kept = Record<string, DayNotes>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function ratingOf(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_RATING
    ? value
    : null;
}

/** What a file's entry says, or nothing worth keeping. */
export function notesOf(value: unknown): DayNotes | null {
  if (!isObject(value)) {
    return null;
  }
  const notes: DayNotes = {
    rating: ratingOf(value.rating),
    apres: typeof value.apres === "boolean" ? value.apres : null,
  };
  const sharing =
    typeof value.sharing === "string" && SHARINGS.includes(value.sharing)
      ? (value.sharing as Sharing)
      : null;
  if (sharing === "delete" || (sharing !== null && !isEmpty(notes))) {
    notes.sharing = sharing;
  }
  // A day with nothing said stays only while the server has to forget it.
  return isEmpty(notes) && notes.sharing === undefined ? null : notes;
}

/** The skier chose to share the day's notes. */
export function isShared(notes: DayNotes): boolean {
  return notes.sharing === "put" || notes.sharing === "sent";
}

/** Nothing said of the day. */
export function isEmpty(notes: DayNotes): boolean {
  return notes.rating === null && notes.apres === null;
}

/** The file of the account signed in, written through a copy beside it
 * (TASK-566): a write cut short leaves the notes of before. */
const notesFile = ownedKept(DAY_NOTES_FILE);

let cache: Kept | null = null;

function read(): Kept {
  if (cache !== null) {
    return cache;
  }
  const kept: Kept = {};
  // Neither the file nor its copy read: an empty one.
  const data = notesFile.load();
  if (isObject(data)) {
    for (const [key, value] of Object.entries(data)) {
      const notes = notesOf(value);
      if (notes !== null) {
        kept[key] = notes;
      }
    }
  }
  cache = kept;
  return kept;
}

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none (TASK-566): its own notes, and what
// came of the last sends was the other account's.
onOwnerChange(() => {
  cache = null;
  lastSent.clear();
  notify();
});

function write(kept: Kept): void {
  cache = kept;
  // Refused, the phone keeps them until the app closes.
  notesFile.save(kept);
  notify();
}

/** The notes of the day `key`, or none. */
export function loadNotes(key: string): DayNotes {
  return read()[key] ?? NO_NOTES;
}

function keep(key: string, notes: DayNotes): void {
  const { [key]: _gone, ...others } = read();
  const kept = notesOf(notes);
  write(kept === null ? others : { ...others, [key]: kept });
}

const sameNotes = (one: DayNotes, other: DayNotes) =>
  one.rating === other.rating && one.apres === other.apres;

/** Keeps the notes of `key`; a day with nothing said leaves the file. A
 * shared day changed is sent again, or forgotten by the server when nothing
 * is said of it any more. */
export function saveNotes(key: string, notes: DayNotes): void {
  const before = loadNotes(key);
  let { sharing } = before;
  if (isShared(before) && !sameNotes(before, notes)) {
    sharing = isEmpty(notes) ? "delete" : "put";
  }
  keep(key, { rating: notes.rating, apres: notes.apres, sharing });
}

/** «Share rating and après-ski» on the day `key`, on or off. On, with
 * nothing said, waits: there is nothing to share. */
export function shareNotes(key: string, on: boolean): void {
  const notes = loadNotes(key);
  if (on === isShared(notes)) {
    return;
  }
  keep(key, {
    ...notes,
    sharing: on ? "put" : notes.sharing === undefined ? undefined : "delete",
  });
}

/** How the server is told: each says what came of it (skiDays.ts). */
export type ShareSenders = {
  share: (
    key: string,
    notes: { rating: number | null; apres: boolean | null },
  ) => Promise<SkiDaySent>;
  unshare: (key: string) => Promise<SkiDaySent>;
};

/** The days the server has to hear of, the first said first. */
export function waitingShares(): string[] {
  return Object.entries(read())
    .filter(([, notes]) => notes.sharing === "put" || notes.sharing === "delete")
    .map(([key]) => key);
}

let sending = false;
let sendAgain = false;
/** What came of the last send of each day, as the page shows it. */
const lastSent = new Map<string, SkiDaySent>();

/** What came of the last send of the day `key`; null before one. */
export function lastShareOf(key: string): SkiDaySent | null {
  return lastSent.get(key) ?? null;
}

/**
 * Tells the server what it has to hear of the days waiting, of `only` if
 * given (the days the API has: a day never saved is not asked for again
 * and again). A day the API does not have yet, or without a connection,
 * waits for the next send; one refused for good is shared no more. A day
 * changed while its send was on its way is sent again.
 */
export async function sendShares(
  senders: ShareSenders,
  only?: ReadonlySet<string>,
): Promise<void> {
  if (sending) {
    sendAgain = true;
    return;
  }
  sending = true;
  try {
    do {
      sendAgain = false;
      for (const key of waitingShares()) {
        if (only !== undefined && !only.has(key)) {
          continue;
        }
        const notes = loadNotes(key);
        const sharing = notes.sharing;
        const result =
          sharing === "put"
            ? await senders.share(key, { rating: notes.rating, apres: notes.apres })
            : await senders.unshare(key);
        lastSent.set(key, result);
        const now = loadNotes(key);
        if (result === "later" || now.sharing !== sharing || !sameNotes(now, notes)) {
          if (result !== "later") {
            sendAgain = true;
          }
          notify();
          continue;
        }
        keep(key, {
          ...now,
          sharing: result === "sent" && sharing === "put" ? "sent" : undefined,
        });
      }
    } while (sendAgain);
  } finally {
    sending = false;
  }
}

/** The same star twice takes it away. */
export function rate(notes: DayNotes, stars: number): DayNotes {
  return { ...notes, rating: notes.rating === stars ? null : ratingOf(stars) };
}

/** Of the days `keys`, as the season shows them. */
export type SeasonNotes = {
  /** Null without a day rated. */
  average: number | null;
  /** The key of the best day: the highest rating, the latest of them
   * (keys come the latest first). */
  bestKey: string | null;
  bestRating: number | null;
  evenings: number;
};

export function seasonNotesOf(keys: readonly string[]): SeasonNotes {
  const kept = read();
  let sum = 0;
  let rated = 0;
  let best: { key: string; rating: number } | null = null;
  let evenings = 0;
  for (const key of keys) {
    const notes = kept[key];
    if (notes === undefined) {
      continue;
    }
    if (notes.rating !== null) {
      sum += notes.rating;
      rated += 1;
      if (best === null || notes.rating > best.rating) {
        best = { key, rating: notes.rating };
      }
    }
    if (notes.apres === true) {
      evenings += 1;
    }
  }
  return {
    average: rated === 0 ? null : sum / rated,
    bestKey: best?.key ?? null,
    bestRating: best?.rating ?? null,
    evenings,
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The notes of `key` and how to change them; again on every change. */
export function useDayNotes(key: string): [DayNotes, (notes: DayNotes) => void] {
  const notes = useSyncExternalStore(subscribe, () => loadNotes(key));
  const change = useCallback((next: DayNotes) => saveNotes(key, next), [key]);
  return [notes, change];
}

/** Every change, as a number that grows: a page counts again on it. */
let version = 0;
listeners.add(() => {
  version += 1;
});

export function useNotesVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** For the tests: forgets what was read, as a new start of the app. */
export function forgetNotes(): void {
  cache = null;
  lastSent.clear();
  sending = false;
  sendAgain = false;
}
