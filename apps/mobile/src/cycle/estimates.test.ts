import { plusDays } from "./calendarDay";
import {
  type CycleLog,
  NO_CYCLE_LOG,
  withFlow,
  withPeriodEnd,
  withPeriodStart,
} from "./cycleLog";
import {
  cycleEstimates,
  cycleLengths,
  dayOfCycle,
  periodDays,
  type Shown,
  usedLengths,
} from "./estimates";

// The estimates of «My cycle» (TASK-673 part A1, ADR-0491, the user's
// choices 5, 5b, 5c and 12; the Coordinatore's condition 1): fixed rules on
// the dates she marked, and «not enough data» where a date would be made
// up. No phone is needed here: the estimates read no file and no clock.

/** «I understand» pressed, and the band of the fertile days as if on. */
const ALL: Shown = { understood: true, fertileDays: true };

function logOf(...starts: string[]): CycleLog {
  return starts.reduce((log, day) => withPeriodStart(log, day), NO_CYCLE_LOG);
}

/** The days periods started on, from `first`, a cycle of each length. */
function startsFrom(first: string, lengths: readonly number[]): string[] {
  const starts = [first];
  for (const days of lengths) {
    starts.push(plusDays(starts[starts.length - 1], days));
  }
  return starts;
}

/** A log of cycles of `lengths` days, and the last day a period started. */
function cyclesOf(lengths: readonly number[]): { log: CycleLog; last: string } {
  const starts = startsFrom("2026-01-01", lengths);
  return { log: logOf(...starts), last: starts[starts.length - 1] };
}

// Two full cycles, of 28 and of 30 days; the last period started on
// 28 February.
const REGULAR = logOf("2026-01-01", "2026-01-29", "2026-02-28");
const TODAY = "2026-03-12";

describe("the next period", () => {
  test("the mean of her full cycles from the last start", () => {
    expect(cycleLengths(["2026-01-01", "2026-01-29", "2026-02-28"])).toEqual([28, 30]);
    expect(cycleEstimates(REGULAR, TODAY, ALL)).toEqual({
      lastStart: "2026-02-28",
      cyclesUsed: 2,
      cycleDays: 29,
      next: { kind: "date", day: "2026-03-29", counted: false },
      ovulation: { from: "2026-03-15", to: "2026-03-15" },
      fertile: { from: "2026-03-10", to: "2026-03-15" },
    });
  });

  test("up to 3 days between the shortest and the longest: a date", () => {
    const { log, last } = cyclesOf([28, 31]);
    const now = cycleEstimates(log, plusDays(last, 5), ALL);
    // 29.5 days: 30.
    expect(now.next).toEqual({ kind: "date", day: plusDays(last, 30), counted: false });
    expect(now.cycleDays).toBe(30);
  });

  test("from 4 to 9 days: from the shortest to the longest", () => {
    const four = cyclesOf([28, 32]);
    expect(cycleEstimates(four.log, plusDays(four.last, 5), ALL).next).toEqual({
      kind: "range",
      from: plusDays(four.last, 28),
      to: plusDays(four.last, 32),
    });
    const nine = cyclesOf([26, 35]);
    expect(cycleEstimates(nine.log, plusDays(nine.last, 5), ALL)).toEqual({
      lastStart: nine.last,
      cyclesUsed: 2,
      cycleDays: 31,
      next: {
        kind: "range",
        from: plusDays(nine.last, 26),
        to: plusDays(nine.last, 35),
      },
      ovulation: { from: plusDays(nine.last, 12), to: plusDays(nine.last, 21) },
      fertile: { from: plusDays(nine.last, 7), to: plusDays(nine.last, 21) },
    });
  });

  test("the mean is of her last 6 full cycles, not of the older ones", () => {
    const { log, last } = cyclesOf([20, 30, 30, 30, 30, 30, 30]);
    const now = cycleEstimates(log, plusDays(last, 5), ALL);
    // With the cycle of 20 days there would be 10 between them: no estimate.
    expect(now.cyclesUsed).toBe(6);
    expect(now.next).toEqual({ kind: "date", day: plusDays(last, 30), counted: false });
  });
});

