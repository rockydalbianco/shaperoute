import { useEffect } from "react";

// How many things are open over the page, and who waits for the last to go.
let open = 0;
const waiting = new Set<() => void>();

/** One thing more, until the returned call. */
function hold(): () => void {
  open += 1;
  return () => {
    open -= 1;
    if (open === 0) {
      for (const listener of [...waiting]) {
        listener();
      }
    }
  };
}

/**
 * For what a card opens over its page, a sheet or a photo on the whole
 * screen: open while `on`. It goes when its card goes, so «Feed» is not read
 * again by itself under it (TASK-679).
 */
export function useOpenOver(on = true): void {
  useEffect(() => (on ? hold() : undefined), [on]);
}

/** Whether something is open over the page. */
export function somethingOpenOver(): boolean {
  return open > 0;
}

/** Called each time the last thing open has gone. Returns the way to stop. */
export function onNothingOpenOver(listener: () => void): () => void {
  waiting.add(listener);
  return () => {
    waiting.delete(listener);
  };
}
