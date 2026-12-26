import type { RunActivity } from "@shaperoute/shared-types";

import { isPreview } from "../updates/channel";

/**
 * The workouts of Apple Health with no route (TASK-672, ADR-0489): a
 * workout at the gym, a yoga class, a swim in a pool, which «From Apple
 * Health» lists in grey today («No route in Apple Health», the choice of
 * 2026-11-23). Here is which of them MuW can add as an activity without a
 * track, and the key such an activity gets.
 *
 * Nothing is read, kept or sent here.
 */

/** Whether a workout with no route can be picked in «From Apple Health»:
 * on only in the testers' preview (part A2), for the user's trial on the
 * phone. Off for everybody else until its privacy sentence is in the app
 * and on the site (part B, with the user's yes). */
export const HEALTH_TRACKLESS_ON: boolean = isPreview();

/** HKWorkoutActivityType, Apple's own numbers, of the workouts MuW adds
 * without a track (the user's choice 1 of 2026-12-22): traditional and
 * functional strength training, core training and HIIT are a workout at the
 * gym; flexibility and cooldown are stretching. Dance, pilates, tennis and
 * the others stay grey. */
const TRACKLESS: Readonly<Record<number, RunActivity>> = {
  50: "gym",
  20: "gym",
  59: "gym",
  63: "gym",
  57: "yoga",
  62: "stretching",
  80: "stretching",
  46: "swimming",
};

/** The sport a workout with no route is added as; null for the ones MuW
 * does not add. A swim is one in a pool: open water has a route. */
export function tracklessSport(activityType: number): RunActivity | null {
  return TRACKLESS[activityType] ?? null;
}

/** What a key of an activity is, as the API takes it. */
const KEY_PATTERN = /^[a-z0-9]{8,40}$/;

/** The key of the activity a workout of Apple Health becomes: Health's own
 * UUID of it, lower case, without its dashes (the user's choice 5): the
 * same workout is always the same activity, so it is never added twice.
 * Null for an id that makes no key. */
export function tracklessKey(healthId: string): string | null {
  const key = healthId.replace(/-/g, "").toLowerCase();
  return KEY_PATTERN.test(key) ? key : null;
}
