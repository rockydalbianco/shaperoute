import { useEffect, useSyncExternalStore } from "react";

import type { DayShape } from "../gym/shapePlan";

/**
 * The shape of «Draw» chosen elsewhere (TASK-600, ADR-0466): a run of a plan
 * with shapes opens «Draw» with its shape (or word) written, as
 * `chooseDrawDistance` writes its distance. App.tsx keeps the shape; it asks
 * here to hear of one. The run's day stays known until the day is over, so
 * a shape that does not fit offers the circle and «Record freely», never a
 * distance far over the day's (planDayProblem.ts).
 */

/** The run of the plan «Draw» was opened for: its shape and metres. */
export type PlanDay = { shape: DayShape; metres: number; on: string };

/** Who writes the shape of «Draw» when asked from elsewhere. */
const askers = new Set<(shape: DayShape) => void>();
const listeners = new Set<() => void>();
let planDay: PlanDay | null = null;

/** YYYY-MM-DD of `date`, on the phone's clock. */
function dayOf(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function told(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** A run of the plan to «Draw»: its shape written, its day kept. */
export function chooseDrawShape(
  shape: DayShape,
  metres: number,
  now: Date = new Date(),
): void {
  planDay = { shape, metres, on: dayOf(now) };
  told();
  for (const ask of askers) {
    ask(shape);
  }
}

/** The run of the plan «Draw» was opened for today; null on another day. */
export function planDayOf(now: Date = new Date()): PlanDay | null {
  return planDay !== null && planDay.on === dayOf(now) ? planDay : null;
}

/** The day forgotten (and the tests' start). */
export function forgetPlanDay(): void {
  planDay = null;
  told();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The run of the plan «Draw» was opened for today, for the route's
 * problems. */
export function usePlanDay(): PlanDay | null {
  const kept = useSyncExternalStore(subscribe, () => planDay);
  return kept === null ? null : planDayOf();
}

/** App.tsx: `ask` writes a shape chosen elsewhere in «Draw». */
export function useDrawShapeAsker(ask: (shape: DayShape) => void): void {
  useEffect(() => {
    askers.add(ask);
    return () => {
      askers.delete(ask);
    };
  }, [ask]);
}
