import { useSyncExternalStore } from "react";

/**
 * How high the column of round buttons over the map's right side is, from
 * the heart down («Send to a friend», the watch, a group run), as it was laid
 * out; null while there is none. The map frames its route clear of it
 * (`mapCover`): it knew of the first button only, and a favorite opened with
 * its line under the others.
 */
let height: number | null = null;
const listeners = new Set<() => void>();

export function setMapColumn(next: number | null): void {
  if (next === height) {
    return;
  }
  height = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMapColumn(): number | null {
  return useSyncExternalStore(subscribe, () => height);
}
