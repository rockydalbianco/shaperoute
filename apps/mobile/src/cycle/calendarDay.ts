import type { LocalDay } from "../nutrition/localDay";

/**
 * The days of «My cycle» (TASK-673 part A1, ADR-0491) are days of the
 * calendar, written «2026-03-10», and never moments: a day marked on the
 * 10th is the 10th in every time zone and on either side of a change of
 * clock. So nothing here asks the phone what time or what zone it is: a day
 * becomes a whole number, counted on the calendar alone, and back.
 */

const SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** The number of `day`: the days of the calendar from 1970-01-01 to it;
 * null when it is not a day of the calendar («2026-02-30», «10/03/2026»). */
export function dayNumber(day: unknown): number | null {
  if (typeof day !== "string") {
    return null;
  }
  const match = SHAPE.exec(day);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const date = Number(match[3]);
  // The calendar alone: UTC has no change of clock and no zone to move it.
  const at = new Date(Date.UTC(year, month, date));
  return at.getUTCFullYear() === year &&
    at.getUTCMonth() === month &&
    at.getUTCDate() === date
    ? at.getTime() / DAY_MS
    : null;
}

export function isCalendarDay(value: unknown): value is LocalDay {
  return dayNumber(value) !== null;
}

/** The day `count` days after `day` (before it, with a negative count);
 * `day` itself when it is not a day. */
export function plusDays(day: LocalDay, count: number): LocalDay {
  const number = dayNumber(day);
  return number === null
    ? day
    : new Date((number + count) * DAY_MS).toISOString().slice(0, 10);
}

/** The days from `from` to `to`, negative when `to` comes first; 0 when
 * either is not a day. */
export function daysBetween(from: LocalDay, to: LocalDay): number {
  const a = dayNumber(from);
  const b = dayNumber(to);
  return a === null || b === null ? 0 : b - a;
}
