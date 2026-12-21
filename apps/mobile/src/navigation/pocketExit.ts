/**
 * Leaving pocket mode from outside the run's card (TASK-534 part A, the
 * user's choice of 2026-12-03, «Sì, esci dalla tasca»): at the take-off the
 * flight screen opens and pocket mode ends, so the pilot does not find the
 * flight screen under a black screen at the lowest brightness.
 *
 * `usePocketMode` registers its own exit while it is mounted; there is one
 * pocket mode at a time, as `pocketOn` says.
 */
let current: (() => void) | null = null;

/** Registers `exit` as pocket mode's; the function it gives back takes it
 * away, unless a newer one took its place. */
export function registerPocketExit(exit: () => void): () => void {
  current = exit;
  return () => {
    if (current === exit) {
      current = null;
    }
  };
}

/** Ends pocket mode if it is on; with no pocket mode mounted, nothing. */
export function exitPocket(): void {
  current?.();
}
