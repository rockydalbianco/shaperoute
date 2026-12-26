import type { GymHistory } from "@shaperoute/shared-types";

import { gymExercise } from "./catalog";
import { historyKey, type WaitingWorkout } from "./exerciseHistory";
import { keptHistories } from "./gymHistoryCache";
import { loadGymOutbox } from "./gymOutbox";
import { type Entry, entryOf } from "./setKinds";

/**
 * «Recent» of «+ Exercise» (TASK-653): what was done in the last
 * four weeks, what is done most often first, so the exercise one is about to
 * do again is a touch away. From what the phone has already: the histories
 * kept for «Last time» (gymHistoryCache.ts) and the workouts still waiting
 * to be sent. Nothing is asked of the API.
 */

/** How far back a workout counts. */
export const RECENT_DAYS = 28;
/** The most the row shows. */
export const MAX_RECENT = 12;

const DAY_MS = 86_400_000;

type Done = {
  entry: Entry;
  /** The workouts it was done in: one counts once, in a kept history and
   * in the waiting file too. */
  workouts: Set<string>;
  lastMs: number;
};

/**
 * The exercises of `histories` and `waiting` done in the RECENT_DAYS before
 * `nowMs`: the one done in more workouts first, then the latest. A warm-up
 * set alone does not make one done; one's own exercise has the name last
 * written for it; one the catalog has no more is left out.
 */
export function recentExercises(
  histories: readonly GymHistory[],
  waiting: readonly WaitingWorkout[],
  nowMs: number,
): Entry[] {
  const workouts = [
    ...histories.flatMap((history) => history.workouts),
    ...waiting.map(({ key, request }) => ({
      id: key,
      started_at: request.started_at,
      sets: request.sets ?? [],
    })),
  ];
  const done = new Map<string, Done>();
  for (const { id, started_at, sets } of workouts) {
    const atMs = new Date(started_at).getTime();
    if (!(atMs <= nowMs && atMs >= nowMs - RECENT_DAYS * DAY_MS)) {
      continue;
    }
    for (const set of sets) {
      const entry = set.warmup === true ? null : entryToAdd(entryOf(set));
      if (entry === null) {
        continue;
      }
      const key = historyKey(entry);
      const known = done.get(key);
      if (known === undefined) {
        done.set(key, { entry, workouts: new Set([id]), lastMs: atMs });
        continue;
      }
      known.workouts.add(id);
      if (atMs > known.lastMs) {
        known.lastMs = atMs;
        known.entry = entry;
      }
    }
  }
  return [...done.values()]
    .sort((a, b) => b.workouts.size - a.workouts.size || b.lastMs - a.lastMs)
    .map((item) => item.entry);
}

/** `entry` as the picker adds it: one of the catalog with the catalog's
 * kind; null for a key the catalog has not. */
function entryToAdd(entry: Entry): Entry | null {
  if (!("exercise" in entry)) {
    return entry.name.trim() === "" ? null : entry;
  }
  const known = gymExercise(entry.exercise);
  return known === undefined ? null : { exercise: known.key, kind: known.kind };
}

/** The row of the account `owner`, of the exercises `fits` takes; empty for
 * nobody signed in. It reads the phone's files: once each time the picker
 * opens. */
export function recentOf(
  owner: number | null,
  fits: (entry: Entry) => boolean = () => true,
  nowMs: number = Date.now(),
): Entry[] {
  if (owner === null) {
    return [];
  }
  const waiting = loadGymOutbox().filter(
    (item) => item.owner === owner && item.refused === undefined,
  );
  return recentExercises(keptHistories(owner), waiting, nowMs)
    .filter(fits)
    .slice(0, MAX_RECENT);
}
