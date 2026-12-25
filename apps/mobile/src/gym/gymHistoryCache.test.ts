import type { GymHistory, GymSet } from "@shaperoute/shared-types";
import example from "@shaperoute/shared-types/fixtures/gym-history.json";

import type { WaitingWorkout } from "./exerciseHistory";
import {
  dropWorkout,
  GYM_HISTORY_FILE,
  keepHistory,
  keepWorkout,
  keptHistories,
  keptHistory,
  MAX_KEPT_HISTORIES,
} from "./gymHistoryCache";

// TASK-483 B: the last history of each exercise, kept for a gym without a
// network.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const history = example as GymHistory;

beforeEach(() => files.clear());

test("a history kept is read back, for its account only", () => {
  expect(keptHistory(1, "bench_press")).toBeNull();
  keepHistory(1, "bench_press", history);
  expect(keptHistory(1, "bench_press")).toEqual(history);
  expect(keptHistory(2, "bench_press")).toBeNull();
  expect(keptHistory(1, "back_squat")).toBeNull();
  expect(files.has(`file:///documents/${GYM_HISTORY_FILE}`)).toBe(true);
});

test("a newer history takes the place of the old, and the oldest go", () => {
  keepHistory(1, "bench_press", history);
  keepHistory(1, "bench_press", { ...history, workouts_count: 9 });
  expect(keptHistory(1, "bench_press")?.workouts_count).toBe(9);
  for (let n = 0; n < MAX_KEPT_HISTORIES; n += 1) {
    keepHistory(1, `lift_${n}`, history);
  }
  expect(keptHistory(1, "bench_press")).toBeNull();
  expect(keptHistory(1, `lift_${MAX_KEPT_HISTORIES - 1}`)).not.toBeNull();
});

test("a broken file is no history", () => {
  files.set(`file:///documents/${GYM_HISTORY_FILE}`, '[{"owner":1}]');
  expect(keptHistory(1, "bench_press")).toBeNull();
});

describe("a workout just sent (TASK-653)", () => {
  function sent(key: string, exercises: string[]): WaitingWorkout {
    return {
      key,
      request: {
        started_at: "2026-12-20T17:00:00Z",
        ended_at: "2026-12-20T18:00:00Z",
        sets: exercises.map((exercise) => ({
          exercise,
          kind: "load" as const,
          reps: 8,
          load_kg: 60,
          at_s: 60,
          live: true,
        })),
      },
    };
  }

  test("goes first in the history of its exercise, once", () => {
    keepHistory(1, "bench_press", history);
    keepWorkout(1, sent("new", ["bench_press", "bench_press"]));
    keepWorkout(1, sent("new", ["bench_press"]));
    const kept = keptHistory(1, "bench_press");
    expect(kept?.workouts.map((workout) => workout.id)).toEqual([
      "new",
      ...history.workouts.map((workout) => workout.id),
    ]);
    expect(kept?.workouts[0].sets).toHaveLength(2);
    expect(kept?.workouts_count).toBe(history.workouts_count + 1);
    expect(keptHistories(2)).toEqual([]);
  });

  test("an exercise the phone knows nothing of has no history to show from it", () => {
    keepWorkout(1, sent("new", ["back_squat"]));
    keepWorkout(1, sent("newer", ["back_squat"]));
    expect(keptHistory(1, "back_squat")).toBeNull();
    expect(keptHistories(1).map((one) => one.workouts.length)).toEqual([2]);
    // The API's answer takes its place, and is shown.
    keepHistory(1, "back_squat", history);
    expect(keptHistory(1, "back_squat")).toEqual(history);
    expect(keptHistories(1)).toEqual([history]);
  });

  test("its exercises come first, and the most kept stays the same", () => {
    for (let n = 0; n < MAX_KEPT_HISTORIES; n += 1) {
      keepHistory(1, `lift_${n}`, history);
    }
    keepWorkout(1, sent("new", ["back_squat", "lift_0"]));
    expect(keptHistories(1)).toHaveLength(MAX_KEPT_HISTORIES);
    expect(keptHistory(1, "lift_0")?.workouts[0].id).toBe("new");
    // The one asked for longest ago makes room.
    expect(keptHistory(1, "lift_1")).toBeNull();
    expect(keptHistory(1, "lift_2")).not.toBeNull();
  });

  test("a workout with no exercises writes nothing", () => {
    keepWorkout(1, sent("new", []));
    expect(files.size).toBe(0);
  });

  test("one's own exercise written with another kind starts anew", () => {
    const named = (key: string, set: object): WaitingWorkout => ({
      key,
      request: {
        started_at: "2026-12-20T17:00:00Z",
        ended_at: "2026-12-20T18:00:00Z",
        sets: [{ name: "Side plank", at_s: 60, live: true, ...set } as GymSet],
      },
    });
    keepWorkout(1, named("reps", { kind: "bodyweight", reps: 10 }));
    keepWorkout(1, named("time", { kind: "timed", duration_s: 60 }));
    const [kept, ...others] = keptHistories(1);
    expect(others).toEqual([]);
    expect(kept.kind).toBe("timed");
    expect(kept.workouts.map((workout) => workout.id)).toEqual(["time"]);
    // Two kinds in one workout: the last set says it.
    const twice = named("both", { kind: "bodyweight", reps: 10 });
    twice.request.sets?.push(
      ...(named("x", { kind: "timed", duration_s: 50 }).request.sets ?? []),
    );
    keepWorkout(2, twice);
    expect(keptHistories(2)[0].kind).toBe("timed");
    // The same kind again adds to it.
    keepWorkout(1, named("more", { kind: "timed", duration_s: 70 }));
    expect(keptHistories(1)[0].workouts).toHaveLength(2);
  });

  test("deleted, it leaves every history, and the others still serve", () => {
    keepHistory(1, "bench_press", history);
    keepHistory(2, "bench_press", history);
    keepWorkout(1, sent("new", ["bench_press", "back_squat"]));
    dropWorkout(1, "new");
    // The squat was in no other workout; the bench press keeps the others.
    expect(keptHistories(1)).toHaveLength(1);
    const left = keptHistory(1, "bench_press");
    expect(left?.workouts).toEqual(history.workouts);
    expect(left?.points).toEqual(history.points);
    expect(left?.workouts_count).toBe(history.workouts_count);
    expect(left?.records.some((record) => record.workout === "new")).toBe(false);
    // Another account's stay, and one that is in none writes nothing.
    expect(keptHistory(2, "bench_press")).toEqual(history);
    const before = [...files.values()];
    dropWorkout(1, "unknown");
    expect([...files.values()]).toEqual(before);
  });

  test("an old workout deleted, past the page kept, takes its point and records away", () => {
    const [old, ...points] = history.points;
    const page = history.workouts.filter((workout) => workout.id !== old.workout);
    keepHistory(1, "bench_press", { ...history, workouts: page });
    dropWorkout(1, old.workout);
    const left = keptHistory(1, "bench_press");
    expect(left?.workouts).toEqual(page);
    expect(left?.points).toEqual(points);
    expect(left?.workouts_count).toBe(history.workouts_count - 1);
    expect(left?.records.some((record) => record.workout === old.workout)).toBe(false);
  });
});
