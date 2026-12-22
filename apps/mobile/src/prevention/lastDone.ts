import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";
import { type Zone, ZONES } from "./zones";

/**
 * When each zone's routine was last done (TASK-634 part B, ADR-0481): one
 * time per zone, for the «Done 3 days ago» of its tile. Kept only on this
 * phone, in a file of the account signed in (`ownedKept`): another account
 * on the same phone sees none, it goes with the account's data
 * (`phoneOwners.ts`) and nothing of it goes to the server. Which zone
 * someone trains says something of their body: it leaves the phone only
 * as a post the user chose to publish (part D).
 */
export const PREVENTION_DONE_FILE = "prevention-done.json";

/** The time each zone was last done, in ms; a zone never done is absent. */
export type LastDone = Readonly<Partial<Record<Zone, number>>>;

/** What a kept file holds: every zone with a time that reads. */
export function lastDoneFrom(data: unknown): LastDone {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {};
  }
  const done: Partial<Record<Zone, number>> = {};
  for (const zone of ZONES) {
    const at = (data as Record<string, unknown>)[zone];
    if (typeof at === "number" && Number.isFinite(at) && at > 0) {
      done[zone] = at;
    }
  }
  return done;
}

const doneFile = ownedKept(PREVENTION_DONE_FILE);

let current: LastDone | null = null;
const listeners = new Set<() => void>();

function kept(): LastDone {
  if (current === null) {
    current = lastDoneFrom(doneFile.load());
  }
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none: its own times.
onOwnerChange(() => {
  current = null;
  tell();
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Keeps `at` as the last time `zone` was done. Whether the phone kept it. */
export function saveDone(zone: Zone, at: number): boolean {
  const next = { ...kept(), [zone]: at };
  current = next;
  tell();
  return doneFile.save(next);
}

/** The times of the account signed in, following each change. */
export function useLastDone(): LastDone {
  return useSyncExternalStore(subscribe, kept, kept);
}

/** The times as kept now: for whoever is not a component. */
export function lastDone(): LastDone {
  return kept();
}

/** Forgets what was read from the phone: for the tests. */
export function forgetLastDone(): void {
  current = null;
  tell();
}
