import { File, Paths } from "expo-file-system";
import { useCallback, useSyncExternalStore } from "react";

import { tLater } from "../i18n";

/**
 * The rating and the après-ski of a day of skiing (TASK-549 part E,
 * ADR-0433; the user's «Solo sul telefono», question 7): only on this phone,
 * in one file of the app's documents, as the diary of «Nutrition». Nothing
 * here goes to the server and nobody else sees it; a new phone starts
 * without. A day is found by its key, the one the phone gives its run
 * (`activityKey`), the same as GET /me/ski-days.
 */

export const DAY_NOTES_FILE = "ski-notes.json";

/** The drinks of the après-ski, in the order of the counters (the user's
 * «Sì, così», 2026-12-04). A neutral count: no race, no goal. */
export const DRINKS = [
  "beer",
  "wine",
  "mulled_wine",
  "spritz",
  "bombardino",
  "shot",
  "jagerbomb",
  "hot_chocolate",
  "alcohol_free",
] as const;
export type Drink = (typeof DRINKS)[number];

/** In English: shown with `t()`. */
export const DRINK_LABELS: Readonly<Record<Drink, string>> = {
  beer: tLater("Beer@@apres"),
  wine: tLater("Wine@@apres"),
  mulled_wine: tLater("Mulled wine@@apres"),
  spritz: tLater("Spritz@@apres"),
  bombardino: tLater("Bombardino@@apres"),
  shot: tLater("Shot@@apres"),
  jagerbomb: tLater("Jägerbomb@@apres"),
  hot_chocolate: tLater("Hot chocolate@@apres"),
  alcohol_free: tLater("Alcohol-free@@apres"),
};

export const MAX_RATING = 5;
/** A counter stops here: a slip of the finger, not a count. */
export const MAX_DRINK = 30;

export type DayNotes = {
  /** 1 to MAX_RATING; null without. */
  rating: number | null;
  /** Null: not said. */
  apres: boolean | null;
  /** Only the drinks counted, each 1 or more. */
  drinks: Partial<Record<Drink, number>>;
};

export const NO_NOTES: DayNotes = { rating: null, apres: null, drinks: {} };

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

function drinksOf(value: unknown): Partial<Record<Drink, number>> {
  const drinks: Partial<Record<Drink, number>> = {};
  if (!isObject(value)) {
    return drinks;
  }
  for (const drink of DRINKS) {
    const count = value[drink];
    if (typeof count === "number" && Number.isInteger(count) && count > 0) {
      drinks[drink] = Math.min(count, MAX_DRINK);
    }
  }
  return drinks;
}

/** What a file's entry says, or nothing worth keeping. */
export function notesOf(value: unknown): DayNotes | null {
  if (!isObject(value)) {
    return null;
  }
  const notes: DayNotes = {
    rating: ratingOf(value.rating),
    apres: typeof value.apres === "boolean" ? value.apres : null,
    drinks: drinksOf(value.drinks),
  };
  return isEmpty(notes) ? null : notes;
}

/** Nothing said of the day. Drinks without «yes» count as nothing. */
export function isEmpty(notes: DayNotes): boolean {
  return notes.rating === null && notes.apres === null;
}

/** The drinks of a day, all together; none without «yes». */
export function drinksCount(notes: DayNotes): number {
  if (notes.apres !== true) {
    return 0;
  }
  return Object.values(notes.drinks).reduce((sum, count) => sum + (count ?? 0), 0);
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

/** One more (+1) or one less (-1) of `drink`, between 0 and MAX_DRINK. */
export function countDrink(notes: DayNotes, drink: Drink, by: 1 | -1): DayNotes {
  const count = Math.max(0, Math.min(MAX_DRINK, (notes.drinks[drink] ?? 0) + by));
  const { [drink]: _old, ...others } = notes.drinks;
  return { ...notes, drinks: count === 0 ? others : { ...others, [drink]: count } };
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
  drinks: number;
};

export function seasonNotesOf(keys: readonly string[]): SeasonNotes {
  const kept = read();
  let sum = 0;
  let rated = 0;
  let best: { key: string; rating: number } | null = null;
  let evenings = 0;
  let drinks = 0;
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
      drinks += drinksCount(notes);
    }
  }
  return {
    average: rated === 0 ? null : sum / rated,
    bestKey: best?.key ?? null,
    bestRating: best?.rating ?? null,
    evenings,
    drinks,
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
