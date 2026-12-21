import { useEffect, useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { gymKey } from "./gymKey";
import { planForToday } from "./plans";
import {
  closeUnanswered,
  newWorkout,
  settle,
  unanswered,
  type Workout,
  type WorkoutPlan,
} from "./workout";
import { loadWorkout, saveWorkout } from "./workoutStore";

/**
 * The workout at the gym under way, one for the app (TASK-385 part B): kept
 * here and in its file at every change, so «Start workout» in «Draw» and the
 * screen over the app read the same one, and an app opened again finds it.
 */

/** undefined until the file is read, at the first use. */
let held: Workout | null | undefined;
const listeners = new Set<() => void>();

/**
 * The time the workout's moving pieces show (the clock, the rest, «Still
 * training?», TASK-535 part D): moved by the workout's own tick, once a
 * second, with no timer of their own; set again at every change of the
 * workout, so a piece drawn then reads the time of that change.
 */
let clockMs = Date.now();
const clockListeners = new Set<() => void>();

function moveClock(at: number): void {
  clockMs = at;
  for (const listener of [...clockListeners]) {
    listener();
  }
}

/** For `useNow`: called again each second while a workout lasts. */
export function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  return () => clockListeners.delete(listener);
}

/** For `useNow`: the time as the workout's tick last moved it. */
export function clockNow(): number {
  return clockMs;
}

function now(): Workout | null {
  if (held === undefined) {
    held = loadWorkout();
    clockMs = Date.now();
  }
  return held;
}

function put(next: Workout | null): void {
  held = next;
  clockMs = Date.now();
  saveWorkout(next);
  for (const listener of [...listeners]) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Another account signed in, or none (TASK-507): its own workout is read
// again, another's stays hidden in the file until that account is back.
onOwnerChange(() => {
  held = undefined;
  for (const listener of [...listeners]) {
    listener();
  }
});

/** «Start workout»: a new workout, unless one is under way already. It
 * follows today's plan (TASK-411 C, ADR-0341 point 4), or `plan` when given;
 * null: «Start without the plan». */
export function startGymWorkout(
  nowMs: number = Date.now(),
  plan: WorkoutPlan | null | undefined = undefined,
): void {
  if (now() === null) {
    const followed = plan === undefined ? planForToday(new Date(nowMs)) : plan;
    put(newWorkout(gymKey(nowMs), nowMs, followed));
  }
}

/** Changes the workout with `change` at this moment; false when there is
 * none or the change is refused (a set that is no set). */
export function changeWorkout(
  change: (workout: Workout, nowMs: number) => Workout | null,
): boolean {
  const workout = now();
  if (workout === null) {
    return false;
  }
  const next = change(workout, Date.now());
  if (next === null) {
    return false;
  }
  put(next);
  return true;
}

/** «Save» done or «Discard»: no workout any more. */
export function endGymWorkout(): void {
  put(null);
}

/** For the tests: forget what was read, as an app opened again. */
export function forgetHeldWorkout(): void {
  held = undefined;
  listeners.clear();
  clockListeners.clear();
}

/** How often the screen ticks while a workout lasts. */
export const TICK_MS = 1000;

/**
 * The workout, looked at each second while it lasts: a rest that ran out
 * is counted, and a workout nobody answered «Still training?» for ends at
 * its last set. Only a change of the workout draws its screen again: the
 * time that moves is read by the pieces that show it (`useNow`, TASK-535
 * part D).
 */
export function useWorkout(): { workout: Workout | null } {
  const workout = useSyncExternalStore(subscribe, now, now);
  const going = workout !== null && workout.endedMs === null;
  useEffect(() => {
    if (!going) {
      return;
    }
    const tick = () => {
      const at = Date.now();
      moveClock(at);
      changeWorkout((current) => {
        if (current.endedMs !== null) {
          return null;
        }
        if (unanswered(current, at)) {
          return closeUnanswered(current);
        }
        // A tick late: the rest's own alert (restAlert.ts) rings at its end
        // first; it is counted to its end all the same.
        const settled = settle(current, at - TICK_MS);
        return settled === current ? null : settled;
      });
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [going]);
  return { workout };
}
