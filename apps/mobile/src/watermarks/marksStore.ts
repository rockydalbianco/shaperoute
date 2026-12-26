import { useMemo, useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";
import {
  type Mark,
  type NewMark,
  marksFrom,
  marksOf,
  withChange,
  withMark,
  withoutMark,
} from "./marks";

/**
 * The marks kept on this phone (TASK-687, ADR-0497), of every sport in one
 * file of the account signed in (`ownedKept`): another account on the same
 * phone sees none of them. Read and written without network, never sent to
 * the server, never in a post or a GPX.
 *
 * A mark is told only once the phone has it: on the water nobody checks
 * twice, so a phone that refuses says so and the list stays as it was.
 */

export const MARKS_FILE = "map-marks.json";

const marksFile = ownedKept(MARKS_FILE);

let current: Mark[] | null = null;
const listeners = new Set<() => void>();

function kept(): Mark[] {
  current ??= marksFrom(marksFile.load());
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none: its own marks.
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

function keep(next: Mark[]): boolean {
  if (!marksFile.save(next.length === 0 ? null : next)) {
    return false;
  }
  current = next;
  tell();
  return true;
}

/** What came of marking a place. */
export type Marked =
  | { kind: "marked"; mark: Mark }
  /** The sport has all the marks it may: one has to be deleted first. */
  | { kind: "full" }
  /** The phone did not keep it: nothing was marked. */
  | { kind: "refused" };

/** Marks `place`, with at most `max` marks of its sport. */
export function addMark(place: NewMark, max: number): Marked {
  const next = withMark(kept(), place, max);
  if (next === null) {
    return { kind: "full" };
  }
  return keep(next.marks) ? { kind: "marked", mark: next.mark } : { kind: "refused" };
}

/** Changes the kind or the note of the mark `id`; false when the phone
 * refuses. */
export function changeMark(
  id: string,
  change: { kind?: string; note?: string },
): boolean {
  return keep(withChange(kept(), id, change));
}

/** Deletes the mark `id`; false when the phone refuses. What a sport tied to
 * it is that sport's to delete. */
export function removeMark(id: string): boolean {
  return keep(withoutMark(kept(), id));
}

/** The marks of `sport` for the account signed in. */
export function marksNow(sport: string): Mark[] {
  return marksOf(kept(), sport);
}

/** The marks of `sport`, following each change and each account. */
export function useMarks(sport: string): Mark[] {
  const marks = useSyncExternalStore(subscribe, kept, kept);
  return useMemo(() => marksOf(marks, sport), [marks, sport]);
}

/** Forgets what was read from the phone: for the tests. */
export function forgetMarksRead(): void {
  current = null;
  tell();
}
