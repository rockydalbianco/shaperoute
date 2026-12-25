import type { LocalDay } from "../nutrition/localDay";
import { dayNumber, plusDays } from "./calendarDay";
import {
  type CycleLog,
  cycleDayOf,
  isMarkedPeriodDay,
  markedPeriods,
} from "./cycleLog";
import type { CycleEstimates, DaySpan } from "./estimates";

/**
 * The month of the calendar of «My cycle» (TASK-673 part A2, ADR-0491):
 * which days a month has, and what each day shows. Days of the calendar
 * only, as the log's (`calendarDay.ts`): nothing here asks the phone its
 * time or its zone.
 */

/** A month of the calendar, «2026-03». */
export type Month = string;

export function monthOf(day: LocalDay): Month {
  return day.slice(0, 7);
}

/** The month `by` months after `month` (before it, with a negative count);
 * `month` itself when it is not a month. */
export function shiftMonth(month: Month, by: number): Month {
  if (dayNumber(`${month}-01`) === null) {
    return month;
  }
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

/** The days of `month` in rows of a week from Monday: null for the cells
 * before the first and after the last. No rows when it is not a month. */
export function monthRows(month: Month): (LocalDay | null)[][] {
  const first = `${month}-01`;
  const start = dayNumber(first);
  const end = dayNumber(`${shiftMonth(month, 1)}-01`);
  if (start === null || end === null) {
    return [];
  }
  // 1970-01-01, day 0, was a Thursday: the fourth cell of a week from Monday.
  const offset = (((start + 3) % 7) + 7) % 7;
  const cells: (LocalDay | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: end - start }, (_, index) => plusDays(first, index)),
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return Array.from({ length: cells.length / 7 }, (_, row) =>
    cells.slice(row * 7, row * 7 + 7),
  );
}

function inSpan(span: DaySpan | null, day: LocalDay): boolean {
  return span !== null && span.from <= day && day <= span.to;
}

/** What a day of the calendar shows. `period` is what she wrote; the other
 * three are estimates, and each is there only when `estimates.ts` gave it. */
export type DayMarks = {
  period: boolean;
  /** The next period is estimated to start on this day. */
  nextPeriod: boolean;
  ovulation: boolean;
  fertile: boolean;
};

export function dayMarks(
  log: CycleLog,
  estimates: CycleEstimates,
  day: LocalDay,
): DayMarks {
  const { next } = estimates;
  const nextSpan: DaySpan | null =
    next.kind === "date"
      ? { from: next.day, to: next.day }
      : next.kind === "range"
        ? next
        : null;
  const period = isMarkedPeriodDay(log, day);
  return {
    period,
    // A day she marked is hers: no estimate is drawn over it.
    nextPeriod: !period && inSpan(nextSpan, day),
    ovulation: inSpan(estimates.ovulation, day),
    fertile: inSpan(estimates.fertile, day),
  };
}

/**
 * Whether «Period ended» is offered on `day`: a period started on it or
 * before it has no end yet, or its end is marked on this very day (to take
 * it back). With no period open there is nothing to end.
 */
export function canEndOn(log: CycleLog, day: LocalDay): boolean {
  if (cycleDayOf(log, day).end) {
    return true;
  }
  const before = markedPeriods(log).filter((period) => period.start <= day);
  const last = before[before.length - 1];
  return last !== undefined && last.end === null;
}
