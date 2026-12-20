import { onOwnerChange } from "../account/currentOwner";
import { isLocalDay, type LocalDay } from "../nutrition/localDay";
import { ownedKept } from "../storage/ownedKept";
import { daysBetween } from "./weighIns";

/**
 * The body measurements (TASK-624, ADR-0397 precisazione 12): waist, hips,
 * chest, arm and thigh, each written when the user wants, one a day, beside
 * the weigh-ins. No goal, no «ideal», no congratulations.
 *
 * Body data, like the weigh-ins: kept for the account signed in
 * (`ownedKept`), never sent to the server, never seen by another account on
 * the same phone, and deleted with the account (phoneOwners.ts). In a file
 * of its own: an older app writing `weigh-ins.json` back would drop a field
 * it does not know.
 */

/** The user's choice of 2026-12-18, «Sì, le cinque»: one arm, one thigh. */
export const MEASURES = ["waist", "hips", "chest", "arm", "thigh"] as const;
export type Measure = (typeof MEASURES)[number];

/** What each measurement can be, in centimetres: a number outside is a
 * mistake of typing, not a body. */
export const MEASURE_CM: Readonly<Record<Measure, { min: number; max: number }>> = {
  waist: { min: 40, max: 200 },
  hips: { min: 50, max: 200 },
  chest: { min: 50, max: 200 },
  arm: { min: 15, max: 80 },
  thigh: { min: 25, max: 120 },
};

export type MeasureEntry = { day: LocalDay; cm: number };

/** Each measurement's entries, oldest first, one a day. */
export type Measurements = Readonly<Record<Measure, readonly MeasureEntry[]>>;

export const NO_MEASUREMENTS: Measurements = {
  waist: [],
  hips: [],
  chest: [],
  arm: [],
  thigh: [],
};

export const BODY_MEASUREMENTS_FILE = "body-measurements.json";

export function isMeasure(value: unknown): value is Measure {
  return MEASURES.includes(value as Measure);
}

/** A measurement in centimetres as `measure` takes it; null otherwise. */
export function measureCmOf(measure: Measure, value: unknown): number | null {
  const { min, max } = MEASURE_CM[measure];
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
    ? value
    : null;
}

function entriesFrom(measure: Measure, data: unknown): MeasureEntry[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const byDay = new Map<LocalDay, number>();
  for (const item of data) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const raw = item as Record<string, unknown>;
    const cm = measureCmOf(measure, raw.cm);
    if (isLocalDay(raw.day) && cm !== null) {
      byDay.set(raw.day, cm);
    }
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, cm]) => ({ day, cm }));
}

/** What of `data` are measurements: each that does not read is as new. */
export function measurementsFrom(data: unknown): Measurements {
  if (typeof data !== "object" || data === null) {
    return NO_MEASUREMENTS;
  }
  const raw = data as Record<string, unknown>;
  return {
    waist: entriesFrom("waist", raw.waist),
    hips: entriesFrom("hips", raw.hips),
    chest: entriesFrom("chest", raw.chest),
    arm: entriesFrom("arm", raw.arm),
    thigh: entriesFrom("thigh", raw.thigh),
  };
}

/** The measurements written on `day`, in centimetres: only those given
 * change, and a second one the same day replaces the first. A value out of
 * its measurement's range is left out, the others are kept. */
export function withMeasures(
  measurements: Measurements,
  day: LocalDay,
  values: Partial<Record<Measure, number>>,
): Measurements {
  if (!isLocalDay(day)) {
    return measurements;
  }
  const next: Record<Measure, readonly MeasureEntry[]> = { ...measurements };
  for (const measure of MEASURES) {
    const cm = measureCmOf(measure, values[measure]);
    if (cm !== null) {
      next[measure] = entriesFrom(measure, [...measurements[measure], { day, cm }]);
    }
  }
  return next;
}

/** Takes away the `measure` of `day`; the other measurements of the day stay. */
export function withoutMeasure(
  measurements: Measurements,
  measure: Measure,
  day: LocalDay,
): Measurements {
  return {
    ...measurements,
    [measure]: measurements[measure].filter((entry) => entry.day !== day),
  };
}

/** The latest entry of `measure`; null with none. */
export function latestMeasure(
  measurements: Measurements,
  measure: Measure,
): MeasureEntry | null {
  const entries = measurements[measure];
  return entries[entries.length - 1] ?? null;
}

/** Whether no measurement was ever written. */
export function noMeasurements(measurements: Measurements): boolean {
  return MEASURES.every((measure) => measurements[measure].length === 0);
}

export type MeasureStats = {
  start: MeasureEntry;
  latest: MeasureEntry;
  /** latest − start, in centimetres. */
  changeCm: number;
  /** Days from the first entry to the latest. */
  days: number;
  count: number;
};

/** The numbers of a measurement's row and page; null with none. */
export function measureStats(
  measurements: Measurements,
  measure: Measure,
): MeasureStats | null {
  const entries = measurements[measure];
  const start = entries[0];
  const latest = latestMeasure(measurements, measure);
  if (start === undefined || latest === null) {
    return null;
  }
  return {
    start,
    latest,
    changeCm: latest.cm - start.cm,
    days: daysBetween(start.day, latest.day),
    count: entries.length,
  };
}

/** How a measurement's chart reads: centimetres (or inches), or the change
 * from the first entry. No percent: a waist is not a share of anything. */
export type MeasureMode = "length" | "change";

export function measureValueIn(mode: MeasureMode, cm: number, startCm: number): number {
  return mode === "length" ? cm : cm - startCm;
}

/** The file of the account signed in, written through a copy beside it
 * (TASK-566): a write cut short leaves the measurements of before. */
const measurementsFile = ownedKept(BODY_MEASUREMENTS_FILE);

/** The measurements of the account signed in; none when none were kept or
 * neither the file nor its copy reads. */
export function loadMeasurements(): Measurements {
  return measurementsFrom(measurementsFile.load());
}

let current: Measurements | null = null;
const listeners = new Set<() => void>();

/** The measurements now; read from the phone on first use. */
export function appMeasurements(): Measurements {
  if (current === null) {
    current = loadMeasurements();
  }
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none (TASK-507): its own measurements.
onOwnerChange(() => {
  current = loadMeasurements();
  tell();
});

export function subscribeMeasurements(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Keeps the measurements for the account signed in; whether the phone kept
 * them. A phone that refuses still has them until the app closes. */
export function saveMeasurements(measurements: Measurements): boolean {
  const kept = measurementsFrom(measurements);
  current = kept;
  tell();
  return measurementsFile.save(kept);
}

/** Forgets what was read: for the tests, which each start from their files. */
export function forgetMeasurements(): void {
  current = null;
  tell();
}