describe("not enough data instead of a made-up date", () => {
  test("no period marked: nothing", () => {
    expect(cycleEstimates(NO_CYCLE_LOG, TODAY, ALL)).toEqual({
      lastStart: null,
      cyclesUsed: 0,
      cycleDays: null,
      next: { kind: "none", why: "noStart" },
      ovulation: null,
      fertile: null,
    });
  });

  test("one start: 28 days counted and said so, no ovulation, no fertile days", () => {
    expect(cycleEstimates(logOf("2026-03-01"), TODAY, ALL)).toEqual({
      lastStart: "2026-03-01",
      cyclesUsed: 0,
      cycleDays: 28,
      next: { kind: "date", day: "2026-03-29", counted: true },
      ovulation: null,
      fertile: null,
    });
  });

  test("one full cycle only: still 28 days, not that cycle's own", () => {
    // 35 days from 1 January to 5 February.
    const now = cycleEstimates(logOf("2026-01-01", "2026-02-05"), "2026-02-10", ALL);
    expect(now).toEqual({
      lastStart: "2026-02-05",
      cyclesUsed: 1,
      cycleDays: 28,
      next: { kind: "date", day: "2026-03-05", counted: true },
      ovulation: null,
      fertile: null,
    });
  });

  test("irregular cycles, over 9 days apart: no estimate of any kind", () => {
    const { log, last } = cyclesOf([26, 36]);
    expect(cycleEstimates(log, plusDays(last, 5), ALL)).toEqual({
      lastStart: last,
      cyclesUsed: 2,
      cycleDays: null,
      next: { kind: "none", why: "irregular" },
      ovulation: null,
      fertile: null,
    });
    const wide = cyclesOf([24, 28, 45, 31, 22, 38]);
    expect(cycleEstimates(wide.log, plusDays(wide.last, 5), ALL).next).toEqual({
      kind: "none",
      why: "irregular",
    });
  });

  test("months missing in the middle: the gap is not a cycle", () => {
    // Five months not marked between two regular stretches.
    const { log, last } = cyclesOf([28, 150, 29, 27]);
    expect(usedLengths(startsFrom("2026-01-01", [28, 150, 29, 27]))).toEqual([
      28, 29, 27,
    ]);
    const now = cycleEstimates(log, plusDays(last, 5), ALL);
    expect(now.cyclesUsed).toBe(3);
    expect(now.next).toEqual({ kind: "date", day: plusDays(last, 28), counted: false });
  });

  test("a start marked twice by mistake is not a cycle either", () => {
    const { log, last } = cyclesOf([28, 10, 29]);
    const now = cycleEstimates(log, plusDays(last, 5), ALL);
    expect(now.cyclesUsed).toBe(2);
    expect(now.next).toEqual({ kind: "date", day: plusDays(last, 29), counted: false });
  });

  test("cycles of 15 and of 60 days count, of 14 and of 61 do not", () => {
    expect(usedLengths(startsFrom("2026-01-01", [15, 60, 14, 61]))).toEqual([15, 60]);
    const none = cyclesOf([14, 61, 14]);
    const now = cycleEstimates(none.log, plusDays(none.last, 5), ALL);
    expect(now.cyclesUsed).toBe(0);
    expect(now.next).toEqual({
      kind: "date",
      day: plusDays(none.last, 28),
      counted: true,
    });
    expect(now.ovulation).toBeNull();
  });

  test("a gap and one cycle after it: back to 28 days counted", () => {
    const { log, last } = cyclesOf([150, 27]);
    const now = cycleEstimates(log, plusDays(last, 5), ALL);
    expect(now.cyclesUsed).toBe(1);
    expect(now.next).toEqual({ kind: "date", day: plusDays(last, 28), counted: true });
    expect(now.ovulation).toBeNull();
    expect(now.fertile).toBeNull();
  });

  test("months missing at the end: over 60 days from the last start, nothing", () => {
    // 60 days from 28 February is 29 April.
    expect(cycleEstimates(REGULAR, "2026-04-29", ALL).next).toEqual({
      kind: "date",
      day: "2026-03-29",
      counted: false,
    });
    expect(cycleEstimates(REGULAR, "2026-04-30", ALL)).toEqual({
      lastStart: "2026-02-28",
      cyclesUsed: 2,
      cycleDays: null,
      next: { kind: "none", why: "quiet" },
      ovulation: null,
      fertile: null,
    });
    // The 28 days counted stop there too.
    const one = logOf("2026-03-01");
    expect(cycleEstimates(one, "2026-04-30", ALL).next.kind).toBe("date");
    expect(cycleEstimates(one, "2026-05-01", ALL).next).toEqual({
      kind: "none",
      why: "quiet",
    });
  });

  test("a day that does not read is no day to count from", () => {
    for (const today of ["", "today", "2026-02-30", "2026-03-12T10:00:00Z"]) {
      expect(cycleEstimates(REGULAR, today, ALL).next).toEqual({
        kind: "none",
        why: "quiet",
      });
    }
  });
});

