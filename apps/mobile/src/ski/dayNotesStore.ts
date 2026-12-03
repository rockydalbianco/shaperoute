import { File, Paths } from "expo-file-system";
import { useCallback, useSyncExternalStore } from "react";

/**
 * The rating and the après-ski of a day of skiing (TASK-549 part E,
 * ADR-0433; the user's «Solo sul telefono», question 7): only on this
 * phone, in one file of the app's documents, as the diary of «Nutrition». Nothing
 * here goes to the server and nobody else sees it; a new phone starts
 * without. A day is found by its key, the one the phone gives its run
 * (`activityKey`), the same as GET /me/ski-days. No drinks: taken away
 * by the user on 2026-12-04, for privacy.
 */

export const DAY_NOTES_FILE = "ski-notes.json";

export const MAX_RATING = 5;

export type DayNotes = {
  /** 1 to MAX_RATING; null without. */
  rating: number | null;
  /** Null: not said. */
  apres: boolean | null;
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
  return isEmpty(notes) ? null : notes;
}

/** Nothing said of the day. */
export function isEmpty(notes: DayNotes): boolean {
  return notes.rating === null && notes.apres === null;
}

let cache: Kept | null = null;

function read(): Kept {
  if (cache !== null) {
    return cache;
  }
  const kept: Kept = {};
  try {
    const file = new File(Paths.document, DAY_NOTES_FILE);
    if (file.exists) {
      const data: unknown = JSON.parse(file.textSync());
      if (isObject(data)) {
        for (const [key, value] of Object.entries(data)) {
          const notes = notesOf(value);
          if (notes !== null) {
            kept[key] = notes;
          }
        }
      }
    }
  } catch {
    // A file that cannot be read is an empty one.
  }
  cache = kept;
  return kept;
}

const listeners = new Set<() => void>();

function write(kept: Kept): void {
  cache = kept;
  try {
    const file = new File(Paths.document, DAY_NOTES_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify(kept));
  } catch {
    // The phone keeps them until the app closes.
  }
  for (const listener of listeners) {
    listener();
  }
}

/** The notes of the day `key`, or none. */
export function loadNotes(key: string): DayNotes {
  return read()[key] ?? NO_NOTES;
}

/** Keeps the notes of `key`; a day with nothing said leaves the file. */
export function saveNotes(key: string, notes: DayNotes): void {
  const { [key]: _gone, ...others } = read();
  const kept = notesOf(notes);
  write(kept === null ? others : { ...others, [key]: kept });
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
}
