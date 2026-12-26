import type {
  GymHistory,
  GymHistoryRecordKind,
  GymSet,
  GymSetKind,
} from "@shaperoute/shared-types";

import type { Units } from "../units/units";
import { newBests } from "./newBest";

// TASK-664: which records the workout just ended beat, one line an exercise.

const AT = "2026-12-01T17:00:00Z";

function set(more: Partial<GymSet>): GymSet {
  return { exercise: "bench_press", kind: "load", at_s: 60, live: true, ...more };
}

/** A set of the bench. */
function bench(load_kg: number, reps: number, more: Partial<GymSet> = {}): GymSet {
  return set({ load_kg, reps, ...more });
}

/** A history with `records`, its workouts one of `sets`. */
function history(
  kind: GymSetKind,
  records: Partial<Record<GymHistoryRecordKind, number>>,
  sets: GymSet[] = [],
  more: Partial<GymHistory> = {},
): GymHistory {
  return {
    kind,
    workouts_count: 1,
    points: [],
    records: (Object.keys(records) as GymHistoryRecordKind[]).map((one) => ({
      kind: one,
      value: records[one] ?? 0,
      workout: "a",
      started_at: AT,
    })),
    workouts: [{ id: "a", started_at: AT, source: "muw", sets }],
    ...more,
  };
}

/** The lines of `sets` against `before`, as they are read. */
function lines(sets: GymSet[], before: GymHistory | null, units: Units = "km") {
  return newBests(sets, () => before, units, "en").map(
    ({ name, what, value }) => `${name}: ${what} ${value}`,
  );
}

const BENCH = history(
  "load",
  { heaviest_kg: 60, best_estimate_kg: 80, most_reps: 12 },
  [bench(60, 8), bench(50, 12)],
);

test("more weight than ever: the heaviest set, with the most reps", () => {
  expect(
    lines([bench(60, 8), bench(65, 4), bench(65, 6), bench(50, 12)], BENCH),
  ).toEqual(["Bench press: Heaviest 65 kg × 6"]);
  // The next step in pounds.
  expect(lines([bench(61.23, 5)], BENCH, "mi")).toEqual([
    "Bench press: Heaviest 135 lb × 5",
  ]);
});

test("otherwise a better estimated max", () => {
  // 57.5 × (1 + 12 / 30).
  expect(lines([bench(57.5, 12)], BENCH)).toEqual([
    "Bench press: Estimated max 80.5 kg",
  ]);
  // Too many reps to say a max.
  expect(
    lines(
      [bench(57.5, 13)],
      history("load", { heaviest_kg: 60, best_estimate_kg: 80 }),
    ),
  ).toEqual([]);
});

test("otherwise more reps at the weight of today, with the whole history here", () => {
  const strong = history("load", { heaviest_kg: 100, best_estimate_kg: 100 }, [
    bench(100, 1),
    bench(60, 8),
    bench(60, 15, { warmup: true }),
  ]);
  expect(lines([bench(60, 9), bench(40, 20)], strong)).toEqual([
    "Bench press: Most reps at 60 kg ×9",
  ]);
  expect(lines([bench(60, 8)], strong)).toEqual([]);
  // More workouts on the API than on the phone: nobody knows.
  expect(lines([bench(60, 9)], { ...strong, next: "b" })).toEqual([]);
  // Never lifted as much, with no record of it: nobody knows either.
  expect(lines([bench(60, 9)], history("load", { best_estimate_kg: 100 }))).toEqual([]);
});

test("a warm-up set is no record, nor is the first time, nor a history unknown", () => {
  expect(lines([bench(100, 5, { warmup: true }), bench(60, 8)], BENCH)).toEqual([]);
  expect(
    lines([bench(100, 5)], {
      workouts_count: 0,
      points: [],
      records: [],
      workouts: [],
      kind: "load",
    }),
  ).toEqual([]);
  expect(lines([bench(100, 5)], null)).toEqual([]);
  expect(lines([], BENCH)).toEqual([]);
});

test("on a machine whose weight helps, more of it is no record", () => {
  // 45 kg of help after 35: an easier day.
  for (const exercise of ["assisted_pull_up", "assisted_dip"]) {
    const before = history("load", { heaviest_kg: 35, best_estimate_kg: 44.33 }, [
      set({ exercise, load_kg: 35, reps: 8 }),
    ]);
    expect(lines([set({ exercise, load_kg: 45, reps: 8 })], before)).toEqual([]);
    expect(lines([set({ exercise, load_kg: 35, reps: 12 })], before)).toEqual([]);
  }
});

