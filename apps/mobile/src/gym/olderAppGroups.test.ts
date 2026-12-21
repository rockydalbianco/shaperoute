import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import type { GymPlan } from "@shaperoute/shared-types";

import { isGymPlans } from "../api/gymPlans";
import { forgetPlans, keepPlan, todayPlan, workoutPlan } from "./plans";
import { entryOf } from "./setKinds";
import { logSet, newWorkout, planProgress, planStep, type Workout } from "./workout";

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

// TASK-613 A (ADR-0483): a plan with a superset and a circuit, as the API
// keeps it, read by this app, which knows nothing of `group`. It takes the
// plan, shows it on its day and follows its exercises in order, each with
// all its sets, as before; renamed here, the plan keeps its groups.

const all = plans.plans as GymPlan[];
const groups = all.find((plan) => plan.key === "pl00000000000008") as GymPlan;

test("the example's plan has a superset and a circuit", () => {
  expect(groups.items.map((item) => item.group?.kind ?? null)).toEqual([
    "superset",
    "superset",
    null,
    "circuit",
    "circuit",
    "circuit",
    "circuit",
  ]);
});

test("this app takes the answer of GET /me/gym-plans with groups in it", () => {
  expect(isGymPlans({ plans: all })).toBe(true);
});

test("this app follows a plan with groups in order, every set of an exercise first", () => {
  // Monday 21 December 2026, one of the plan's days.
  const today = todayPlan([groups], new Date(2026, 11, 21, 9));
  expect(today?.items).toEqual(groups.items);
  if (today === null) {
    throw new Error("the plan is for Mondays");
  }
  let workout: Workout = newWorkout("wk", 0, workoutPlan(today));
  expect(workout.current).toEqual(entryOf(groups.items[0]));
  expect(planProgress(workout)).toEqual({ done: 0, total: 17 });
  for (const n of [1, 2, 3]) {
    workout = logSet(workout, { reps: 10, load_kg: 50 }, n * 60_000) as Workout;
  }
  // The bench press done, the row next: no turns between them.
  expect(workout.current).toEqual(entryOf(groups.items[1]));
  expect(planStep(workout)).toEqual({ set: 1, sets: 3, then: groups.items[2] });
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

test("renamed on this phone, the plan keeps its groups", () => {
  files.clear();
  forgetPlans();
  const { key, position: _position, updated_at: _at, ...rest } = groups;
  const kept = keepPlan(7, key, { ...rest, name: "Upper body" });
  expect(kept.items).toEqual(groups.items);
});
