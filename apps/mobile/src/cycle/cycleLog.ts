import type { LocalDay } from "../nutrition/localDay";
import { isCalendarDay } from "./calendarDay";

/**
 * The log of «My cycle» (TASK-673 part A1, ADR-0491, the user's choice 4):
 * for each day the user writes, whether a period started or ended on it,
 * the flow in three levels, the symptoms out of eight and a note. All of it
 * is hers to leave out, but the day a period started: the estimates count
 * from there.
 *
 * Here the log is a value and nothing else: what a day holds, what of a
 * kept file still reads, which periods were marked. Where it is kept is in
 * `cycleStore.ts`.
 *
 * A day is a day of the calendar, «2026-03-10», and never a moment: a
 * change of time zone or of clock moves none (`calendarDay.ts`).
 */

/** The user's choice 4: the flow in three levels. */
export const FLOWS = ["light", "medium", "heavy"] as const;
export type Flow = (typeof FLOWS)[number];

/** The user's choice 4: the eight symptoms that change how one trains. A
 * short list on purpose, not a medical diary. */
export const SYMPTOMS = [
  "cramps",
  "headache",
  "tired",
  "bloating",
  "backPain",
  "soreBreasts",
  "lowMood",
  "poorSleep",
] as const;
export type Symptom = (typeof SYMPTOMS)[number];

/** The longest note of a day, in characters. */
export const NOTE_MAX = 500;

export type CycleDay = {
  day: LocalDay;
  /** «Period started» was marked on this day. */
  start: boolean;
  /** «Period ended» was marked on this day. */
  end: boolean;
  flow: Flow | null;
  /** In the order of SYMPTOMS, each once. */
  symptoms: readonly Symptom[];
  /** Empty with none. */
  note: string;
};

/** The days written, oldest first, one entry a day; a day with nothing
 * written is not kept. */
export type CycleLog = { readonly days: readonly CycleDay[] };

export const NO_CYCLE_LOG: CycleLog = { days: [] };

export function isFlow(value: unknown): value is Flow {
  return FLOWS.includes(value as Flow);
}

export function isSymptom(value: unknown): value is Symptom {
  return SYMPTOMS.includes(value as Symptom);
}

function symptomsFrom(value: unknown): Symptom[] {
  const marked = Array.isArray(value) ? value : [];
  return SYMPTOMS.filter((symptom) => marked.includes(symptom));
}

function noteFrom(value: unknown): string {
  // By characters, not by halves of one: an emoji is never cut in two.
  return typeof value === "string" ? [...value.trim()].slice(0, NOTE_MAX).join("") : "";
}

function emptyDay(day: LocalDay): CycleDay {
  return { day, start: false, end: false, flow: null, symptoms: [], note: "" };
}

function isEmpty(entry: CycleDay): boolean {
  return (
    !entry.start &&
    !entry.end &&
    entry.flow === null &&
    entry.symptoms.length === 0 &&
    entry.note === ""
  );
}

/** What of `item` is a day of the log: each field that does not read is as
 * not written; null when the day itself is not a day of the calendar. */
function dayFrom(item: unknown): CycleDay | null {
  if (typeof item !== "object" || item === null) {
    return null;
  }
  const raw = item as Record<string, unknown>;
  if (!isCalendarDay(raw.day)) {
    return null;
  }
  return {
    day: raw.day,
    start: raw.start === true,
    end: raw.end === true,
    flow: isFlow(raw.flow) ? raw.flow : null,
    symptoms: symptomsFrom(raw.symptoms),
    note: noteFrom(raw.note),
  };
}

function inOrder(days: Iterable<CycleDay>): CycleDay[] {
  return [...days].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** What of `data` is a log: an entry that does not read is left out and the
 * others stay; of two entries of one day the later one counts. */
export function cycleLogFrom(data: unknown): CycleLog {
  if (typeof data !== "object" || data === null) {
    return NO_CYCLE_LOG;
  }
  const list = (data as Record<string, unknown>).days;
  if (!Array.isArray(list)) {
    return NO_CYCLE_LOG;
  }
  const byDay = new Map<LocalDay, CycleDay>();
  for (const item of list) {
    const entry = dayFrom(item);
    if (entry !== null) {
      byDay.set(entry.day, entry);
    }
  }
  return { days: inOrder([...byDay.values()].filter((entry) => !isEmpty(entry))) };
}

/** What is written on `day`; nothing, when nothing is. */
export function cycleDayOf(log: CycleLog, day: LocalDay): CycleDay {
  return log.days.find((entry) => entry.day === day) ?? emptyDay(day);
}

/** The log with `change` written on `day`: only the fields given change. A
 * day left with nothing written leaves the log; a day that is not a day of
 * the calendar changes nothing. */
export function withCycleDay(
  log: CycleLog,
  day: LocalDay,
  change: Partial<Omit<CycleDay, "day">>,
): CycleLog {
  if (!isCalendarDay(day)) {
    return log;
  }
  const others = log.days.filter((entry) => entry.day !== day);
  const next = dayFrom({ ...cycleDayOf(log, day), ...change, day });
  return next === null || isEmpty(next)
    ? { days: others }
    : { days: inOrder([...others, next]) };
}

/** «Period started» on `day`; `on` false takes the mark away. */
export function withPeriodStart(log: CycleLog, day: LocalDay, on = true): CycleLog {
  return withCycleDay(log, day, { start: on });
}

/** «Period ended» on `day`; `on` false takes the mark away. */
export function withPeriodEnd(log: CycleLog, day: LocalDay, on = true): CycleLog {
  return withCycleDay(log, day, { end: on });
}

/** The flow of `day`; null takes it away. */
export function withFlow(log: CycleLog, day: LocalDay, flow: Flow | null): CycleLog {
  return withCycleDay(log, day, { flow });
}

/** `symptom` marked on `day`, or no longer; the day's others stay. */
export function withSymptom(
  log: CycleLog,
  day: LocalDay,
  symptom: Symptom,
  on: boolean,
): CycleLog {
  const others = cycleDayOf(log, day).symptoms.filter((one) => one !== symptom);
  return withCycleDay(log, day, { symptoms: on ? [...others, symptom] : others });
}

/** The note of `day`; an empty one takes it away. */
export function withNote(log: CycleLog, day: LocalDay, note: string): CycleLog {
  return withCycleDay(log, day, { note });
}

/** The days a period started on, oldest first. */
export function periodStarts(log: CycleLog): LocalDay[] {
  return log.days.filter((entry) => entry.start).map((entry) => entry.day);
}

/** A period as it was marked: its end is null while none is marked. */
export type MarkedPeriod = { start: LocalDay; end: LocalDay | null };

/** The periods marked, oldest first: each start with the first end marked
 * from that day on and before the next start. An end with no start before
 * it belongs to no period. */
export function markedPeriods(log: CycleLog): MarkedPeriod[] {
  const starts = periodStarts(log);
  const ends = log.days.filter((entry) => entry.end).map((entry) => entry.day);
  return starts.map((start, index) => {
    const next = starts[index + 1];
    const end = ends.find((day) => day >= start && (next === undefined || day < next));
    return { start, end: end ?? null };
  });
}

/** Whether she marked `day` as a day of her period: a day a period started
 * on, a day from a start to its marked end, or a day with a flow. What she
 * wrote, not an estimate. */
export function isMarkedPeriodDay(log: CycleLog, day: LocalDay): boolean {
  const entry = cycleDayOf(log, day);
  if (entry.start || entry.flow !== null) {
    return true;
  }
  return markedPeriods(log).some(
    (period) => period.end !== null && period.start <= day && day <= period.end,
  );
}
