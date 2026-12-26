/**
 * The time of a tap as a match sends it (TASK-700): its period and the
 * second in it. The periods sent are cut to the run's first fix, and one
 * wholly before it is left out. With a first fix late (a sports hall) that
 * would shift the minutes and the numbers: a goal at 20' sent as 8', a
 * basket of Q2 sent as Q1. A tap whose minute cannot be trusted goes
 * without it: it still counts, and no wrong minute is shown.
 */

/** A start cut by up to this much keeps its taps' times: the GPS of an
 * ordinary match outdoors comes within it. */
export const CUT_TOLERANCE_MS = 60_000;

/** A period as sent: `index` is its place among the periods before any
 * was left out, `cutMs` how much of its start the first fix cut. */
export type SentPeriod = { fromMs: number; toMs: number; index: number; cutMs: number };

/**
 * Where the tap at `atMs` goes among `periods`, its period counted from 1
 * and its second from the period's start; null without a time, outside
 * the periods, after one left out, in one cut by more than
 * CUT_TOLERANCE_MS, or (`chained`, football: the minute of the second half
 * counts on from the first) after one cut so.
 */
export function placeOfTap(
  atMs: number | null,
  periods: readonly SentPeriod[],
  chained: boolean,
): { period: number; secondMs: number } | null {
  if (atMs === null) {
    return null;
  }
  const at = periods.findIndex(
    (period) => atMs >= period.fromMs && atMs <= period.toMs,
  );
  if (at === -1) {
    return null;
  }
  const period = periods[at];
  if (period.index !== at || period.cutMs > CUT_TOLERANCE_MS) {
    return null;
  }
  if (
    chained &&
    periods.slice(0, at).some((before) => before.cutMs > CUT_TOLERANCE_MS)
  ) {
    return null;
  }
  return { period: at + 1, secondMs: atMs - period.fromMs };
}
