import { File, Paths } from "expo-file-system";

import type { RecordedRun } from "../activities/recordedRun";
import type { Activity as SavedRun } from "../api/activities";
import { importedTrack } from "../imports/importFile";
import { type HealthRoutes, isOffered, type RouteWorkout } from "./workoutRoutes";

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
 *
 * Nothing of them leaves the phone (TASK-598 part F, the scan of
 * 2026-12-10): whether MuW has one is told by what the phone holds of the
 * account, its runs as listed and those waiting to be sent, never by asking
 * the API with its key. One that MuW has but the phone does not list is
 * still caught at «Save», as every import is.
 */

/** Where the «Not now» mark is kept, as the Feed's tab is. It stays on the
 * phone: the API is never told. */
export const NEW_WORKOUTS_FILE = "new-workouts.json";

/** With no mark yet, the workouts of the last days only: not years of a
 * watch at once. */
export const FIRST_LOOK_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The most workouts checked against what the phone holds of MuW, the
 * newest first. Their routes are read by the reader as it lists them
 * (`health/workoutRoutes.ts`), once each while the app is open. */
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
      isOffered(workout) &&
      workout.hasRoute &&
      workout.startMs > after &&
      workout.startMs <= nowMs,
  );
}

/** A stretch of time, in milliseconds. */
export type Span = { startMs: number; endMs: number };

/** What the phone knows MuW has, without asking the API: the keys of the
 * account's runs, as listed and waiting, and when they were. */
export type KeptHere = {
  keys: ReadonlySet<string>;
  spans: readonly Span[];
  /**
   * With runs older than those listed (`more`), the start of the oldest
   * listed: before it the phone cannot tell, and proposes nothing (the
   * review of #2270, S1). Null when the list is whole.
   */
  listedFromMs: number | null;
};

/** The stretch of a run waiting to be sent: its first and last fix. */
export function spanOfWaiting(run: RecordedRun): Span | null {
  const { track } = run.request;
  const first = track[0];
  const last = track[track.length - 1];
  return first === undefined || last === undefined
    ? null
    : { startMs: first.time_ms, endMs: last.time_ms };
}

/** The runs of the account the phone holds: those of «My activities» as
 * listed (`started_at` and the time moving) and those waiting to be sent
 * (their first and last fix). */
export function keptHere(
  listed: readonly Pick<SavedRun, "id" | "started_at" | "duration_s">[],
  waiting: readonly RecordedRun[],
  more = false,
  /** Runs seen waiting earlier while the app is open, by key: one sent
   * since is in neither the outbox nor, until the list comes again, the
   * list (the review of #2270, N5). */
  seen: ReadonlyMap<string, Span | null> = new Map(),
): KeptHere {
  const keys = new Set<string>();
  const spans: Span[] = [];
  let oldest = Number.POSITIVE_INFINITY;
  for (const run of listed) {
    keys.add(run.id);
    const startMs = Date.parse(run.started_at);
    if (Number.isFinite(startMs)) {
      spans.push({ startMs, endMs: startMs + run.duration_s * 1000 });
      oldest = Math.min(oldest, startMs);
    }
  }
  for (const run of waiting) {
    keys.add(run.id);
    const span = spanOfWaiting(run);
    if (span !== null) {
      spans.push(span);
    }
  }
  for (const [key, span] of seen) {
    keys.add(key);
    if (span !== null) {
      spans.push(span);
    }
  }
  // With more runs than listed and none listed, nothing can be told.
  return { keys, spans, listedFromMs: more ? oldest : null };
}

/**
 * The same outing told twice: the two stretches share at least half of the
 * shorter one. A run MuW recorded and the watch's workout of it start and
 * end a little apart, and have different first points, so their keys
 * differ (TASK-598 part F).
 */
export function sameOuting(a: Span, b: Span): boolean {
  const shorter = Math.min(a.endMs - a.startMs, b.endMs - b.startMs);
  if (!(shorter > 0)) {
    return false;
  }
  const shared = Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs);
  return shared >= shorter / 2;
}

type Look = {
  routes: HealthRoutes;
  nowMs: number;
  notNowMs: number | null;
  /** What the phone holds of the account (`keptHere`). */
  kept: KeptHere;
};

/**
 * The fresh workouts that MuW does not have yet. Apple Health is asked only
 * for those after the mark. One that started before the oldest run listed,
 * when there are more, is left out: the phone cannot tell. One whose time
 * is that of a run MuW has is the same outing. The others, at most
 * MOST_CHECKED, have their track made as «From Apple Health» makes it and
 * its key looked for among the account's runs on the phone. A route MuW
 * could not keep (too old, no times) is no proposal; Apple Health that
 * fails is no workout.
 */
export async function newWorkouts({
  routes,
  nowMs,
  notNowMs,
  kept,
}: Look): Promise<RouteWorkout[]> {
  const after = notNowMs ?? nowMs - FIRST_LOOK_DAYS * DAY_MS;
  let listed: RouteWorkout[];
  try {
    listed = await routes.workouts(nowMs, after);
  } catch {
    return [];
  }
  const found: RouteWorkout[] = [];
  const { listedFromMs } = kept;
  const toCheck = freshWorkouts(listed, notNowMs, nowMs).filter(
    (workout) =>
      (listedFromMs === null || workout.startMs >= listedFromMs) &&
      !kept.spans.some((span) => sameOuting(span, workout)),
  );
  for (const workout of toCheck.slice(0, MOST_CHECKED)) {
    try {
      const track = await routes.track(workout.id);
      if (track === null) {
        continue;
      }
      const outcome = importedTrack(track);
      if (outcome.kind === "ok" && !kept.keys.has(outcome.imported.id)) {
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