describe("never «late»", () => {
  test("an estimate stays on its date when the date has gone by", () => {
    const before = cycleEstimates(REGULAR, "2026-03-20", ALL);
    const onTheDay = cycleEstimates(REGULAR, "2026-03-29", ALL);
    const after = cycleEstimates(REGULAR, "2026-04-10", ALL);
    expect(onTheDay).toEqual(before);
    expect(after).toEqual(before);
    expect(after.next).toEqual({ kind: "date", day: "2026-03-29", counted: false });
  });

  test("nothing in what the estimates give says a period is late", () => {
    const { log, last } = cyclesOf([28, 32]);
    const given = [
      cycleEstimates(REGULAR, "2026-04-10", ALL),
      cycleEstimates(log, plusDays(last, 40), ALL),
      cycleEstimates(logOf("2026-03-01"), "2026-04-20", ALL),
      cycleEstimates(REGULAR, "2026-06-01", ALL),
      dayOfCycle(REGULAR, "2026-04-10", "2026-04-10", ALL),
      dayOfCycle(logOf("2026-03-01"), "2026-04-20", "2026-04-20", ALL),
    ];
    expect(Object.keys(given[0] ?? {}).sort()).toEqual(
      ["cycleDays", "cyclesUsed", "fertile", "lastStart", "next", "ovulation"].sort(),
    );
    expect(JSON.stringify(given)).not.toMatch(/late|overdue|delay|missed|behind/i);
  });
});

describe("ovulation and fertile days", () => {
  test("14 days before the next period; the 5 days before it and that day", () => {
    const now = cycleEstimates(REGULAR, TODAY, ALL);
    expect(now.ovulation).toEqual({ from: "2026-03-15", to: "2026-03-15" });
    expect(now.fertile).toEqual({ from: "2026-03-10", to: "2026-03-15" });
  });

  test("the band of the fertile days is off until its own switch is on", () => {
    const now = cycleEstimates(REGULAR, TODAY, { understood: true });
    expect(now.ovulation).toEqual({ from: "2026-03-15", to: "2026-03-15" });
    expect(now.fertile).toBeNull();
  });

  test("neither shows until «I understand» was pressed; the next period does", () => {
    const now = cycleEstimates(REGULAR, TODAY, {
      understood: false,
      fertileDays: true,
    });
    expect(now.ovulation).toBeNull();
    expect(now.fertile).toBeNull();
    expect(now.next).toEqual({ kind: "date", day: "2026-03-29", counted: false });
  });

  test("the fertile days of a short cycle start on its first day", () => {
    const { log, last } = cyclesOf([16, 16]);
    const now = cycleEstimates(log, plusDays(last, 1), ALL);
    expect(now.ovulation).toEqual({ from: plusDays(last, 2), to: plusDays(last, 2) });
    expect(now.fertile).toEqual({ from: last, to: plusDays(last, 2) });
  });
});

describe("time zones and changes of clock", () => {
  // In seven zones, each in a Node of its own: estimatesZones.test.ts.
  test("cycles across a change of clock count their days of the calendar", () => {
    // Across the last Sunday of March, when Europe's clocks go forward.
    const spring = logOf("2026-03-01", "2026-03-29", "2026-04-26");
    expect(cycleEstimates(spring, "2026-05-01", ALL)).toEqual({
      lastStart: "2026-04-26",
      cyclesUsed: 2,
      cycleDays: 28,
      next: { kind: "date", day: "2026-05-24", counted: false },
      ovulation: { from: "2026-05-10", to: "2026-05-10" },
      fertile: { from: "2026-05-05", to: "2026-05-10" },
    });
    // Across 25 October and 1 November, when they go back.
    const autumn = logOf("2026-10-04", "2026-11-01", "2026-11-29");
    expect(cycleEstimates(autumn, "2026-12-01", ALL).next).toEqual({
      kind: "date",
      day: "2026-12-27",
      counted: false,
    });
  });

  test("a start the phone's calendar has not reached yet still counts", () => {
    // Marked on the 28th, then a flight west: the phone shows the 27th.
    const log = withPeriodStart(REGULAR, "2026-03-28");
    const now = cycleEstimates(log, "2026-03-27", ALL);
    expect(now.lastStart).toBe("2026-03-28");
    // 28, 30 and 28 days: 29.
    expect(now.next).toEqual({ kind: "date", day: "2026-04-26", counted: false });
    expect(dayOfCycle(log, "2026-03-28", "2026-03-27", ALL)).toEqual({
      n: 1,
      phase: "period",
      estimated: false,
    });
  });
});

