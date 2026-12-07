import { useSyncExternalStore } from "react";

/**
 * The yoga classes asked for from outside their page (TASK-574 part C2,
 * ADR-0447): the push or the bell line «… cancelled the class …» touched.
 * The class may be gone with its teacher's account, so the door asks for
 * the list, never for one class: a class cancelled shows there as such.
 *
 * `ProfileLayer` shows the list over the app (`YogaClassesFromPushHost`)
 * and takes it down when it is closed.
 */

/** One request: a new object each time. */
export type AskedYogaClasses = { readonly page: "yoga_classes" };

let asked: AskedYogaClasses | null = null;
const listeners = new Set<() => void>();

function tell(): void {
  listeners.forEach((listener) => listener());
}

/** Asks the app to show the yoga classes. */
export function openYogaClasses(): void {
  asked = { page: "yoga_classes" };
  tell();
}

/** The list is closed, or no longer wanted. */
export function closeYogaClasses(): void {
  if (asked !== null) {
    asked = null;
    tell();
  }
}

export function askedYogaClasses(): AskedYogaClasses | null {
  return asked;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The request, and a new render when it changes. */
export function useAskedYogaClasses(): AskedYogaClasses | null {
  return useSyncExternalStore(subscribe, askedYogaClasses);
}
