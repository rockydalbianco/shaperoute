import type { GymSet } from "@shaperoute/shared-types";

import { planNameOf, workoutToPlan } from "./workoutToPlan";

// «Save as plan» (TASK-638, the user's D1 of 2026-12-22): an exercise
// once, in the order of its first set, its sets counted, the values of its
// last set; warm-up sets left out; no group.

let at = 0;
function set(values: Omit<GymSet, "at_s" | "live">): GymSet {
  at += 60;
  return { ...values, at_s: at, live: true };
}

describe("workoutToPlan", () => {
  it("keeps the order of the first sets and counts the sets", () => {
    const items = workoutToPlan([
      set({ exercise: "bench_press", kind: "load", reps: 10, load_kg: 60 }),
      set({ exercise: "barbell_row", kind: "load", reps: 12, load_kg: 40 }),
      set({ exercise: "bench_press", kind: "load", reps: 8, load_kg: 62.5 }),
      set({ exercise: "barbell_row", kind: "load", reps: 10, load_kg: 42.5 }),
      set({ exercise: "bench_press", kind: "load", reps: 6, load_kg: 65 }),
    ]);
    expect(items).toEqual([
      { exercise: "bench_press", kind: "load", sets: 3, reps: 6, load_kg: 65 },
      { exercise: "barbell_row", kind: "load", sets: 2, reps: 10, load_kg: 42.5 },
    ]);
  });

  it("takes the fields of each kind from the last set", () => {
    const items = workoutToPlan([
      set({ exercise: "pull_up", kind: "bodyweight", reps: 8 }),
      set({ exercise: "pull_up", kind: "bodyweight", reps: 6, load_kg: 5 }),
      set({ exercise: "plank", kind: "timed", duration_s: 45 }),
      set({ exercise: "plank", kind: "timed", duration_s: 60 }),
      set({
        exercise: "treadmill",
        kind: "cardio",
        duration_s: 600,
        distance_m: 1800,
        speed_kmh: 10.8,
        incline_pct: 1,
      }),
    ]);
    expect(items).toEqual([
      { exercise: "pull_up", kind: "bodyweight", sets: 2, reps: 6, load_kg: 5 },
      { exercise: "plank", kind: "timed", sets: 2, duration_s: 60 },
      {
        exercise: "treadmill",
        kind: "cardio",
        sets: 1,
        duration_s: 600,
        distance_m: 1800,
        speed_kmh: 10.8,
        incline_pct: 1,
      },
    ]);
  });

  it("keeps a named exercise by name, one whatever its case or spaces", () => {
    const items = workoutToPlan([
      set({ name: "Landmine press ", kind: "load", reps: 10, load_kg: 20 }),
      set({ name: "landmine press", kind: "load", reps: 10, load_kg: 25 }),
    ]);
    expect(items).toEqual([
      { name: "landmine press", kind: "load", sets: 2, reps: 10, load_kg: 25 },
    ]);
  });

  it("leaves the warm-up sets out of the count and of the values", () => {
    const items = workoutToPlan([
      set({ exercise: "back_squat", kind: "load", reps: 8, load_kg: 40, warmup: true }),
      set({
        exercise: "bench_press",
        kind: "load",
        reps: 5,
        load_kg: 40,
        warmup: true,
      }),
      set({ exercise: "back_squat", kind: "load", reps: 5, load_kg: 80 }),
      set({ exercise: "back_squat", kind: "load", reps: 5, load_kg: 80 }),
      set({ exercise: "back_squat", kind: "load", reps: 2, load_kg: 60, warmup: true }),
    ]);
    expect(items).toEqual([
      { exercise: "back_squat", kind: "load", sets: 2, reps: 5, load_kg: 80 },
    ]);
  });

  it("gives at most 20 sets an exercise and 30 exercises, the first ones", () => {
    const many = Array.from({ length: 25 }, () =>
      set({ exercise: "bench_press", kind: "load", reps: 5, load_kg: 50 }),
    );
    const named = Array.from({ length: 31 }, (_, i) =>
      set({ name: `Move ${i + 1}`, kind: "bodyweight", reps: 10 }),
    );
    const items = workoutToPlan([...many, ...named]);
    expect(items).toHaveLength(30);
    expect(items[0]).toEqual({
      exercise: "bench_press",
      kind: "load",
      sets: 20,
      reps: 5,
      load_kg: 50,
    });
    expect(items[29]).toEqual({
      name: "Move 29",
      kind: "bodyweight",
      sets: 1,
      reps: 10,
    });
    expect(items.some((item) => "group" in item)).toBe(false);
  });

  it("gives nothing for a workout with no set, or only warm-ups", () => {
    expect(workoutToPlan([])).toEqual([]);
    expect(
      workoutToPlan([
        set({
          exercise: "bench_press",
          kind: "load",
          reps: 8,
          load_kg: 30,
          warmup: true,
        }),
      ]),
    ).toEqual([]);
  });
});

describe("planNameOf", () => {
  it("writes the day the workout began", () => {
    expect(planNameOf(new Date(2026, 11, 22, 18, 30).getTime())).toBe("Workout 22 Dec");
    expect(planNameOf(new Date(2027, 0, 3, 7).getTime())).toBe("Workout 3 Jan");
  });
});
