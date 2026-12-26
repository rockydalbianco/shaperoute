import type { GymHistory, GymSet } from "@shaperoute/shared-types";

import type { WaitingWorkout } from "./exerciseHistory";
import { forgetHistoriesOf, keepHistory, keepWorkout } from "./gymHistoryCache";
import { keepGymWaiting, refuseGymWaiting } from "./gymOutbox";
import { MAX_RECENT, RECENT_DAYS, recentExercises, recentOf } from "./recentExercises";

// TASK-653: «Recent» of «+ Exercise», from the phone's own files.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const NOW = Date.parse("2026-12-20T18:00:00Z");
const DAY = 86_400_000;

/** `n` days before NOW. */
function ago(n: number): string {
  return new Date(NOW - n * DAY).toISOString();
}

function load(exercise: string, more: Partial<GymSet> = {}): GymSet {
  return {
    exercise,
    kind: "load",
    reps: 8,
    load_kg: 60,
    at_s: 60,
    live: true,
    ...more,
  };
}

/** The history of one exercise done in the workouts `done`: id → days ago. */
function history(set: GymSet, done: Record<string, number>): GymHistory {
  return {
    ...(set.exercise === undefined ? { name: set.name } : { exercise: set.exercise }),
    kind: set.kind,
    workouts_count: Object.keys(done).length,
    points: [],
    records: [],
    workouts: Object.entries(done).map(([id, days]) => ({
      id,
      started_at: ago(days),
      source: "muw" as const,
      sets: [set],
    })),
  };
}

function waiting(key: string, days: number, sets: GymSet[]): WaitingWorkout {
  return {
    key,
    request: { started_at: ago(days), ended_at: ago(days), sets },
  };
}

beforeEach(() => files.clear());

test("the most often first, then the latest, of the last four weeks", () => {
  const list = recentExercises(
    [
      history(load("bench_press"), { a: 3, b: 10 }),
      history(load("back_squat"), { a: 3, b: 10, c: 17 }),
      history(load("deadlift"), { c: 17, d: 27 }),
      // Four weeks and more ago.
      history(load("overhead_press"), { e: RECENT_DAYS + 1, f: 90 }),
    ],
    [],
    NOW,
  );
  expect(list).toEqual([
    { exercise: "back_squat", kind: "load" },
    { exercise: "bench_press", kind: "load" },
    { exercise: "deadlift", kind: "load" },
  ]);
});

test("a workout counts once, however many sets, and in both files", () => {
  const list = recentExercises(
    [
      history(load("bench_press"), { a: 3 }),
      history(load("back_squat"), { b: 5, c: 9 }),
    ],
    [waiting("a", 3, [load("bench_press"), load("bench_press"), load("bench_press")])],
    NOW,
  );
  expect(list.map((entry) => "exercise" in entry && entry.exercise)).toEqual([
    "back_squat",
    "bench_press",
  ]);
});

test("a warm-up alone does not make an exercise done", () => {
  const list = recentExercises(
    [],
    [
      waiting("a", 1, [
        load("bench_press", { warmup: true }),
        load("back_squat", { warmup: true }),
        load("back_squat"),
      ]),
    ],
    NOW,
  );
  expect(list).toEqual([{ exercise: "back_squat", kind: "load" }]);
});

test("one's own has the name last written; a key the catalog has not is left out", () => {
  const own = (name: string): GymSet => ({
    name,
    kind: "bodyweight",
    reps: 10,
    at_s: 60,
    live: true,
  });
  const list = recentExercises(
    [history(own("tyre flip"), { a: 12 })],
    [
      waiting("b", 2, [own("Tyre  Flip"), load("no_such_exercise")]),
      waiting("c", -1, [load("deadlift")]),
    ],
    NOW,
  );
  expect(list).toEqual([{ name: "Tyre  Flip", kind: "bodyweight" }]);
});

describe("read from the phone", () => {
  test("only the account's, at most twelve, only those that fit", () => {
    keepHistory(1, "bench_press", history(load("bench_press"), { a: 1 }));
    keepHistory(2, "back_squat", history(load("back_squat"), { b: 1 }));
    expect(recentOf(1, undefined, NOW)).toEqual([
      { exercise: "bench_press", kind: "load" },
    ]);
    expect(recentOf(null, undefined, NOW)).toEqual([]);
    expect(recentOf(1, () => false, NOW)).toEqual([]);
    for (let n = 0; n < MAX_RECENT + 3; n += 1) {
      const set: GymSet = {
        name: `Own ${n}`,
        kind: "timed",
        duration_s: 30,
        at_s: 60,
        live: true,
      };
      keepHistory(1, `name:own ${n}`, history(set, { [`w${n}`]: 2 }));
    }
    expect(recentOf(1, undefined, NOW)).toHaveLength(MAX_RECENT);
    expect(recentOf(1, (entry) => "exercise" in entry, NOW)).toEqual([
      { exercise: "bench_press", kind: "load" },
    ]);
  });

  test("a workout still waiting counts; one the API refused does not", () => {
    for (const [key, exercise] of [
      ["a", "bench_press"],
      ["b", "back_squat"],
    ]) {
      keepGymWaiting({ owner: 1, ...waiting(key, 1, [load(exercise)]) });
    }
    refuseGymWaiting(1, "b", { code: "invalid", message: "no" });
    expect(recentOf(1, undefined, NOW)).toEqual([
      { exercise: "bench_press", kind: "load" },
    ]);
  });

  test("a workout sent stays in the row, and goes with the account's data", () => {
    // Chosen in a gym without a network: no history of it on the phone.
    keepWorkout(1, waiting("a", 1, [load("bench_press"), load("back_squat")]));
    expect(recentOf(1, undefined, NOW)).toHaveLength(2);
    expect(recentOf(2, undefined, NOW)).toEqual([]);
    forgetHistoriesOf(1);
    expect(recentOf(1, undefined, NOW)).toEqual([]);
  });
});
