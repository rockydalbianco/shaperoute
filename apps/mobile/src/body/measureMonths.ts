import { type LocalDay, monthOf, startOf } from "../nutrition/localDay";
import { MEASURES, type Measure, type Measurements } from "./measurements";
import type { WeighIn } from "./weighIns";

/**
 * The months of the body measurements side by side (TASK-674 part C,
 * ADR-0397 precisazione 17; the user's choices 5 and 6 of 2026-12-23): one
 * row a month, the latest first, with the last value written that month of
 * the weight and of each measurement in use; under each, the change from
 * the month before that has a value. Over the table, a summary for a period:
 * from what to what, the change, and the step a month. Only numbers: no
 * judgement, no index (BMI, waist to hips, waist to height).
 *
 * All of it worked out on the phone from `weigh-ins.json` and
 * `body-measurements.json`: nothing kept, nothing sent. The weight in
 * kilograms, the measurements in centimetres; the screen says them in the
 * app's units.
 */

/** A column of the table: the weight, then the five measurements. */
export type Series = "weight" | Measure;

export const SERIES: readonly Series[] = ["weight", ...MEASURES];

/** A month of the calendar, «2026-12». */
export type Month = string;

export type MonthRow = {
  month: Month;
  /** The last value written in the month, of each series that has one. */
  values: Partial<Record<Series, number>>;
  /** The day of each of those values. */
  days: Partial<Record<Series, LocalDay>>;
  /** Its change from the month before that has a value of the series;
   * none for the first. */
  changes: Partial<Record<Series, number>>;
};

type Point = { day: LocalDay; value: number };

/** The last value of each month, from entries oldest first. The month is
 * the one of the day as written, the phone's calendar: a measurement of
 * the evening of the 30th belongs to its month wherever the phone is now. */
function lastOfMonths(entries: readonly Point[]): Map<Month, Point> {
  const months = new Map<Month, Point>();
  for (const point of entries) {
    months.set(monthOf(point.day), point);
  }
  return months;
}

/**
 * The rows of the table, the latest month first; the months without any
 * value do not show. With `paused` (TASK-673, a pregnancy marked) the
 * changes are left out and the values stay.
 */
export function monthRows(
  weighIns: readonly WeighIn[],
  measurements: Measurements,
  paused = false,
): MonthRow[] {
  const bySeries = new Map<Series, Map<Month, Point>>();
  bySeries.set(
    "weight",
    lastOfMonths(weighIns.map((entry) => ({ day: entry.day, value: entry.kg }))),
  );
  for (const measure of MEASURES) {
    bySeries.set(
      measure,
      lastOfMonths(
        measurements[measure].map((entry) => ({ day: entry.day, value: entry.cm })),
      ),
    );
  }
  const months = new Set<Month>();
  for (const values of bySeries.values()) {
    for (const month of values.keys()) {
      months.add(month);
    }
  }
  const oldestFirst = [...months].sort();
  const before = new Map<Series, number>();
  const rows: MonthRow[] = [];
  for (const month of oldestFirst) {
    const row: MonthRow = { month, values: {}, days: {}, changes: {} };
    for (const series of SERIES) {
      const point = bySeries.get(series)?.get(month);
      if (point === undefined) {
        continue;
      }
      const value = point.value;
      row.values[series] = value;
      row.days[series] = point.day;
      const last = before.get(series);
      if (last !== undefined && !paused) {
        row.changes[series] = value - last;
      }
      before.set(series, value);
    }
    rows.push(row);
  }
  return rows.reverse();
}

/** The columns of the table: the series with at least one value. */
export function seriesInUse(rows: readonly MonthRow[]): Series[] {
  return SERIES.filter((series) =>
    rows.some((row) => row.values[series] !== undefined),
  );
}

/** The periods of the summary: the last 3, 6 or 12 months, or all. */
export const PERIODS = [3, 6, 12, "all"] as const;
export type Period = (typeof PERIODS)[number];

/** How many months from `from` to `to`, «2026-09» to «2026-12» is 3. */
export function monthsBetween(from: Month, to: Month): number {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth);
}

/** The days of an average month, 365.25 / 12. */
export const DAYS_A_MONTH = 30.4375;

/** The days from `from` to `to` on the calendar, the same in every time
 * zone and across summer time: «2026-11-30» to «2027-01-01» is 32. */
export function daysApart(from: LocalDay, to: LocalDay): number {
  const utc = (day: LocalDay) => {
    const [year, month, date] = day.split("-").map(Number);
    return Date.UTC(year, month - 1, date);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** The month `count` months before `month`. */
export function monthsBefore(month: Month, count: number): Month {
  const [year, number] = month.split("-").map(Number);
  const all = year * 12 + (number - 1) - count;
  const back = Math.floor(all / 12);
  return `${back}-${String((all % 12) + 1).padStart(2, "0")}`;
}

export type SeriesSummary = {
  series: Series;
  from: { month: Month; day: LocalDay; value: number };
  to: { month: Month; day: LocalDay; value: number };
  /** to − from, of the values as kept; the screen rounds it at the end. */
  change: number;
  /** The change divided by the time between the two days, in average
   * months (days ÷ 30.4375: 30 November to 1 January is 1.05 months, not
   * the two of the calendar's names); null when the two values are less
   * than a whole month apart (two measurements a few days apart would give
   * a step out of all proportion). */
  perMonth: number | null;
};

/** Whether `to` is at least a whole calendar month after `from`: 15 Nov to
 * 15 Dec is; 30 Nov to 1 Dec is not; 31 Jan to 28 Feb is (the month's end). */
export function wholeMonthApart(from: LocalDay, to: LocalDay): boolean {
  const start = startOf(from);
  const end = startOf(to);
  if (start === null || end === null) {
    return false;
  }
  const lastOfNext = new Date(start.getFullYear(), start.getMonth() + 2, 0).getDate();
  const later = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    Math.min(start.getDate(), lastOfNext),
  );
  return end.getTime() >= later.getTime();
}

/**
 * The summary of `period` up to `thisMonth`: for each series with values in
 * at least two months of the period, its first and last monthly value, the
 * change and the step a month. Null when no series has two months yet (the
 * text «The summary starts with your second month.»), and while `paused`.
 */
export function monthSummary(
  rows: readonly MonthRow[],
  period: Period,
  thisMonth: Month,
  paused = false,
): SeriesSummary[] | null {
  if (paused) {
    return null;
  }
  const first = period === "all" ? null : monthsBefore(thisMonth, period - 1);
  const inPeriod = rows
    .filter((row) => (first === null || row.month >= first) && row.month <= thisMonth)
    .slice()
    .reverse();
  const summaries: SeriesSummary[] = [];
  for (const series of SERIES) {
    const points = inPeriod.flatMap((row) => {
      const value = row.values[series];
      const day = row.days[series];
      return value === undefined || day === undefined
        ? []
        : [{ month: row.month, day, value }];
    });
    const start = points[0];
    const end = points[points.length - 1];
    if (start === undefined || end === undefined || start.month === end.month) {
      continue;
    }
    const change = end.value - start.value;
    summaries.push({
      series,
      from: start,
      to: end,
      change,
      perMonth: wholeMonthApart(start.day, end.day)
        ? change / (daysApart(start.day, end.day) / DAYS_A_MONTH)
        : null,
    });
  }
  return summaries.length === 0 ? null : summaries;
}
