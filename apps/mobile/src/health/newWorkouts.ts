import { File, Paths } from "expo-file-system";

import { importedTrack } from "../imports/importFile";
import type { HealthRoutes, RouteWorkout } from "./workoutRoutes";

/**
 * «New from your watch» (TASK-598 part B, ADR-0464, the user's choice 2 of
 * 2026-12-08): the workouts with a route that other apps saved in Apple
 * Health since the last look, not yet in MuW, for the card at the top of
 * the Feed that proposes them.
 *
 * Read only while the Feed is on the screen, in the foreground: never in
 * the background (that would want `healthkit.background-delivery` and a
 * native build). Nothing is asked: Apple Health's sheet opens only from
 * «From Apple Health» itself, so without the permission there are no
 * workouts, and no card.
 */

/**
 * The card's own switch (TASK-598 part F, the scan of 2026-12-10): off
 * until it tells whether MuW has a workout from the phone alone. Until then
 * it asked the API by each workout's key, for workouts never added.
 * «From Apple Health» (part A) does not read it.
 */
export const NEW_WORKOUTS_CARD_ON: boolean = false;

/** Where the «Not now» mark is kept, as the Feed's tab is. It stays on the
 * phone: the API is never told. */
export const NEW_WORKOUTS_FILE = "new-workouts.json";

/** With no mark yet, the workouts of the last days only: not years of a
 * watch at once. */
export const FIRST_LOOK_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The most routes read to know whether MuW has them: each is thousands
 * of points. */
export const MOST_CHECKED = 10;

/**
 * The start of the newest workout put off with «Not now»: the card comes
 * back only for one that started later. Null when there is none, or the
 * file cannot be read.
 */
export function loadNotNow(): number | null {
  try {
    const file = new File(Paths.document, NEW_WORKOUTS_FILE);
    if (!file.exists) {
      return null;
    }
    const data: unknown = JSON.parse(file.textSync());
    const ms =
      typeof data === "object" && data !== null && "notNowMs" in data
        ? data.notNowMs
        : null;
    return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

/** Keeps the mark for the next openings; a phone that refuses keeps
 * nothing. */
export function saveNotNow(startMs: number): void {
  try {
    const file = new File(Paths.document, NEW_WORKOUTS_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify({ notNowMs: startMs }));
  } catch {
    // The card stays hidden while the app is open.
  }
}

/**
 * The workouts worth a look: with a route, started after the mark (or,
 * with none, within the last FIRST_LOOK_DAYS), and not in the future. The
 * newest first, as Apple Health gives them.
 */
export function freshWorkouts(
  workouts: readonly RouteWorkout[],
  notNowMs: number | null,
  nowMs: number,
): RouteWorkout[] {
  const after = notNowMs ?? nowMs - FIRST_LOOK_DAYS * DAY_MS;
  return workouts.filter(
    (workout) =>
      workout.hasRoute && workout.startMs > after && workout.startMs <= nowMs,
  );
}

type Look = {
  routes: HealthRoutes;
  nowMs: number;
  notNowMs: number | null;
  /** Whether the run of this key is already the account's
   * (`useActivitiesDoor().alreadyKept`). */
  alreadyKept: (id: string) => Promise<boolean>;
};

/**
 * The fresh workouts that MuW does not have yet: each one's route is read
 * as «From Apple Health» reads it, and its key asked to the account. A
 * route MuW could not keep (too old, no times) is no proposal. At most
 * MOST_CHECKED are read; Apple Health that fails is no workout.
 */
export async function newWorkouts({
  routes,
  nowMs,
  notNowMs,
  alreadyKept,
}: Look): Promise<RouteWorkout[]> {
  let listed: RouteWorkout[];
  try {
    listed = await routes.workouts(nowMs);
  } catch {
    return [];
  }
  const found: RouteWorkout[] = [];
  for (const workout of freshWorkouts(listed, notNowMs, nowMs).slice(0, MOST_CHECKED)) {
    try {
      const track = await routes.track(workout.id);
      if (track === null) {
        continue;
      }
      const outcome = importedTrack(track);
      if (outcome.kind === "ok" && !(await alreadyKept(outcome.imported.id))) {
        found.push(workout);
      }
    } catch {
      // One that cannot be read is left out.
    }
  }
  return found;
}

/** The mark «Not now» leaves: the newest start of those shown; null for
 * none. */
export function notNowMark(shown: readonly RouteWorkout[]): number | null {
  let newest: number | null = null;
  for (const workout of shown) {
    if (newest === null || workout.startMs > newest) {
      newest = workout.startMs;
    }
  }
  return newest;
}
