/**
 * One round of sending at a time, and none skipped (TASK-569): `round`
 * wrapped so that a call made while a round is on its way does not start a
 * second one beside it, nor is it lost. It marks the round to go again,
 * with the last arguments given, as soon as the one on its way ends; every
 * call made meanwhile answers with the same promise, which settles when no
 * round is left to do. A round that throws ends it: the error goes to its
 * callers and the next call starts afresh.
 *
 * The same thing as the `again` flag of `ski/dayNotesStore.ts`
 * (`sendShares`) and `activities/activitiesDoor.ts`, written once.
 */
export function oneRoundAtATime<A extends unknown[]>(
  round: (...args: A) => Promise<void>,
): (...args: A) => Promise<void> {
  let running: Promise<void> | null = null;
  let again: A | null = null;
  return (...args: A) => {
    if (running !== null) {
      again = args;
      return running;
    }
    running = (async () => {
      let next: A | null = args;
      try {
        while (next !== null) {
          again = null;
          await round(...next);
          next = again;
        }
      } finally {
        running = null;
        again = null;
      }
    })();
    return running;
  };
}
