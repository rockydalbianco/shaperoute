import type { GymPlan } from "@shaperoute/shared-types";

import { outingTitle } from "../gym/outingDay";
import { todayPlans } from "../gym/plans";
import { runTitle } from "../gym/runDay";

/**
 * What MuW wants in its own calendar of the phone (TASK-635, ADR-0482):
 * the days ahead of the plans, as all-day events, and the activities done,
 * with their real start and length. Each event has a key that stays the
 * same from one reading to the next, so writing again never doubles it.
 *
 * Only a list is worked out here: nothing of the phone is touched.
 */

/** How far ahead the days of the plans are written. A plan is at most 24
 * weeks long; one that repeats without an end is written this far, and the
 * window moves on with the days. */
export const PLAN_HORIZON_DAYS = 182;

/** An event shorter than this would not show in a day's column. */
export const MIN_EVENT_MS = 60_000;

export type WantedEvent = {
  /** `plan:<plan key>:<YYYY-MM-DD>` or `done:<activity id>`. */
  key: string;
  title: string;
  notes: string;
  allDay: boolean;
  /** The start; of an all-day event, the day's first moment on the phone's
   * clock. */
  startMs: number;
  /** The end; of an all-day event, the same day's. */
  endMs: number;
};

/** An activity done, as the calendar needs it: the texts are the caller's
 * (the sport's name, the distance in the app's units). */
export type DoneItem = {
  id: string;
  startedMs: number;
  durationS: number;
  title: string;
  notes: string;
};

/** `YYYY-MM-DD` of `date` on the phone's clock. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * The days of the plans from today on, one all-day event for each plan with
 * a workout that day. A day with an activity done on it (`doneDays`, as
 * `dayKey` writes them) has none: the activity's own event stands for it.
 * Days gone by are not wanted any more, so an all-day event left from
 * yesterday goes at the next writing.
 */
export function planDayEvents(
  plans: GymPlan[],
  now: Date,
  doneDays: ReadonlySet<string> = new Set(),
  days: number = PLAN_HORIZON_DAYS,
): WantedEvent[] {
  const events: WantedEvent[] = [];
  for (let ahead = 0; ahead < days; ahead += 1) {
    // Noon, so the day is the same whatever the clock change of that night.
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, 12);
    const iso = dayKey(at);
    if (doneDays.has(iso)) {
      continue;
    }
    const start = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
    for (const one of todayPlans(plans, at)) {
      const title =
        one.outing !== undefined
          ? outingTitle(one.outing)
          : one.run !== undefined
            ? runTitle(one.run)
            : one.name;
      events.push({
        key: `plan:${one.key}:${iso}`,
        title,
        notes: one.plan === title ? "" : one.plan,
        allDay: true,
        startMs: start,
        endMs: start,
      });
    }
  }
  return events;
}

/**
 * The activities done, each an event with its real start and length. Those
 * begun before `sinceMs` (when the switch was turned on) are left out
 * unless the whole history was asked for.
 */
export function doneEvents(
  items: readonly DoneItem[],
  sinceMs: number,
  history: boolean,
): WantedEvent[] {
  return items
    .filter((one) => history || one.startedMs >= sinceMs)
    .map((one) => ({
      key: `done:${one.id}`,
      title: one.title,
      notes: one.notes,
      allDay: false,
      startMs: one.startedMs,
      endMs: one.startedMs + Math.max(one.durationS * 1000, MIN_EVENT_MS),
    }));
}

/** The days, as `dayKey` writes them, with an activity done. */
export function daysDone(items: readonly DoneItem[]): Set<string> {
  return new Set(items.map((one) => dayKey(new Date(one.startedMs))));
}

/** Everything wanted now: the activities done, then the days ahead. */
export function wantedEvents(
  plans: GymPlan[],
  items: readonly DoneItem[],
  now: Date,
  sinceMs: number,
  history: boolean,
): WantedEvent[] {
  return [
    ...doneEvents(items, sinceMs, history),
    ...planDayEvents(plans, now, daysDone(items)),
  ];
}

/** How many activities «Add past activities too» would bring in: those not
 * written yet because they are older than the switch. */
export function pastCount(items: readonly DoneItem[], sinceMs: number): number {
  return items.filter((one) => one.startedMs < sinceMs).length;
}