describe("the day of the cycle and its phase", () => {
  const at = (day: string, log: CycleLog = REGULAR, shown: Shown = ALL) =>
    dayOfCycle(log, day, TODAY, shown);

  test("day 1 is the day a period started", () => {
    expect(at("2026-02-28")).toEqual({ n: 1, phase: "period", estimated: false });
    expect(at("2026-01-01")).toEqual({ n: 1, phase: "period", estimated: false });
  });

  test("before the first start marked, and on what is not a day: nothing", () => {
    expect(at("2025-12-31")).toBeNull();
    expect(at("2026-02-30")).toBeNull();
    expect(dayOfCycle(NO_CYCLE_LOG, TODAY, TODAY, ALL)).toBeNull();
  });

  test("a period with no end marked counts 5 days, as an estimate", () => {
    expect(periodDays(REGULAR)).toBe(5);
    expect(at("2026-03-01")).toEqual({ n: 2, phase: "period", estimated: true });
    expect(at("2026-03-04")).toEqual({ n: 5, phase: "period", estimated: true });
    expect(at("2026-03-05")).toEqual({ n: 6, phase: "follicular", estimated: true });
  });

  test("or the days her periods usually last, once she marked an end", () => {
    let log = withPeriodEnd(REGULAR, "2026-01-03");
    log = withPeriodEnd(log, "2026-01-31");
    expect(periodDays(log)).toBe(3);
    expect(at("2026-03-02", log)).toEqual({ n: 3, phase: "period", estimated: true });
    expect(at("2026-03-03", log)).toEqual({
      n: 4,
      phase: "follicular",
      estimated: true,
    });
    // 3 days and 6 days: 4.5, counted as 5.
    expect(
      periodDays(withPeriodEnd(withPeriodEnd(REGULAR, "2026-01-03"), "2026-02-03")),
    ).toBe(5);
  });

  test("the days she marked are her period, and no estimate", () => {
    const ended = withPeriodEnd(REGULAR, "2026-03-03");
    expect(at("2026-03-02", ended)).toEqual({
      n: 3,
      phase: "period",
      estimated: false,
    });
    expect(at("2026-03-03", ended)).toEqual({
      n: 4,
      phase: "period",
      estimated: false,
    });
    expect(at("2026-03-04", ended)).toEqual({
      n: 5,
      phase: "follicular",
      estimated: true,
    });
    const flow = withFlow(REGULAR, "2026-03-20", "light");
    expect(at("2026-03-20", flow)).toEqual({
      n: 21,
      phase: "period",
      estimated: false,
    });
  });

  test("follicular, ovulation, luteal: around the estimated ovulation", () => {
    expect(at("2026-03-14")).toEqual({ n: 15, phase: "follicular", estimated: true });
    expect(at("2026-03-15")).toEqual({ n: 16, phase: "ovulation", estimated: true });
    expect(at("2026-03-16")).toEqual({ n: 17, phase: "luteal", estimated: true });
    expect(at("2026-03-28")).toEqual({ n: 29, phase: "luteal", estimated: true });
  });

  test("from the day the next period is estimated on, only the number", () => {
    expect(at("2026-03-29")).toEqual({ n: 30, phase: null, estimated: false });
    expect(at("2026-04-20")).toEqual({ n: 52, phase: null, estimated: false });
  });

  test("with a span of days, the ovulation is the whole span", () => {
    const { log, last } = cyclesOf([28, 32]);
    const on = (days: number) =>
      dayOfCycle(log, plusDays(last, days), plusDays(last, 5), ALL);
    expect(on(13)).toEqual({ n: 14, phase: "follicular", estimated: true });
    expect(on(14)).toEqual({ n: 15, phase: "ovulation", estimated: true });
    expect(on(18)).toEqual({ n: 19, phase: "ovulation", estimated: true });
    expect(on(19)).toEqual({ n: 20, phase: "luteal", estimated: true });
    expect(on(27)).toEqual({ n: 28, phase: "luteal", estimated: true });
    // The next period may have started: from here, the number only.
    expect(on(28)).toEqual({ n: 29, phase: null, estimated: false });
  });

  test("a cycle that is over is read from the start that came", () => {
    // 29 January to 28 February, 30 days: the ovulation on 14 February.
    expect(at("2026-02-13")).toEqual({ n: 16, phase: "follicular", estimated: true });
    expect(at("2026-02-14")).toEqual({ n: 17, phase: "ovulation", estimated: true });
    expect(at("2026-02-15")).toEqual({ n: 18, phase: "luteal", estimated: true });
    expect(at("2026-02-27")).toEqual({ n: 30, phase: "luteal", estimated: true });
    // 1 to 29 January, 28 days: on the 15th.
    expect(at("2026-01-15")).toEqual({ n: 15, phase: "ovulation", estimated: true });
    expect(at("2026-01-30")).toEqual({ n: 2, phase: "period", estimated: true });
  });

  test("with fewer than two full cycles: the number, and the days she marked", () => {
    const one = logOf("2026-03-01");
    expect(at("2026-03-01", one)).toEqual({ n: 1, phase: "period", estimated: false });
    expect(at("2026-03-02", one)).toEqual({ n: 2, phase: null, estimated: false });
    expect(at("2026-03-12", one)).toEqual({ n: 12, phase: null, estimated: false });
    const flow = withFlow(one, "2026-03-02", "medium");
    expect(at("2026-03-02", flow)).toEqual({ n: 2, phase: "period", estimated: false });
  });

  test("until «I understand» was pressed: no estimated phase", () => {
    const shown = { understood: false, fertileDays: true };
    expect(at("2026-03-16", REGULAR, shown)).toEqual({
      n: 17,
      phase: null,
      estimated: false,
    });
    expect(at("2026-03-01", REGULAR, shown)).toEqual({
      n: 2,
      phase: null,
      estimated: false,
    });
    expect(at("2026-02-14", REGULAR, shown)).toEqual({
      n: 17,
      phase: null,
      estimated: false,
    });
    expect(at("2026-02-28", REGULAR, shown)).toEqual({
      n: 1,
      phase: "period",
      estimated: false,
    });
  });

  test("with irregular cycles: no estimated phase, in the cycles gone by too", () => {
    const { log, last } = cyclesOf([26, 36]);
    const today = plusDays(last, 5);
    expect(dayOfCycle(log, "2026-01-15", today, ALL)).toEqual({
      n: 15,
      phase: null,
      estimated: false,
    });
    expect(dayOfCycle(log, plusDays(last, 3), today, ALL)).toEqual({
      n: 4,
      phase: null,
      estimated: false,
    });
    expect(dayOfCycle(log, last, today, ALL)).toEqual({
      n: 1,
      phase: "period",
      estimated: false,
    });
  });

  test("over 60 days after a start there is no day of the cycle", () => {
    const one = logOf("2026-01-01");
    // 60 days from 1 January is 2 March.
    expect(dayOfCycle(one, "2026-03-02", "2026-03-05", ALL)).toEqual({
      n: 61,
      phase: null,
      estimated: false,
    });
    expect(dayOfCycle(one, "2026-03-03", "2026-03-05", ALL)).toBeNull();
    // And once the last start is that old, the phases of before stop too.
    expect(dayOfCycle(REGULAR, "2026-03-16", "2026-06-01", ALL)).toEqual({
      n: 17,
      phase: null,
      estimated: false,
    });
  });

  test("months not marked are not one long cycle with phases", () => {
    // 153 days from 29 January to 1 July.
    const log = logOf(
      "2026-01-01",
      "2026-01-29",
      "2026-07-01",
      "2026-07-29",
      "2026-08-26",
    );
    const on = (day: string) => dayOfCycle(log, day, "2026-09-01", ALL);
    expect(on("2026-02-10")).toEqual({ n: 13, phase: null, estimated: false });
    expect(on("2026-04-15")).toBeNull();
    expect(on("2026-07-15")).toEqual({ n: 15, phase: "ovulation", estimated: true });
    expect(on("2026-01-15")).toEqual({ n: 15, phase: "ovulation", estimated: true });
  });
});
