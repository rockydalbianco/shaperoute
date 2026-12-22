import type { GymSessionRequest, GymSet, GymSetKind } from "@shaperoute/shared-types";

import { weightKgOf } from "../body/bodyUnits";
import { MAX_DURATION_S, MIN_DURATION_S } from "../gym/byHand";
import { gymExercise } from "../gym/catalog";
import { type Entry, setOf, type SetValues } from "../gym/setKinds";
import { csvRows, type FileSet, type GymApp, type GymFile, utf8Text } from "./gymCsv";
import { isHevy, readHevy } from "./hevyCsv";
import { catalogKeyOf, nameKey } from "./importNames";
import { isStrong, readStrong } from "./strongCsv";

/**
 * The workouts of a Strong or Hevy export as MuW sends them (TASK-643 part
 * A, docs/tasks/TASK-643.md): each one a workout written by hand
 * (TASK-484, `source: "manual"`, its sets none of them live and spread
 * through it), with no post, so it stays in «My activities», out of the
 * Feed. Only the times, the exercises and the numbers of the sets go: the
 * file's notes, titles and RPE never leave the phone, and the title only
 * makes the key.
 */

/** The API takes no workout before 2020 (activities.py EARLIEST_RUN). */
export const EARLIEST_MS = Date.UTC(2020, 0, 1);

/** The most sets of a workout the API takes (gym_sessions.py MAX_SETS);
 * the rest of one longer is left out. */
export const MAX_SETS = 500;

/** A minute a set, for a workout whose file does not say how long. */
const SECONDS_A_SET = 60;

/** The file's workouts, by its columns; null for a file of neither app. */
export function readGymCsv(bytes: Uint8Array): GymFile | null {
  const text = utf8Text(bytes);
  const lineEnd = text.search(/\r?\n/);
  const firstLine = lineEnd < 0 ? text : text.slice(0, lineEnd);
  const columns = (csvRows(firstLine)[0] ?? []).map((name) =>
    name.trim().toLowerCase(),
  );
  if (isStrong(columns)) {
    return readStrong(text);
  }
  if (isHevy(columns)) {
    return readHevy(text);
  }
  return null;
}

