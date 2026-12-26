import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";
import { addMark, marksNow, removeMark } from "../watermarks/marksStore";
import {
  type Catch,
  type CatchChange,
  type CatchPlace,
  FISHING_MARKS,
  catchesFrom,
  isFull,
  markOf,
  withCatch,
  withCatchChange,
  withoutCatch,
} from "./catches";

/**
 * The catches kept on this phone (TASK-693, ADR-0501), in a file of the
 * account signed in (`ownedKept`): another account on the same phone sees
 * none of them. Read and written without network, never sent to the server.
 *
 * The place of a catch is private: it is only in its mark (`marksStore`),
 * never in this file and never in a log. The two files are written one
 * after the other, in the order that never leaves a catch with a wrong
 * place: at worst it has none.
 */

export const CATCHES_FILE = "fishing-catches.json";

const catchesFile = ownedKept(CATCHES_FILE);

let current: Catch[] | null = null;
const listeners = new Set<() => void>();

function kept(): Catch[] {
  current ??= catchesFrom(catchesFile.load());
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none: its own catches.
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

function keep(next: Catch[]): boolean {
  if (!catchesFile.save(next.length === 0 ? null : next)) {
    return false;
  }
  current = next;
  tell();
  return true;
}

/** What came of a catch. */
export type Caught =
  | { kind: "caught"; caught: Catch }
  /** MAX_CATCHES already there: one has to be deleted first. */
  | { kind: "full" }
  /** The phone did not keep it: there is no catch. `strayMarkId` is null,
   * unless the phone refused to take its mark back too: then it is that
   * mark, for `removeMark` to try again. */
  | { kind: "refused"; strayMarkId: string | null };

/** Keeps a catch of the instant `atMs`, at `place` or, with null, without a
 * place. The mark goes first: without its catch it is taken back. */
export function addCatch(atMs: number, place: CatchPlace | null): Caught {
  if (isFull(kept())) {
    return { kind: "full" };
  }
  let markId: string | null = null;
  if (place !== null) {
    // The limit is on the catches, counted above, and not on the marks.
    const marked = addMark(
      { sport: FISHING_MARKS, point: place.point, accuracyM: place.accuracyM, atMs },
      Number.POSITIVE_INFINITY,
    );
    if (marked.kind !== "marked") {
      return { kind: "refused", strayMarkId: null };
    }
    markId = marked.mark.id;
  }
  const next = withCatch(kept(), atMs, markId);
  if (next !== null && keep(next.catches)) {
    return { kind: "caught", caught: next.caught };
  }
  const takenBack = markId === null || removeMark(markId);
  return { kind: "refused", strayMarkId: takenBack ? null : markId };
}

/** Changes what is said of the catch `id`; false when the phone refuses. */
export function changeCatch(id: string, change: CatchChange): boolean {
  return keep(withCatchChange(kept(), id, change));
}

/** What came of deleting a catch. */
export type CatchRemoved =
  | { kind: "removed" }
  /** The phone refused and the catch is still there; with `placeGone` its
   * place was already deleted, and it stays without one. */
  | { kind: "refused"; placeGone: boolean };

/** Deletes the catch `id` and its mark. The mark goes first: a place left
 * with no catch would be one its owner can neither see nor delete. */
export function removeCatch(id: string): CatchRemoved {
  const one = kept().find((item) => item.id === id);
  if (one === undefined) {
    return { kind: "removed" };
  }
  // Only a mark of fishing: another sport's may have taken the id of a mark
  // that is gone.
  const mark = markOf(one, marksNow(FISHING_MARKS));
  if (mark !== null && !removeMark(mark.id)) {
    return { kind: "refused", placeGone: false };
  }
  if (!keep(withoutCatch(kept(), id))) {
    return { kind: "refused", placeGone: mark !== null };
  }
  return { kind: "removed" };
}

/** The catches of the account signed in, in the order they were made. */
export function catchesNow(): Catch[] {
  return kept();
}

/** The catches, following each change and each account. Their places come
 * from `useMarks(FISHING_MARKS)`, through `markOf`. */
export function useCatches(): Catch[] {
  return useSyncExternalStore(subscribe, kept, kept);
}

/** Forgets what was read from the phone: for the tests. */
export function forgetCatchesRead(): void {
  current = null;
  tell();
}
