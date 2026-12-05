import {
  STRETCH_ROUTINES_MAX,
  type StretchRoutine,
  type StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { oneRoundAtATime } from "../api/oneRoundAtATime";
import {
  dropStretchRoutine,
  fetchStretchRoutines,
  isStretchRoutine,
  saveStretchRoutine,
} from "../api/stretchRoutines";
import { gymKey } from "../gym/gymKey";
import { useFollowsDoor } from "../social/followsDoor";
import { keptList } from "../storage/keptList";

/**
 * The stretching routines someone made (TASK-466 part E, ADR-0378, «My
 * routines»), on the phone: each account's, in a file of the app's
 * documents, so they are there without a network; a change waits there
 * until the API has it, a routine deleted too. The API's list, when it
 * comes, replaces the ones it has a newer change of; a change of this phone
 * not sent yet stays. The same way as the gym plans (gym/plans.ts).
 *
 * At most 20 an account, as the API keeps: a new one past them is refused
 * here first, so it never waits for an API that would refuse it.
 */

export const ROUTINES_FILE = "stretch-routines.json";

export type KeptRoutine = StretchRoutine & {
  owner: number;
  /** «sent»: the API has it as it is here; «waiting»: changed here, not
   * sent yet; «dropped»: deleted here, the API not told yet. */
  state: "sent" | "waiting" | "dropped";
};

function isKeptRoutine(value: unknown): value is KeptRoutine {
  if (!isStretchRoutine(value)) {
    return false;
  }
  const { owner, state } = value as unknown as Record<string, unknown>;
  return (
    typeof owner === "number" &&
    (state === "sent" || state === "waiting" || state === "dropped")
  );
}

const kept = keptList(ROUTINES_FILE, isKeptRoutine);
const listeners = new Set<() => void>();
let all: KeptRoutine[] | null = null;

function everything(): KeptRoutine[] {
  if (all === null) {
    all = kept.load();
  }
  return all;
}

function put(next: KeptRoutine[]): void {
  all = next;
  kept.save(next);
  for (const listener of listeners) {
    listener();
  }
}

function byOrder(a: StretchRoutine, b: StretchRoutine): number {
  return a.position - b.position || a.key.localeCompare(b.key);
}

function shown(list: KeptRoutine[], owner: number): KeptRoutine[] {
  return list
    .filter((routine) => routine.owner === owner && routine.state !== "dropped")
    .sort(byOrder);
}

/** The routines of `owner`, in their order, without the deleted ones. */
export function routinesOf(owner: number): KeptRoutine[] {
  return shown(everything(), owner);
}

/** Whether `owner` may make one more: fewer than 20. */
export function hasRoomFor(owner: number): boolean {
  return routinesOf(owner).length < STRETCH_ROUTINES_MAX;
}

/** A routine made or changed here: kept, waiting for the API. A new one
 * (`key` null) past the 20: «full», nothing kept. */
export function keepRoutine(
  owner: number,
  key: string | null,
  routine: StretchRoutinePosted,
  nowMs: number = Date.now(),
): KeptRoutine | "full" {
  const before = everything().find(
    (one) => one.owner === owner && one.key === key && one.state !== "dropped",
  );
  if (before === undefined && !hasRoomFor(owner)) {
    return "full";
  }
  const others = everything().filter(
    (one) => !(one.owner === owner && one.key === key),
  );
  const position =
    before?.position ??
    Math.min(
      100,
      routinesOf(owner).reduce((last, one) => Math.max(last, one.position + 1), 0),
    );
  const next: KeptRoutine = {
    name: routine.name,
    items: routine.items.map(({ exercise, seconds }) => ({ exercise, seconds })),
    key: key ?? gymKey(nowMs),
    position,
    updated_at: new Date(nowMs).toISOString(),
    owner,
    state: "waiting",
  };
  put([...others, next]);
  return next;
}

/** A routine deleted here: gone from the list, waiting to tell the API.
 * Its time is the deletion's, so a copy of the API changed before it does
 * not bring it back (TASK-569); one changed after it still does. */
export function dropRoutine(
  owner: number,
  key: string,
  nowMs: number = Date.now(),
): void {
  const updated_at = new Date(nowMs).toISOString();
  put(
    everything().map((one) =>
      one.owner === owner && one.key === key
        ? { ...one, updated_at, state: "dropped" }
        : one,
    ),
  );
}

/** The API's list for `owner`: a routine this phone has not changed since
 * comes as the API has it; one the API no longer has, and this phone has
 * not changed, is gone. */
export function mergeRoutines(owner: number, remote: StretchRoutine[]): void {
  const mine = everything().filter((one) => one.owner === owner);
  const others = everything().filter((one) => one.owner !== owner);
  const local = new Map(mine.map((one) => [one.key, one]));
  const merged: KeptRoutine[] = [];
  for (const routine of remote) {
    const here = local.get(routine.key);
    local.delete(routine.key);
    if (
      here !== undefined &&
      here.state !== "sent" &&
      here.updated_at >= routine.updated_at
    ) {
      merged.push(here);
    } else {
      merged.push({ ...routine, owner, state: "sent" });
    }
  }
  // Not on the API: only what waits to go up stays.
  for (const here of local.values()) {
    if (here.state === "waiting") {
      merged.push(here);
    }
  }
  put([...others, ...merged]);
}

/** The API has the version of `routine.key` changed at `sentAt`: it is
 * «sent» if it is still that one here; one changed again meanwhile keeps
 * waiting, for the next round (TASK-569). */
function sent(owner: number, routine: StretchRoutine, sentAt: string): void {
  put(
    everything().map((one) =>
      one.owner === owner &&
      one.key === routine.key &&
      one.state === "waiting" &&
      one.updated_at === sentAt
        ? { ...routine, owner, state: "sent" }
        : one,
    ),
  );
}

function forget(owner: number, key: string): void {
  put(everything().filter((one) => !(one.owner === owner && one.key === key)));
}

/** The API's routines in, then what waits here out; quiet when the API
 * cannot be reached or has no routines yet (404 before part EA). One round
 * at a time: a change made during one makes it go again (TASK-569). */
export const syncRoutines = oneRoundAtATime(
  async (
    apiUrl: string,
    token: string,
    owner: number,
    fetchFn?: typeof fetch,
  ): Promise<void> => {
    const options = { fetchFn };
    const list = await fetchStretchRoutines(apiUrl, token, options);
    if (list.kind !== "ok") {
      return;
    }
    mergeRoutines(owner, list.value.routines);
    for (const routine of everything().filter((one) => one.owner === owner)) {
      if (routine.state === "dropped") {
        const outcome = await dropStretchRoutine(apiUrl, token, routine.key, options);
        if (outcome.kind === "ok") {
          forget(owner, routine.key);
        }
      } else if (routine.state === "waiting") {
        const { key, owner: _owner, state: _state, ...request } = routine;
        const outcome = await saveStretchRoutine(apiUrl, token, key, request, options);
        if (outcome.kind === "ok") {
          sent(owner, outcome.value, request.updated_at);
        }
      }
    }
  },
);

/** For the tests: the file read again. */
export function forgetRoutines(): void {
  all = null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The account's routines, kept up to date with the API while shown; no
 * owner when signed out, and then none. `keep` and `drop` change them here
 * and send them; `keep` of a new one past the 20 answers «full», and
 * null when signed out: the routines are an account's.
 */
export function useMyRoutines(fetchFn?: typeof fetch): {
  owner: number | null;
  routines: KeptRoutine[];
  keep: (
    key: string | null,
    routine: StretchRoutinePosted,
  ) => KeptRoutine | "full" | null;
  drop: (key: string) => void;
} {
  const { apiUrl, account } = useFollowsDoor();
  const owner = useActivitiesDoor().owner ?? null;
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const list = useSyncExternalStore(subscribe, everything, everything);
  const routines = useMemo(
    () => (owner === null ? [] : shown(list, owner)),
    [list, owner],
  );

  const sync = useCallback(() => {
    if (apiUrl !== null && token !== null && owner !== null) {
      void syncRoutines(apiUrl, token, owner, fetchFn);
    }
  }, [apiUrl, token, owner, fetchFn]);

  useEffect(() => {
    sync();
  }, [sync]);

  return {
    owner,
    routines,
    keep: (key, routine) => {
      if (owner === null) {
        return null;
      }
      const result = keepRoutine(owner, key, routine);
      sync();
      return result;
    },
    drop: (key) => {
      if (owner !== null) {
        dropRoutine(owner, key);
        sync();
      }
    },
  };
}

/** Takes every routine of `owner` out of the file, changes not sent
 * included: they are not of the account signed in (account/phoneOwners.ts,
 * TASK-507), or the account is deleted. Those of the other accounts stay. */
export function forgetRoutinesOf(owner: number): void {
  const list = everything();
  const next = list.filter((routine) => routine.owner !== owner);
  if (next.length !== list.length) {
    put(next);
  }
}