test("the same set again is not a better max, with the API's rounding", () => {
  /** The bench once at `load_kg`, its max kept to two decimals. */
  const once = (load_kg: number, reps: number, best: number) => {
    const one = bench(load_kg, reps);
    const value = { heaviest_kg: load_kg, best_estimate_kg: best };
    const before = history("load", value, [one]);
    return {
      ...before,
      records: before.records.map((record) => ({ ...record, set: one })),
    };
  };
  // 160 lb × 8: 91.922 kg, kept as 91.92; to a tenth of a pound they differ.
  expect(lines([bench(72.57, 8)], once(72.57, 8, 91.92), "mi")).toEqual([]);
  // 13.75 kg comes back from its box as 13.8, and both are read «13.8 kg».
  expect(lines([bench(13.8, 10)], once(13.75, 10, 18.33))).toEqual([]);
  expect(lines([bench(13.8, 11)], once(13.75, 10, 18.33))).toEqual([
    "Bench press: Estimated max 18.9 kg",
  ]);
});

test("nor more reps at a weight that its box has rounded up", () => {
  const [heavy, long] = [bench(14, 5), bench(13.75, 10)];
  const kept = history("load", { heaviest_kg: 14, best_estimate_kg: 18.33 }, [
    heavy,
    long,
  ]);
  const before = {
    ...kept,
    records: kept.records.map((record) => ({
      ...record,
      set: record.kind === "heaviest_kg" ? heavy : long,
    })),
  };
  expect(lines([bench(13.8, 10)], before)).toEqual([]);
  expect(lines([bench(13.8, 9)], before)).toEqual([]);
});

test("not what reads the same as before", () => {
  expect(lines([bench(60.01, 8)], history("load", { heaviest_kg: 60 }))).toEqual([]);
  const timed = history("timed", { longest_s: 60 });
  expect(lines([set({ kind: "timed", duration_s: 60.4 })], timed)).toEqual([]);
});

test("the body, a time, and a machine that says how far or only how long", () => {
  const pullUps = history("bodyweight", { most_reps: 10, heaviest_kg: 5 });
  const pull = (more: Partial<GymSet>) =>
    set({ exercise: "pull_up", kind: "bodyweight", ...more });
  expect(lines([pull({ reps: 12 }), pull({ reps: 11 })], pullUps)).toEqual([
    "Pull-up: Most reps ×12",
  ]);
  expect(lines([pull({ reps: 12 }), pull({ reps: 4, load_kg: 10 })], pullUps)).toEqual([
    "Pull-up: Heaviest +10 kg × 4",
  ]);
  expect(
    lines(
      [set({ exercise: "plank", kind: "timed", duration_s: 95 })],
      history("timed", { longest_s: 90 }),
    ),
  ).toEqual(["Plank: Longest time 1:35"]);
  const run = set({
    exercise: "treadmill",
    kind: "cardio",
    duration_s: 1800,
    distance_m: 5200,
  });
  const both = { farthest_m: 5000, longest_s: 1200 };
  expect(lines([run], history("cardio", both, [], { measure: "distance_m" }))).toEqual([
    "Treadmill: Farthest 5.2 km",
  ]);
  expect(
    lines(
      [set({ exercise: "jump_rope", kind: "cardio", duration_s: 660 })],
      history("cardio", { longest_s: 600 }, [], { measure: "duration_s" }),
    ),
  ).toEqual(["Jump rope: Longest time 11:00"]);
});

test("one's own exercise, only against the same kind", () => {
  const own = set({ exercise: undefined, name: "Tyre flip", load_kg: 90, reps: 5 });
  expect(lines([own], history("load", { heaviest_kg: 80 }))).toEqual([
    "Tyre flip: Heaviest 90 kg × 5",
  ]);
  expect(lines([own], history("bodyweight", { most_reps: 2 }))).toEqual([]);
});

test("one line an exercise, in the order they were done", () => {
  const squat = (load_kg: number) => set({ exercise: "back_squat", load_kg, reps: 5 });
  const best = newBests([squat(90), bench(65, 5), squat(100)], () => BENCH, "km", "en");
  expect(best.map(({ key, value }) => [key, value])).toEqual([
    ["back_squat", "100 kg × 5"],
    ["bench_press", "65 kg × 5"],
  ]);
});
