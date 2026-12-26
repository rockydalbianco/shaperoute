import type { GymHistory } from "@shaperoute/shared-types";

import { isGymHistory } from "../api/gymHistory";
import { keptList } from "../storage/keptList";
import { historyKey, type WaitingWorkout, withWaiting } from "./exerciseHistory";
import { entryOf } from "./setKinds";

/**
 * The last history the API gave for each exercise (TASK-483 part B), kept
 * on the phone: a gym in a basement often has no network, and «Last time»
 * is wanted there. Only the first page, as the API gave it; the workouts
 * still waiting to be sent are added on reading (exerciseHistory.withWaiting).
 */

export const GYM_HISTORY_FILE = "gym-history.json";

/** The exercises kept, of every account together: the most recent stay. */
export const MAX_KEPT_HISTORIES = 40;

type KeptHistory = {
  /** The account it belongs to (User.id). */
  owner: number;
  /** exerciseHistory.historyKey of the exercise. */
  of: string;
  history: GymHistory;
  /** Made here from the workouts sent, with no answer of the API under it
   * (TASK-653): for «Recent» only, as it may miss what was done before. */
  partial?: true;
};

function isKeptHistory(value: unknown): value is KeptHistory {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.owner === "number" &&
    typeof item.of === "string" &&
    isGymHistory(item.history)
  );
}

const kept = keptList(GYM_HISTORY_FILE, isKeptHistory);

/** The history of an exercise never done. */
const NOTHING_YET: GymHistory = {
  workouts_count: 0,
  points: [],
  records: [],
  workouts: [],
};

/** The history of `of` the phone has for `owner`; null when none. */
export function keptHistory(owner: number, of: string): GymHistory | null {
  const item = kept.load().find((one) => one.owner === owner && one.of === of);
  return item === undefined || item.partial === true ? null : item.history;
}

/** keptHistory for the exercises of a whole workout, in one read of the file
 * (TASK-664). */
export function keptHistoriesFor(owner: number): (of: string) => GymHistory | null {
  const mine = kept
    .load()
    .filter((item) => item.owner === owner && item.partial !== true);
  return (of) => mine.find((item) => item.of === of)?.history ?? null;
}

/** Every history the phone has for `owner`, the partial ones too: what
 * «Recent» of «+ Exercise» counts (TASK-653). */
export function keptHistories(owner: number): GymHistory[] {
  return kept
    .load()
    .filter((item) => item.owner === owner)
    .map((item) => item.history);
}

/**
 * Adds `workout`, which the API has just taken, to the history of each of
 * its exercises (TASK-653). A history is read as an exercise is chosen, so
 * it misses the very workout it was chosen for: once that one has left the
 * phone's file, «Recent» would not know it, nor «Last time» in a gym without
 * a network. An exercise with no history here gets a partial one. One read
 * and one write for the whole workout; its exercises come first, as if just
 * asked for. The API's next answer takes their place, as ever.
 */
export function keepWorkout(owner: number, workout: WaitingWorkout): void {
  const list = kept.load();
  const mine = new Map(
    list.flatMap((item) => (item.owner === owner ? [[item.of, item] as const] : [])),
  );
  const done = new Map<string, KeptHistory>();
  // An exercise as its last set in the workout says it, as on the API.
  const entries = new Map(
    (workout.request.sets ?? []).map((set) => {
      const entry = entryOf(set);
      return [historyKey(entry), entry] as const;
    }),
  );
  for (const [of, entry] of entries) {
    // One's own exercise written with another kind starts anew: its kind is
    // that of its last set, as the API says it.
    const found = mine.get(of);
    const before =
      (found?.history.kind ?? entry.kind) === entry.kind ? found : undefined;
    done.set(of, {
      owner,
      of,
      history: withWaiting(before?.history ?? NOTHING_YET, [workout], entry),
      ...(before === undefined || before.partial === true ? { partial: true } : {}),
    });
  }
  if (done.size === 0) {
    return;
  }
  const others = list.filter((item) => !(item.owner === owner && done.has(item.of)));
  kept.save([...done.values(), ...others].slice(0, MAX_KEPT_HISTORIES));
}

/**
 * Takes the workout `id`, which the user has deleted, out of every history
 * kept for `owner` (TASK-653): its sets, its point and its records, so no
 * number of it is shown again, nor its exercises in «Recent» for it alone.
 * The other workouts go on serving «Last time»; a record taken out is not
 * known until the API's next answer, and nothing is said against it.
 */
export function dropWorkout(owner: number, id: string): void {
  const list = kept.load();
  const next = list.flatMap((item): KeptHistory[] => {
    const { workouts, points, records, workouts_count } = item.history;
    const left = workouts.filter((workout) => workout.id !== id);
    const others = points.filter((point) => point.workout !== id);
    if (
      item.owner !== owner ||
      (left.length === workouts.length && others.length === points.length)
    ) {
      return [item];
    }
    const history: GymHistory = {
      ...item.history,
      workouts_count: Math.max(0, workouts_count - 1),
      workouts: left,
      points: others,
      records: records.filter((record) => record.workout !== id),
    };
    return left.length === 0 ? [] : [{ ...item, history }];
  });
  if (next.length !== list.length || next.some((item, n) => item !== list[n])) {
    kept.save(next);
  }
}

/** Keeps `history` of `of` for `owner`, first; the oldest go past the most. */
export function keepHistory(owner: number, of: string, history: GymHistory): void {
  const others = kept
    .load()
    .filter((item) => !(item.owner === owner && item.of === of));
  kept.save([{ owner, of, history }, ...others].slice(0, MAX_KEPT_HISTORIES));
}

/** Lets go of every history kept for `owner` (account/phoneOwners.ts,
 * TASK-507): another person's «Last time» is not shown. */
export function forgetHistoriesOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}
