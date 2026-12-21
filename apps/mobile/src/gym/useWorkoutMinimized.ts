import { useSyncExternalStore } from "react";

import type { SetTexts } from "./SetFields";
import type { Workout } from "./workout";
import { loadWorkout } from "./workoutStore";

/**
 * A workout at the gym made small (TASK-633, ADR-0479): its screen steps
 * down and a bar over the app stands for it (`WorkoutBar`), until the bar is
 * touched or the workout asks for an answer. Only here, in memory: it is not
 * part of the workout, is not saved and never goes to the server, so an app
 * opened again shows the workout whole.
 */

/** The key of the workout made small; null when none is. */
let small: string | null = null;
const listeners = new Set<() => void>();

function put(next: string | null): void {
  if (small === next) {
    return;
  }
  small = next;
  for (const listener of [...listeners]) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function smallKey(): string | null {
  return small;
}

/** What was typed in the boxes of a set and not logged, as the workout was
 * made small: its screen is drawn anew when it comes back, and starts from
 * these. */
let typedThen: { key: string; typed: SetTexts | null } | null = null;

/** Makes the workout under way small: the bar shows, the app is free.
 * `typed` is what the boxes of its next set hold, kept for its return. */
export function minimizeWorkout(workout: Workout, typed: SetTexts | null = null): void {
  if (workout.endedMs === null) {
    typedThen = { key: workout.key, typed };
    put(workout.key);
  }
}

/** What the boxes of `workout` held when it was last made small; null when
 * it never was, or nothing was typed. */
export function typedBefore(workout: Workout): SetTexts | null {
  return typedThen !== null && typedThen.key === workout.key ? typedThen.typed : null;
}

/** The workout's screen comes back over the app. */
export function restoreWorkout(): void {
  put(null);
}

/** Whether `workout` is small now: only one under way, and only the one that
 * was made small (the next workout starts whole). */
export function isMinimized(workout: Workout | null, key: string | null): boolean {
  return workout !== null && workout.endedMs === null && workout.key === key;
}

/** Whether `workout` is small, followed. */
export function useWorkoutMinimized(workout: Workout | null): boolean {
  const key = useSyncExternalStore(subscribe, smallKey, smallKey);
  return isMinimized(workout, key);
}

/**
 * Whether a workout is still under way, as kept on the phone: what the live
 * link asks when a screen of the workout goes (useLiveShareNumbers), so that
 * making it small or whole again does not end the link.
 */
export function workoutGoesOn(): boolean {
  const kept = loadWorkout();
  return kept !== null && kept.endedMs === null;
}
