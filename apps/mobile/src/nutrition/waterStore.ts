import { useSyncExternalStore } from "react";

import { keptDocument } from "../storage/keptValue";
import type { Units } from "../units/units";
import type { LocalDay } from "./localDay";
import {
  glassMl,
  GLASS_COUNT,
  TARGET_ML,
  type Water,
  waterFrom,
  withGlass,
  withoutGlass,
} from "./water";

/**
 * Where the water of the diary is kept (TASK-611, the user's choice
 * «Sì, solo telefono» of 2026-12-16): a file of the app's documents, of
 * the phone like the rest of «Nutrition» (nutritionStore.ts), not of the
 * account. It goes to no server. A file of its own, so the diary's files
 * stay as they are.
 */

export const WATER_FILE = "nutrition-water.json";

/** Written through a copy beside it (TASK-566), as the diary: a write cut
 * short leaves the water of before. */
const waterFile = keptDocument(WATER_FILE);

let water: Water | null = null;
const listeners = new Set<() => void>();

function current(): Water {
  water ??= waterFrom(waterFile.load());
  return water;
}

function put(next: Water): boolean {
  if (next === current()) {
    return true;
  }
  water = next;
  const kept = waterFile.save(next);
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

/** The water kept, and a new render at each change. */
export function useWater(): Water {
  return useSyncExternalStore(subscribe, current, current);
}

/** «+ 1 glass»: a glass of the size picked, as `units` measure it. */
export function addGlass(day: LocalDay, units: Units): boolean {
  const now = current();
  return put(withGlass(now, day, glassMl(now.glass, units)));
}

/** «−»: the day's last glass goes. */
export function removeGlass(day: LocalDay): boolean {
  return put(withoutGlass(current(), day));
}

/** The glass and the target the sheet saves; null takes the target away. */
export function saveWaterChoice(glass: number, target: number | null): boolean {
  const now = current();
  const place =
    Number.isInteger(glass) && glass >= 0 && glass < GLASS_COUNT ? glass : now.glass;
  const kept =
    target !== null && target >= TARGET_ML.min && target <= TARGET_ML.max
      ? target
      : null;
  return put({ ...now, glass: place, target: kept });
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetWater(): void {
  water = null;
  for (const listener of listeners) {
    listener();
  }
}