/** A 32-bit FNV-1a hash of `text`, from `seed`. */
function fnv(text: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * The key of an imported workout: its start in base 36, as gymKey.ts, and
 * eight letters or digits from its app and its title in place of chance,
 * so the same file imported again sends the same keys and the API answers
 * 200, unchanged (the user's «Sì», 2026-12-22).
 */
export function importedKey(app: GymApp, title: string, startMs: number): string {
  const text = `${app}\u0000${title}`;
  const part = (seed: number): string =>
    fnv(text, seed).toString(36).padStart(4, "0").slice(-4);
  return `${Math.max(0, Math.floor(startMs)).toString(36)}${part(0x811c9dc5)}${part(0x01000193)}`;
}

/** A workout ready to go, with its span for the checks against those
 * already in MuW. */
export type ImportedWorkout = {
  key: string;
  startMs: number;
  endMs: number;
  request: GymSessionRequest;
};

/** What a file gives: its workouts to send, newest first, and what the
 * preview counts. */
export type ImportPlan = {
  workouts: ImportedWorkout[];
  /** Exercises of those workouts, by name: of the catalog, and of the
   * file's own names. */
  found: number;
  own: number;
  /** Workouts before 2020, left out. */
  before2020: number;
  /** Workouts with no set MuW can keep, or ending after now. */
  unread: number;
};

/** The unit a weight without one is in: the preview's «kg · lb», which
 * starts on MuW's own units. A distance without one is in kilometres with
 * «kg», in miles with «lb». */
export type UnitChoice = "kg" | "lb";

function kgOf(weight: number, unit: UnitChoice): number {
  return weightKgOf(weight, unit === "lb" ? "mi" : "km");
}

function metersOf(set: FileSet, unit: UnitChoice): number | undefined {
  if (set.meters !== undefined) {
    return set.meters;
  }
  if (set.distance === undefined) {
    return undefined;
  }
  return set.distance * (unit === "lb" ? 1609.344 : 1000);
}

/**
 * The kind of an exercise the catalog lacks, from all its sets in the
 * file: a weight makes it a load; reps without one, a set of the body; a
 * distance, a machine of cardio; only seconds, a timed one.
 */
export function ownKind(sets: readonly FileSet[]): GymSetKind {
  if (sets.some((set) => set.weight !== undefined)) {
    return "load";
  }
  if (sets.some((set) => set.reps !== undefined)) {
    return "bodyweight";
  }
  if (sets.some((set) => set.meters !== undefined || set.distance !== undefined)) {
    return "cardio";
  }
  return "timed";
}

/** The exercise a name of the file is in MuW: the catalog's, or its own
 * with the file's name (at most 40 characters) and the kind of its sets. */
function entriesOf(file: GymFile): Map<string, Entry> {
  const setsByName = new Map<string, FileSet[]>();
  for (const workout of file.workouts) {
    for (const set of workout.sets) {
      const name = nameKey(set.exercise);
      const sets = setsByName.get(name);
      if (sets === undefined) {
        setsByName.set(name, [set]);
      } else {
        sets.push(set);
      }
    }
  }
  const entries = new Map<string, Entry>();
  for (const [name, sets] of setsByName) {
    const key = catalogKeyOf(name);
    const known = key === null ? undefined : gymExercise(key);
    entries.set(
      name,
      known !== undefined
        ? { exercise: known.key, kind: known.kind }
        : {
            name: (sets[0]?.exercise ?? name).slice(0, 40).trim(),
            kind: ownKind(sets),
          },
    );
  }
  return entries;
}

/** The values of a set for its exercise, in the API's units. A load
 * without a weight is of 0 kg, as Strong writes a bar it did not weigh. */
function valuesOf(
  set: FileSet,
  entry: Entry,
  file: GymFile,
  unit: UnitChoice,
): SetValues {
  const weightUnit = file.weightUnit ?? unit;
  const values: SetValues = {};
  if (set.reps !== undefined) {
    values.reps = set.reps;
  }
  if (set.weight !== undefined) {
    values.load_kg = kgOf(set.weight, weightUnit);
  } else if (entry.kind === "load") {
    values.load_kg = 0;
  }
  if (set.seconds !== undefined) {
    values.duration_s = set.seconds;
  }
  const meters = metersOf(set, unit);
  if (meters !== undefined) {
    values.distance_m = meters;
  }
  return values;
}

/** How long a workout lasted: the file's, within a minute and a day; a
 * minute a set when the file does not say. */
function durationOf(fileS: number | null, sets: number): number {
  const seconds =
    fileS !== null && fileS >= MIN_DURATION_S ? fileS : sets * SECONDS_A_SET;
  return Math.min(MAX_DURATION_S, Math.max(MIN_DURATION_S, Math.round(seconds)));
}

/**
 * The workouts of `file` as MuW sends them, newest first: each set of the
 * exercise its name maps to, values out of the API's bounds or missing
 * what its kind needs left out, at most MAX_SETS, spread through the
 * workout as a workout written by hand (byHand.ts `setsOfRows`).
 */
export function importPlan(file: GymFile, unit: UnitChoice, nowMs: number): ImportPlan {
  const entries = entriesOf(file);
  const workouts: ImportedWorkout[] = [];
  const found = new Set<string>();
  const own = new Set<string>();
  let before2020 = 0;
  let unread = 0;
  for (const workout of file.workouts) {
    if (workout.startMs < EARLIEST_MS) {
      before2020 += 1;
      continue;
    }
    const kept: { entry: Entry; values: SetValues; name: string }[] = [];
    for (const set of workout.sets) {
      const name = nameKey(set.exercise);
      const entry = entries.get(name);
      if (entry === undefined) {
        continue;
      }
      const values = valuesOf(set, entry, file, unit);
      if (setOf(entry, values, 0, false) !== null) {
        kept.push({ entry, values, name });
      }
    }
    const sets = kept.slice(0, MAX_SETS);
    const durationS = durationOf(workout.durationS, sets.length);
    const endMs = workout.startMs + durationS * 1000;
    if (sets.length === 0 || endMs > nowMs) {
      unread += 1;
      continue;
    }
    const gymSets = sets.map(
      ({ entry, values }, i) =>
        setOf(
          entry,
          values,
          Math.floor((durationS * (i + 1)) / (sets.length + 1)),
          false,
        ) as GymSet,
    );
    for (const { entry, name } of sets) {
      ("exercise" in entry ? found : own).add(name);
    }
    workouts.push({
      key: importedKey(file.app, workout.title, workout.startMs),
      startMs: workout.startMs,
      endMs,
      request: {
        started_at: new Date(workout.startMs).toISOString(),
        ended_at: new Date(endMs).toISOString(),
        show_exercises: true,
        sets: gymSets,
        source: "manual",
      },
    });
  }
  workouts.sort((a, b) => b.startMs - a.startMs);
  return { workouts, found: found.size, own: own.size, before2020, unread };
}

/** What MuW has already: the keys of the account's workouts (its list and
 * those waiting on the phone), and the spans of its workouts at the gym. */
export type AlreadyInMuw = {
  keys: ReadonlySet<string>;
  spans: readonly { startMs: number; endMs: number }[];
};

/** Which workouts of a plan go, newest first, and why the others do not. */
export type ImportChoice = {
  send: ImportedWorkout[];
  /** Imported before: the same key. */
  already: number;
  /** At the same time as a workout at the gym already in MuW. */
  overlapping: number;
  /** Beyond the activities the account has room for. */
  overCap: number;
};

/**
 * The workouts of `plan` that go (the user's «Sì», 2026-12-22): not those
 * imported before, not those overlapping a workout at the gym already in
 * MuW, and, of the rest, the newest that the account has `room` for (the
 * API keeps 2000 activities).
 */
export function importChoice(
  workouts: readonly ImportedWorkout[],
  already: AlreadyInMuw,
  room: number,
): ImportChoice {
  const choice: ImportChoice = { send: [], already: 0, overlapping: 0, overCap: 0 };
  for (const workout of workouts) {
    if (already.keys.has(workout.key)) {
      choice.already += 1;
    } else if (
      already.spans.some(
        (span) => workout.startMs < span.endMs && span.startMs < workout.endMs,
      )
    ) {
      choice.overlapping += 1;
    } else if (choice.send.length >= Math.max(0, room)) {
      choice.overCap += 1;
    } else {
      choice.send.push(workout);
    }
  }
  return choice;
}
