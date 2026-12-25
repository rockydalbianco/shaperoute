/**
 * The months of the body measurements (TASK-674 part C): the last value of
 * each month on the phone's calendar, the change from the month before that
 * has one, and the summary of a period: from what to what, the change, the
 * step a month only for values a whole month apart; none with one month.
 */
import { NO_MEASUREMENTS, withMeasures } from "./measurements";
import {
  monthRows,
  monthsBefore,
  daysApart,
  DAYS_A_MONTH,
  monthsBetween,
  monthSummary,
  seriesInUse,
  wholeMonthApart,
} from "./measureMonths";

const weighIns = [
  { day: "2026-09-10", kg: 84 },
  { day: "2026-10-03", kg: 83 },
  { day: "2026-10-28", kg: 82.4 },
  { day: "2026-12-30", kg: 81 },
];

let measurements = withMeasures(NO_MEASUREMENTS, "2026-09-12", { waist: 92 });
measurements = withMeasures(measurements, "2026-11-30", { waist: 90, arm: 33 });
measurements = withMeasures(measurements, "2026-12-01", { waist: 89.5 });

describe("monthRows", () => {
  const rows = monthRows(weighIns, measurements);

  it("one row a month with a value, the latest first", () => {
    expect(rows.map((row) => row.month)).toEqual([
      "2026-12",
      "2026-11",
      "2026-10",
      "2026-09",
    ]);
  });

  it("the last value written in the month, by the day as written", () => {
    expect(rows[2].values).toEqual({ weight: 82.4 });
    // The 30th and the 1st are two months, whatever the time zone now.
    expect(rows[1].values).toEqual({ waist: 90, arm: 33 });
    expect(rows[0].values).toEqual({ weight: 81, waist: 89.5 });
  });

  it("the change from the month before that has a value", () => {
    expect(rows[3].changes).toEqual({});
    expect(rows[2].changes.weight).toBeCloseTo(-1.6, 10);
    // November has no weight: December's change is from October's.
    expect(rows[0].changes.weight).toBeCloseTo(-1.4, 10);
    expect(rows[1].changes.waist).toBe(-2);
    expect(rows[1].changes.arm).toBeUndefined();
    expect(rows[0].changes.waist).toBe(-0.5);
  });

  it("paused, the values stay and the changes go", () => {
    const paused = monthRows(weighIns, measurements, true);
    expect(paused[0].values).toEqual(rows[0].values);
    expect(paused.every((row) => Object.keys(row.changes).length === 0)).toBe(true);
  });

  it("the columns are the series in use, the weight first", () => {
    expect(seriesInUse(rows)).toEqual(["weight", "waist", "arm"]);
    expect(seriesInUse(monthRows([], NO_MEASUREMENTS))).toEqual([]);
  });
});

describe("months", () => {
  it("counts and steps back across the years", () => {
    expect(monthsBetween("2026-09", "2026-12")).toBe(3);
    expect(monthsBetween("2025-11", "2026-02")).toBe(3);
    expect(monthsBefore("2026-02", 2)).toBe("2025-12");
    expect(monthsBefore("2026-12", 11)).toBe("2026-01");
  });

  it("the days between two days, by the calendar", () => {
    expect(daysApart("2026-11-30", "2027-01-01")).toBe(32);
    expect(daysApart("2026-09-10", "2026-12-30")).toBe(111);
    // Summer time starts on 28 March 2027: still 31 days.
    expect(daysApart("2027-03-15", "2027-04-15")).toBe(31);
  });

  it("a whole month apart: by the calendar, to the month's end", () => {
    expect(wholeMonthApart("2026-11-15", "2026-12-15")).toBe(true);
    expect(wholeMonthApart("2026-11-15", "2026-12-14")).toBe(false);
    expect(wholeMonthApart("2026-11-30", "2026-12-01")).toBe(false);
    expect(wholeMonthApart("2027-01-31", "2027-02-28")).toBe(true);
  });
});

describe("monthSummary", () => {
  const rows = monthRows(weighIns, measurements);

  it("from the first to the last month of the period, with the step a month", () => {
    const all = monthSummary(rows, "all", "2026-12");
    expect(all?.map((line) => line.series)).toEqual(["weight", "waist"]);
    const weight = all?.[0];
    expect(weight?.from).toEqual({ month: "2026-09", day: "2026-09-10", value: 84 });
    expect(weight?.to).toEqual({ month: "2026-12", day: "2026-12-30", value: 81 });
    expect(weight?.change).toBe(-3);
    // 111 days, 3.65 average months: not the 3 of the calendar's names.
    expect(weight?.perMonth).toBeCloseTo((-3 * DAYS_A_MONTH) / 111, 10);
  });

  it("only the months of the period", () => {
    const three = monthSummary(rows, 3, "2026-12");
    // October to December: the weight from October's last.
    expect(three?.[0].from.value).toBe(82.4);
    // The waist: 30 November to 1 December, two values a day apart: no step.
    const waist = three?.find((line) => line.series === "waist");
    expect(waist?.change).toBe(-0.5);
    expect(waist?.perMonth).toBeNull();
  });

  it("the step follows the days, not the months' names", () => {
    const close = monthRows(
      [
        { day: "2026-11-30", kg: 80 },
        { day: "2027-01-01", kg: 79 },
      ],
      NO_MEASUREMENTS,
    );
    const line = monthSummary(close, "all", "2027-01")?.[0];
    // 32 days: about a month, so about the whole kilogram, not half of it.
    expect(line?.perMonth).toBeCloseTo((-1 * DAYS_A_MONTH) / 32, 10);
    expect(line?.perMonth).toBeLessThan(-0.9);
  });

  it("none with a single month, and none while paused", () => {
    const one = monthRows([{ day: "2026-12-02", kg: 80 }], NO_MEASUREMENTS);
    expect(monthSummary(one, "all", "2026-12")).toBeNull();
    expect(monthSummary(rows, "all", "2026-12", true)).toBeNull();
    expect(monthSummary([], 6, "2026-12")).toBeNull();
  });

  it("the change of the values as kept, not of rounded ones", () => {
    const fine = monthRows(
      [
        { day: "2026-10-01", kg: 80.04 },
        { day: "2026-12-01", kg: 79.96 },
      ],
      NO_MEASUREMENTS,
    );
    expect(monthSummary(fine, "all", "2026-12")?.[0].change).toBeCloseTo(-0.08, 10);
  });
});
