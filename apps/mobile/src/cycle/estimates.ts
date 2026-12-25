import type { LocalDay } from "../nutrition/localDay";
import { daysBetween, isCalendarDay, plusDays } from "./calendarDay";
import {
  type CycleLog,
  isMarkedPeriodDay,
  markedPeriods,
  periodStarts,
} from "./cycleLog";
import { FERTILE_DAYS_ON } from "./cycleSwitch";

/**
 * The estimates of «My cycle» (TASK-673 part A1, ADR-0491, the user's
 * choices 5, 5b, 5c and 12): counts with fixed rules on the dates she
 * marked. No sensor, no measure, no AI, and nothing here reads the clock:
 * the caller says which day today is.
 *
 * - The next period: the last day a period started plus the mean of her
 *   last full cycles (6 at most). A full cycle goes from one start to the
 *   next; one under 15 or over 60 days stays out of the mean (a day not
 *   marked, most likely: a guard of the count, not a medical judgment).
 * - With fewer than two such cycles MuW counts 28 days and says so, and
 *   gives no ovulation, no fertile days and no estimated phase.
 * - Up to 3 days between her shortest and her longest cycle: a date. From 4
 *   to 9: the days from the shortest to the longest. Over 9: no estimate.
 * - Over 60 days from the last start marked: no estimate. Before that an
 *   estimate stays on its date when the date has gone by: nothing here
 *   says whether a period is late.
 * - Ovulation: 14 days before the next period. Fertile days: the 5 days
 *   before it and that day.
 *
 * The 9 days are the widest difference between the shortest and the longest
 * cycle that FIGO calls regular (ages 18–25 and 42–45; 7 days from 26 to
 * 41): Jain V, Munro MG, Critchley HOD, «Contemporary evaluation of women
 * and girls with abnormal uterine bleeding: FIGO Systems 1 and 2», Int J
 * Gynaecol Obstet 2023;162(Suppl 2):29–42, doi:10.1002/ijgo.14946, read at
 * pmc.ncbi.nlm.nih.gov/articles/PMC10952771 on 2026-12-23. MuW does not ask
 * the age, so it takes the widest of the three.
 */

/** The days counted to the next period until she has two full cycles. */
export const COUNTED_DAYS = 28;
/** The mean is of her last full cycles, this many at most. */
export const CYCLES_USED = 6;
/** A full cycle shorter or longer than this stays out of the mean. */
export const CYCLE_DAYS = { min: 15, max: 60 } as const;
/** Up to this many days between her shortest and longest cycle: a date. */
export const DATE_SPREAD_DAYS = 3;
/** Up to this many: the days from the shortest to the longest; over it, no
 * estimate (FIGO, above). */
export const RANGE_SPREAD_DAYS = 9;
/** This many days after the last start marked, the estimates stop. */
export const QUIET_AFTER_DAYS = 60;
/** The estimated ovulation comes this many days before the next period. */
export const OVULATION_BEFORE_DAYS = 14;
/** The estimated fertile days: this many before the ovulation, and its day. */
export const FERTILE_BEFORE_DAYS = 5;
/** A period with no end marked counts this many days until she has marked
 * the end of one. */
export const PERIOD_DAYS = 5;

/** What the screens may show beside the next period. */
export type Shown = {
  /** «I understand» was pressed on the first screen (choice 5c): without it
   * no ovulation, no fertile days and no estimated phase. */
  understood: boolean;
  /** The band of the fertile days: FERTILE_DAYS_ON, unless a test says
   * otherwise. */
  fertileDays?: boolean;
};

/** Why there is no estimate: no start was ever marked, the last one is over
 * 60 days old, or her cycles are over 9 days apart. */
export type NoEstimate = "noStart" | "quiet" | "irregular";

/** Days of the calendar, both counted in; one day when they are the same. */
export type DaySpan = { from: LocalDay; to: LocalDay };

