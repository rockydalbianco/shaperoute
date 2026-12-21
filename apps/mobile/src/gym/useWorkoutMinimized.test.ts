/**
 * A workout made small (TASK-633): which one is, and until when.
 */
import { isMinimized } from "./useWorkoutMinimized";
import type { Workout } from "./workout";

function workout(key: string, endedMs: number | null = null): Workout {
  return { key, endedMs } as Workout;
}

test("only the workout that was made small is small", () => {
  expect(isMinimized(workout("a"), "a")).toBe(true);
  expect(isMinimized(workout("a"), null)).toBe(false);
  expect(isMinimized(workout("b"), "a")).toBe(false);
  expect(isMinimized(null, "a")).toBe(false);
});

test("a workout that ended is never small", () => {
  expect(isMinimized(workout("a", 1), "a")).toBe(false);
});
