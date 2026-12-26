import { useSyncExternalStore } from "react";

/**
 * «Safety contacts» asked for from outside «Settings» (TASK-597 part C1): the
 * push or the bell line «… asks you to be a safety contact» touched.
 * `openTarget` shows «Settings» and asks here; the row there
 * (`SafetyContactsSetting`) opens the page when it sees the request, and
 * takes it down when the page is closed.
 */

let asked = false;
const listeners = new Set<() => void>();

function put(next: boolean): void {
  if (asked === next) {
    return;
  }
  asked = next;
  listeners.forEach((listener) => listener());
}

/** Asks «Settings» to open the page. */
export function openSafetyContacts(): void {
  put(true);
}

/** The page is closed, or no longer wanted. */
export function closeSafetyContacts(): void {
  put(false);
}

export function safetyContactsAsked(): boolean {
  return asked;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether the page is asked for, and a new render when it changes. */
export function useSafetyContactsAsked(): boolean {
  return useSyncExternalStore(subscribe, safetyContactsAsked);
}