export type NextPeriod =
  | { kind: "none"; why: NoEstimate }
  /** `counted`: 28 days were counted, her own cycles are not enough yet. */
  | { kind: "date"; day: LocalDay; counted: boolean }
  | { kind: "range"; from: LocalDay; to: LocalDay };

export type CycleEstimates = {
  /** The last day a period started; null with none marked. */
  lastStart: LocalDay | null;
  /** How many of her full cycles the mean is from. */
  cyclesUsed: number;
  /** The days counted from the last start to the next period: her mean, or
   * 28; null with no estimate. */
  cycleDays: number | null;
  next: NextPeriod;
  /** Null with fewer than two cycles used, with no estimate, and until she
   * pressed «I understand». */
  ovulation: DaySpan | null;
  /** Null as the ovulation, and while FERTILE_DAYS_ON is off. */
  fertile: DaySpan | null;
};

/** The days of each full cycle, oldest first: from a start to the next. */
export function cycleLengths(starts: readonly LocalDay[]): number[] {
  return starts.slice(1).map((start, index) => daysBetween(starts[index], start));
}

/** The cycles the mean is from: the last 6 full ones, without those under
 * 15 or over 60 days. */
export function usedLengths(starts: readonly LocalDay[]): number[] {
  return cycleLengths(starts)
    .slice(-CYCLES_USED)
    .filter((days) => days >= CYCLE_DAYS.min && days <= CYCLE_DAYS.max);
}

