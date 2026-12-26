import {
  type GymHistory,
  type GymHistoryRecordKind,
  type GymSet,
  MAX_ESTIMATED_REPS,
} from "@shaperoute/shared-types";

import { weightLabel } from "../body/bodyUnits";
import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { clockLabel } from "../navigation/freeRun";
import { distanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { exerciseName } from "./catalog";
import { estimated1rm, historyKey } from "./exerciseHistory";
import { recordName } from "./ExerciseHistoryPage";
import { setLabel } from "./ExerciseList";
import { type Entry, entryOf } from "./setKinds";

/**
 * «New best» at the end of a workout (TASK-664): which of the exercises just
 * done beat a record, against the history the phone has of each
 * (gymHistoryCache.ts). One line an exercise, the best thing first: more
 * weight than ever, then a better estimated max, then more reps at the
 * weight of today. Only sums; NewBestCard.tsx shows them.
 */
export type NewBest = {
  /** exerciseHistory.historyKey of the exercise. */
  key: string;
  name: string;
  /** «Heaviest», «Estimated max», «Most reps at 40 kg». */
  what: string;
  /** «65 kg × 6», «110 kg», «×9». */
  value: string;
};

type Beaten = Pick<NewBest, "what" | "value">;

/**
 * The records `sets` beat, in the order the exercises were done. `before`
 * gives the history of an exercise without this workout, or null when the
 * phone does not know it: then nothing is said of it. The first time of an
 * exercise is no record, nor is a warm-up set, nor a value that reads the
 * same as the one before it.
 */
export function newBests(
  sets: readonly GymSet[],
  before: (entry: Entry) => GymHistory | null,
  units: Units,
  language: Language,
): NewBest[] {
  const byExercise = new Map<string, GymSet[]>();
  for (const set of sets) {
    if (set.warmup === true) {
      continue;
    }
    const key = historyKey(entryOf(set));
    byExercise.set(key, [...(byExercise.get(key) ?? []), set]);
  }
  return [...byExercise].flatMap(([key, own]) => {
    const history = before(entryOf(own[0]));
    const beaten = history === null ? null : beatenBy(own, history, units);
    return beaten === null
      ? []
      : [{ key, name: exerciseName(own[0], language), ...beaten }];
  });
}

function beatenBy(
  sets: readonly GymSet[],
  history: GymHistory,
  units: Units,
): Beaten | null {
  // One's own exercise may change its kind: only like with like.
  const own = sets
    .filter((set) => set.kind === history.kind)
    .sort(
      (a, b) => (b.load_kg ?? 0) - (a.load_kg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0),
    );
  const weight = (kg: number) => weightLabel(kg, units);
  const heaviest = () =>
    over(
      own,
      history,
      "heaviest_kg",
      (set) => set.load_kg ?? 0,
      weight,
      (set) => setLabel(set, units),
    );
  switch (history.kind) {
    case "load":
      return (
        heaviest() ??
        over(own, history, "best_estimate_kg", estimateOf, weight) ??
        mostRepsAtWeight(own, history, units)
      );
    case "bodyweight":
      return (
        heaviest() ??
        over(
          own,
          history,
          "most_reps",
          (set) => set.reps ?? 0,
          (reps) => `×${reps}`,
        )
      );
    case "timed":
      return longest(own, history);
    case "cardio":
      return history.measure === "distance_m"
        ? over(
            own,
            history,
            "farthest_m",
            (set) => set.distance_m ?? 0,
            (metres) => distanceLabel(metres, units),
          )
        : longest(own, history);
    case undefined:
      return null;
  }
}

function longest(own: readonly GymSet[], history: GymHistory): Beaten | null {
  return over(
    own,
    history,
    "longest_s",
    (set) => set.duration_s ?? 0,
    (seconds) => clockLabel(seconds * 1000),
  );
}

/** The max a set suggests; 0 for one with too many reps to say. */
function estimateOf(set: GymSet): number {
  return set.load_kg && set.reps && set.reps <= MAX_ESTIMATED_REPS
    ? estimated1rm(set.load_kg, set.reps)
    : 0;
}

/** The best of `own` when it goes over the record `kind`, and reads
 * differently; null when there was no such record. */
function over(
  own: readonly GymSet[],
  history: GymHistory,
  kind: GymHistoryRecordKind,
  valueOf: (set: GymSet) => number,
  read: (value: number) => string,
  label: (set: GymSet) => string = (set) => read(valueOf(set)),
): Beaten | null {
  const record = history.records.find((one) => one.kind === kind);
  if (record === undefined) {
    return null;
  }
  let best: GymSet | null = null;
  for (const set of own) {
    if (best === null || valueOf(set) > valueOf(best)) {
      best = set;
    }
  }
  return best !== null &&
    valueOf(best) > record.value &&
    read(valueOf(best)) !== read(record.value)
    ? { what: recordName(kind), value: label(best) }
    : null;
}

/**
 * More reps than ever at the most weight of today, or at more than it. Only
 * with every workout of the exercise on the phone, and only at a weight
 * lifted before: otherwise nobody knows. Not at the lighter ones: a long
 * easy set at the end is no record worth a line.
 */
function mostRepsAtWeight(
  own: readonly GymSet[],
  history: GymHistory,
  units: Units,
): Beaten | null {
  const top = own[0];
  const kg = top?.load_kg ?? 0;
  const reps = top?.reps ?? 0;
  if (history.next !== undefined || kg === 0) {
    return null;
  }
  const asHeavy = history.workouts
    .flatMap((workout) => workout.sets)
    .filter(
      (set) => set.kind === "load" && set.warmup !== true && (set.load_kg ?? 0) >= kg,
    );
  return asHeavy.length > 0 && asHeavy.every((set) => (set.reps ?? 0) < reps)
    ? {
        what: t("Most reps at {load}", { load: weightLabel(kg, units) }),
        value: `×${reps}`,
      }
    : null;
}
