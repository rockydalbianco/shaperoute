import type { Gear } from "@shaperoute/shared-types";
import { useSyncExternalStore } from "react";

import type { AccountOutcome } from "../api/accounts";
import { fetchMyGear } from "../api/gear";

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** Who the list was read for: the API, the account and, in the tests, the
 * fake fetch, so one test never sees the list of another. */
type Reader = {
  baseUrl: string;
  token: string;
  fetchFn: typeof fetch | undefined;
  key: string | null | undefined;
};

type Kept = {
  reader: Reader;
  /** The list as read; null on an API without gear (404). */
  gear?: Gear[] | null;
  /** The read on its way, shared by whoever asks meanwhile. */
  asked?: Promise<AccountOutcome<Gear[] | null>>;
};

let kept: Kept | null = null;
let version = 0;
const listeners = new Set<() => void>();

function same(a: Reader, b: Reader): boolean {
  return (
    a.baseUrl === b.baseUrl &&
    a.token === b.token &&
    a.fetchFn === b.fetchFn &&
    a.key === b.key
  );
}

function changed(): void {
  version += 1;
  listeners.forEach((listener) => listener());
}

/**
 * The items of the account, read once and shared (TASK-537, O19): every
 * «Gear» row of an activity's menu, of the end of a run and of a tag asks
 * here, and only the first one asks the API. `fresh` reads again all the
 * same (the list of «Settings», the bell: the distances as they are now),
 * and what comes is kept for the others. A failed read is not kept.
 */
export function readMyGear(
  baseUrl: string,
  token: string,
  options: Options = {},
  fresh = false,
): Promise<AccountOutcome<Gear[] | null>> {
  const reader: Reader = { baseUrl, token, fetchFn: options.fetchFn, key: options.key };
  const mine = kept !== null && same(kept.reader, reader) ? kept : null;
  if (mine !== null && !fresh) {
    if (mine.gear !== undefined) {
      return Promise.resolve({ kind: "ok", value: mine.gear });
    }
    if (mine.asked !== undefined) {
      return mine.asked;
    }
  }
  const entry: Kept = { reader, gear: mine?.gear };
  const asked = fetchMyGear(baseUrl, token, options).then((outcome) => {
    if (kept === entry) {
      entry.asked = undefined;
      if (outcome.kind === "ok") {
        entry.gear = outcome.value;
        if (fresh) {
          changed();
        }
      }
    }
    return outcome;
  });
  entry.asked = asked;
  kept = entry;
  return asked;
}

/** An item added, saved or deleted: the next read asks the API, and the
 * rows shown read again. */
export function forgetMyGear(): void {
  kept = null;
  changed();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** One more each time the list kept changes: a reason to read it again. */
export function useMyGearVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}