function meanOf(values: readonly number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** The later of the two days. */
function later(a: LocalDay, b: LocalDay): LocalDay {
  return a > b ? a : b;
}

/**
 * The estimates on `today`, the day the phone's calendar shows. A start
 * marked on a day the phone has not reached yet (a flight west, a clock set
 * back) counts like the others: the estimates never go back to an older
 * start because of the clock.
 */
export function cycleEstimates(
  log: CycleLog,
  today: LocalDay,
  shown: Shown,
): CycleEstimates {
  const starts = periodStarts(log);
  const lastStart = starts[starts.length - 1] ?? null;
  const used = usedLengths(starts);
  const none = (why: NoEstimate): CycleEstimates => ({
    lastStart,
    cyclesUsed: used.length,
    cycleDays: null,
    next: { kind: "none", why },
    ovulation: null,
    fertile: null,
  });
  if (lastStart === null) {
    return none("noStart");
  }
  // A day that does not read is no day to count from: no date is made up.
  if (!isCalendarDay(today) || daysBetween(lastStart, today) > QUIET_AFTER_DAYS) {
    return none("quiet");
  }
  if (used.length < 2) {
    return {
      lastStart,
      cyclesUsed: used.length,
      cycleDays: COUNTED_DAYS,
      next: { kind: "date", day: plusDays(lastStart, COUNTED_DAYS), counted: true },
      ovulation: null,
      fertile: null,
    };
  }
  const shortest = Math.min(...used);
  const longest = Math.max(...used);
  if (longest - shortest > RANGE_SPREAD_DAYS) {
    return none("irregular");
  }
  const mean = meanOf(used);
  const next: DaySpan =
    longest - shortest <= DATE_SPREAD_DAYS
      ? { from: plusDays(lastStart, mean), to: plusDays(lastStart, mean) }
      : { from: plusDays(lastStart, shortest), to: plusDays(lastStart, longest) };
  const ovulation: DaySpan = {
    from: plusDays(next.from, -OVULATION_BEFORE_DAYS),
    to: plusDays(next.to, -OVULATION_BEFORE_DAYS),
  };
  const fertile: DaySpan = {
    // Never before the cycle they are of: a short cycle starts them on its
    // first day.
    from: later(plusDays(ovulation.from, -FERTILE_BEFORE_DAYS), lastStart),
    to: ovulation.to,
  };
  return {
    lastStart,
    cyclesUsed: used.length,
    cycleDays: mean,
    next:
      next.from === next.to
        ? { kind: "date", day: next.from, counted: false }
        : { kind: "range", from: next.from, to: next.to },
    ovulation: shown.understood ? ovulation : null,
    fertile:
      shown.understood && (shown.fertileDays ?? FERTILE_DAYS_ON) ? fertile : null,
  };
}

/** The days a period with no end marked counts: the mean of the periods she
 * marked the end of (the last 6), 5 until there is one. */
export function periodDays(log: CycleLog): number {
  const lengths = markedPeriods(log)
    .flatMap((period) =>
      period.end === null ? [] : [daysBetween(period.start, period.end) + 1],
    )
    .slice(-CYCLES_USED);
  return lengths.length === 0 ? PERIOD_DAYS : Math.max(1, meanOf(lengths));
}

export const PHASES = ["period", "follicular", "ovulation", "luteal"] as const;
export type Phase = (typeof PHASES)[number];

export type DayOfCycle = {
  /** The day of the cycle: 1 on the day a period started. */
  n: number;
  /** Null when MuW has nothing to say of the day but its number. */
  phase: Phase | null;
  /** False only for a day of her period she marked: that is what she
   * wrote. Every other phase is an estimate, and says so. */
  estimated: boolean;
};

/**
 * What `day` is in her cycle, seen on `today`; null before the first start
 * marked and over 60 days after the last one before it.
 *
 * «Period» on the days she marked is what she wrote, with or without
 * estimates. The other phases are estimates and come only with an estimated
 * ovulation (two full cycles, not too far apart, «I understand» pressed): a
 * period with no end marked counts her usual days, then the follicular
 * phase to the day before the ovulation, the ovulation, and the luteal
 * phase to the day before the next period. From the first day the next
 * period is estimated on, only the number of the day is left: nothing says
 * whether a period is late.
 */
export function dayOfCycle(
  log: CycleLog,
  day: LocalDay,
  today: LocalDay,
  shown: Shown,
): DayOfCycle | null {
  if (!isCalendarDay(day)) {
    return null;
  }
  const starts = periodStarts(log);
  // The cycle `day` is in: from the last start that is not after it.
  const index = starts.filter((one) => one <= day).length - 1;
  if (index < 0) {
    return null;
  }
  const start = starts[index];
  const since = daysBetween(start, day);
  if (since > QUIET_AFTER_DAYS) {
    return null;
  }
  const n = since + 1;
  if (isMarkedPeriodDay(log, day)) {
    return { n, phase: "period", estimated: false };
  }
  const numberOnly: DayOfCycle = { n, phase: null, estimated: false };
  const now = cycleEstimates(log, today, shown);
  if (now.ovulation === null || now.next.kind === "none") {
    return numberOnly;
  }
  const nextStart = starts[index + 1];
  let ovulation: DaySpan;
  // The first day of the next period: marked, or estimated.
  let until: LocalDay;
  if (nextStart === undefined) {
    ovulation = now.ovulation;
    until = now.next.kind === "date" ? now.next.day : now.next.from;
  } else {
    // A cycle that is over has its own days: the ovulation is estimated
    // from the start that came, not from the mean.
    const days = daysBetween(start, nextStart);
    if (days < CYCLE_DAYS.min || days > CYCLE_DAYS.max) {
      return numberOnly;
    }
    const at = plusDays(nextStart, -OVULATION_BEFORE_DAYS);
    ovulation = { from: at, to: at };
    until = nextStart;
  }
  if (day >= until) {
    return numberOnly;
  }
  const open = markedPeriods(log).some(
    (period) => period.start === start && period.end === null,
  );
  if (open && since < periodDays(log)) {
    return { n, phase: "period", estimated: true };
  }
  if (day < ovulation.from) {
    return { n, phase: "follicular", estimated: true };
  }
  return { n, phase: day <= ovulation.to ? "ovulation" : "luteal", estimated: true };
}
