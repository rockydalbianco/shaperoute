import { useSyncExternalStore } from "react";

/**
 * Whether the run's map is covered by a screen of its own (TASK-534 part B):
 * the flight screen, open over everything. Nobody sees the run's map under
 * it, so the map is told nothing, as under pocket mode's black screen
 * (`pocketOn`). There is one flight screen at a time.
 */
let covered = false;
const listeners = new Set<() => void>();

export function setMapCovered(next: boolean): void {
  if (covered === next) {
    return;
  }
  covered = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isCovered(): boolean {
  return covered;
}

/** Whether it is covered now, outside React. */
export function mapCoveredNow(): boolean {
  return covered;
}

export function useMapCovered(): boolean {
  return useSyncExternalStore(subscribe, isCovered, isCovered);
}
