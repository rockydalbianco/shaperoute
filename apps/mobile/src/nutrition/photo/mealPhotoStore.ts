import { File, Paths } from "expo-file-system";
import { useMemo, useSyncExternalStore } from "react";

import type { LocalDay } from "../localDay";
import type { Meal } from "../plan";
import { mealOfPhoto, mealPhotoUri, removeMealPhoto } from "./mealPhotos";

/**
 * Which photos stand beside the meals (TASK-489 part M): the names of the
 * photos whose list went to the diary, in the order they were added. A
 * name says its day and its meal (mealPhotos.ts), so the diary's own files
 * stay as they are. A photo still being read, or whose list was given up,
 * is not here.
 *
 * A file of the documents like the rest of «Nutrition»: it goes to no
 * server.
 */

export const MEAL_PHOTOS_FILE = "nutrition-meal-photos.json";

let names: readonly string[] | null = null;
const listeners = new Set<() => void>();

/** What of `data` is a list of meals' photos, each once. */
export function mealPhotosFrom(data: unknown): string[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const found: string[] = [];
  for (const name of data) {
    if (
      typeof name === "string" &&
      mealOfPhoto(name) !== null &&
      !found.includes(name)
    ) {
      found.push(name);
    }
  }
  return found;
}

function load(): readonly string[] {
  try {
    const file = new File(Paths.document, MEAL_PHOTOS_FILE);
    return file.exists ? mealPhotosFrom(JSON.parse(file.textSync()) as unknown) : [];
  } catch {
    return [];
  }
}

function current(): readonly string[] {
  names ??= load();
  return names;
}

function put(next: readonly string[]): boolean {
  names = next;
  let kept = true;
  try {
    const file = new File(Paths.document, MEAL_PHOTOS_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify(next));
  } catch {
    kept = false;
  }
  for (const listener of listeners) {
    listener();
  }
  return kept;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The photos of `meal` of `day` among `all`. */
export function photosOf(
  all: readonly string[],
  day: LocalDay,
  meal: Meal,
): readonly string[] {
  return all.filter((name) => {
    const of = mealOfPhoto(name);
    return of !== null && of.day === day && of.meal === meal;
  });
}

/** The photos beside `meal` of `day`, for a page. */
export function useMealPhotos(day: LocalDay, meal: Meal): readonly string[] {
  const all = useSyncExternalStore(subscribe, current, current);
  return useMemo(() => photosOf(all, day, meal), [all, day, meal]);
}

/** Puts the photo `name` beside its meal: its list went to the diary. A
 * photo the phone could not keep is no photo to show. */
export function showMealPhoto(name: string): boolean {
  if (mealPhotoUri(name) === null) {
    return false;
  }
  const all = current();
  return all.includes(name) ? true : put([...all, name]);
}

/** «Remove photo»: the file goes, and the meal no longer shows it. The
 * foods written from it stay. */
export function forgetMealPhoto(name: string): void {
  removeMealPhoto(name);
  const all = current();
  if (all.includes(name)) {
    put(all.filter((other) => other !== name));
  }
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetMealPhotos(): void {
  names = null;
  for (const listener of listeners) {
    listener();
  }
}
