import { addDays, type LocalDay } from "../nutrition/localDay";
import { daysBetween, type WeighIn } from "./weighIns";

/**
 * The weight «Trend» (TASK-652, ADR-0397 precisazione 16): the weigh-ins
 * without the ups and downs of water and salt from one day to the next.
 *
 * A moving average that knows the days, as in «The Hacker's Diet»: the
 * first weigh-in is the trend; each day after, the trend comes 10 % of the
 * way to the weight. A weigh-in `g` days after the one before counts
 * `1 − 0.9^g` (1 day: 10 %, 7 days: 52 %, 14 days: 77 %).
 *
 * Worked out each time from the weigh-ins already on the phone: nothing is
 * kept and nothing is sent. Not a goal and not advice: the same numbers,
 * read better.
 */

/** How far the trend comes to the weight in a day. */
export const TREND_DAILY = 0.1;
/** The days that end with the latest weigh-in (it included)… */
export const TREND_DAYS = 14;
/** …must hold this many weigh-ins for the trend to show (the user's choice
 * 1): with a weigh-in every two weeks it would sit on the points. */
export const TREND_MIN = 3;

/** One a day, oldest first: the last of a day wins, as when saved. */
function inOrder(entries: readonly WeighIn[]): WeighIn[] {
  const byDay = new Map<LocalDay, number>();
  for (const entry of entries) {
    byDay.set(entry.day, entry.kg);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, kg]) => ({ day, kg }));
}

/** The trend on the day of each weigh-in, oldest first, over all of them
 * (so a day has the same trend whatever range the chart shows). */
export function weightTrend(entries: readonly WeighIn[]): WeighIn[] {
  const trend: WeighIn[] = [];
  let before: WeighIn | null = null;
  for (const entry of inOrder(entries)) {
    if (before === null) {
      trend.push(entry);
    } else {
      const days = Math.max(0, daysBetween(before.day, entry.day));
      const share = 1 - (1 - TREND_DAILY) ** days;
      const last = trend[trend.length - 1];
      trend.push({ day: entry.day, kg: last.kg + (entry.kg - last.kg) * share });
    }
    before = entry;
  }
  return trend;
}

/** Whether the trend shows: at least TREND_MIN weigh-ins in the
 * TREND_DAYS days that end with the latest. */
export function trendShows(entries: readonly WeighIn[]): boolean {
  const ordered = inOrder(entries);
  const latest = ordered[ordered.length - 1];
  if (latest === undefined) {
    return false;
  }
  const from = addDays(latest.day, -(TREND_DAYS - 1));
  return ordered.filter((entry) => entry.day >= from).length >= TREND_MIN;
}

/** The trend to show, oldest first; none when it does not show. */
export function shownTrend(entries: readonly WeighIn[]): WeighIn[] {
  return trendShows(entries) ? weightTrend(entries) : [];
}
