import { useSyncExternalStore } from "react";

/**
 * «Nutrition» asked for from outside its page (TASK-489 part M, ADR-0397):
 * the push «Your food list is ready.» touched. The list waits in the diary
 * of the day, where its photo is: the door asks for the page, never for a
 * reading, which the server forgets in half an hour.
 *
 * `App` is the one that changes page: it shows «Nutrition» when asked and
 * says so (`nutritionShown`). Until it listens, a touched push opens MuW
 * where it was, and the request waits here without harm.
 */

/** One request: a new object each time. */
export type AskedNutrition = { readonly page: "nutrition" };

let asked: AskedNutrition | null = null;
const listeners = new Set<() => void>();

function tell(): void {
  listeners.forEach((listener) => listener());
}

/** Asks the app to show «Nutrition». */
export function openNutrition(): void {
  asked = { page: "nutrition" };
  tell();
}

/** The page is on screen, or the request is no longer wanted. */
export function nutritionShown(): void {
  if (asked !== null) {
    asked = null;
    tell();
  }
}

export function askedNutrition(): AskedNutrition | null {
  return asked;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The request, and a new render when it changes. */
export function useAskedNutrition(): AskedNutrition | null {
  return useSyncExternalStore(subscribe, askedNutrition);
}
