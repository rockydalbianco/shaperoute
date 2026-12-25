import {
  type CycleLog,
  NO_CYCLE_LOG,
  withFlow,
  withPeriodEnd,
  withPeriodStart,
} from "./cycleLog";
import { canEndOn, dayMarks, monthOf, monthRows, shiftMonth } from "./cycleMonth";
import { cycleEstimates } from "./estimates";

// The month of the calendar of «My cycle» (TASK-673 part A2): its days, and
// what each one shows.

const SHOWN = { understood: true, fertileDays: false };

function starts(...days: string[]): CycleLog {
  return days.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
}

test("a month is its days in weeks from Monday", () => {
  // June 2026 starts on a Monday: no empty cell before the 1st.
  const june = monthRows("2026-06");
  expect(june[0][0]).toBe("2026-06-01");
  expect(june.flat().filter((day) => day !== null)).toHaveLength(30);
  // March 2026 starts on a Sunday: six empty cells, then the 1st.
  const march = monthRows("2026-03");
  expect(march[0]).toEqual([null, null, null, null, null, null, "2026-03-01"]);
  expect(march[1][0]).toBe("2026-03-02");
  expect(march.flat().filter((day) => day !== null)).toHaveLength(31);
  expect(march.every((row) => row.length === 7)).toBe(true);
  // A February of a leap year has its 29th.
  expect(monthRows("2028-02").flat()).toContain("2028-02-29");
  expect(monthRows("2026-02").flat()).not.toContain("2026-02-29");
});

test("what is not a month has no days", () => {
  expect(monthRows("2026-13")).toEqual([]);
  expect(monthRows("march")).toEqual([]);
});

test("the months before and after, across a year", () => {
  expect(monthOf("2026-03-10")).toBe("2026-03");
  expect(shiftMonth("2026-03", 1)).toBe("2026-04");
  expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  expect(shiftMonth("2026-11", 2)).toBe("2027-01");
});

test("a day she marked shows as her period, and never as an estimate", () => {
  const log = withFlow(
    withPeriodEnd(starts("2026-03-10"), "2026-03-13"),
    "2026-03-20",
    "light",
  );
  const estimates = cycleEstimates(log, "2026-03-21", SHOWN);
  for (const day of ["2026-03-10", "2026-03-12", "2026-03-13", "2026-03-20"]) {
    expect(dayMarks(log, estimates, day).period).toBe(true);
  }
  expect(dayMarks(log, estimates, "2026-03-14").period).toBe(false);
  // 28 days counted: one day, and nothing else is estimated.
  expect(dayMarks(log, estimates, "2026-04-07")).toEqual({
    period: false,
    nextPeriod: true,
    ovulation: false,
    fertile: false,
  });
  expect(dayMarks(log, estimates, "2026-04-06").nextPeriod).toBe(false);
});

test("the estimated ovulation and fertile days show only when the estimates give them", () => {
  const log = starts("2026-01-13", "2026-02-10", "2026-03-10");
  const without = cycleEstimates(log, "2026-03-12", SHOWN);
  expect(dayMarks(log, without, "2026-03-24")).toMatchObject({
    ovulation: true,
    fertile: false,
  });
  expect(dayMarks(log, without, "2026-03-20").fertile).toBe(false);
  const withBand = cycleEstimates(log, "2026-03-12", {
    understood: true,
    fertileDays: true,
  });
  expect(dayMarks(log, withBand, "2026-03-19").fertile).toBe(true);
  expect(dayMarks(log, withBand, "2026-03-24").fertile).toBe(true);
  expect(dayMarks(log, withBand, "2026-03-18").fertile).toBe(false);
  // Without «I understand» there is neither.
  const quiet = cycleEstimates(log, "2026-03-12", { understood: false });
  expect(dayMarks(log, quiet, "2026-03-24")).toMatchObject({
    ovulation: false,
    fertile: false,
  });
});

test("cycles that vary show the days the next period may start on", () => {
  const log = starts("2026-01-10", "2026-02-07", "2026-03-13");
  const estimates = cycleEstimates(log, "2026-03-14", SHOWN);
  expect(dayMarks(log, estimates, "2026-04-09").nextPeriod).toBe(false);
  expect(dayMarks(log, estimates, "2026-04-10").nextPeriod).toBe(true);
  expect(dayMarks(log, estimates, "2026-04-16").nextPeriod).toBe(true);
  expect(dayMarks(log, estimates, "2026-04-17").nextPeriod).toBe(false);
});

test("with no estimate no day shows one", () => {
  // Cycles 11 days apart, and a last start over 60 days old.
  const irregular = starts("2026-01-01", "2026-01-25", "2026-03-01");
  const old = starts("2026-01-01");
  for (const [log, today] of [
    [irregular, "2026-03-05"],
    [old, "2026-03-12"],
    [NO_CYCLE_LOG, "2026-03-12"],
  ] as const) {
    const estimates = cycleEstimates(log, today, SHOWN);
    expect(estimates.next.kind).toBe("none");
    for (const day of monthRows("2026-03")
      .concat(monthRows("2026-04"))
      .flat()
      .filter((one): one is string => one !== null)) {
      expect(dayMarks(log, estimates, day)).toMatchObject({
        nextPeriod: false,
        ovulation: false,
        fertile: false,
      });
    }
  }
});

test("«Period ended» is offered only with a period open", () => {
  expect(canEndOn(NO_CYCLE_LOG, "2026-03-12")).toBe(false);
  const open = starts("2026-03-10");
  // Not before it started; from its first day on.
  expect(canEndOn(open, "2026-03-09")).toBe(false);
  expect(canEndOn(open, "2026-03-10")).toBe(true);
  expect(canEndOn(open, "2026-03-14")).toBe(true);
  const ended = withPeriodEnd(open, "2026-03-14");
  // Ended: only its own day offers it, to take it back.
  expect(canEndOn(ended, "2026-03-14")).toBe(true);
  expect(canEndOn(ended, "2026-03-13")).toBe(false);
  expect(canEndOn(ended, "2026-03-20")).toBe(false);
  // The next period is open again.
  expect(canEndOn(withPeriodStart(ended, "2026-04-07"), "2026-04-08")).toBe(true);
});
