import { useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { ownedKept } from "../storage/ownedKept";
import { sameName } from "./exerciseHistory";

/**
 * «My setup» (TASK-630 part A, the user's choices of 2026-12-21): one note
 * of the user's own for each exercise, «Seat 4 · narrow grip», the same in
 * every gym. Kept only on this phone, in a file of the account signed in
 * (`ownedKept`, like the weigh-ins): another account on the same phone sees
 * none of them, they go with the account's data (`phoneOwners.ts`), nothing
 * goes to the server and a new phone starts without. Never in the Feed, a
 * post or a picture to share.
 *
 * An exercise is found by the key of its history (`historyKey`): the key of
 * the catalog, or `name:` and the name as the runner wrote it, so a note
 * follows the exercise in every language.
 */

export const EXERCISE_SETUP_FILE = "gym-setup.json";

/** The longest note, in characters (choice 2: «Sì, 80»). */
export const SETUP_MAX = 80;

/** The notes by exercise key; an exercise without a note is absent. */
export type ExerciseSetups = Readonly<Record<string, string>>;

/** `text` as kept: on one line, without spaces at the ends, at most
 * SETUP_MAX characters. */
export function cleanSetup(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, SETUP_MAX).trim();
}

/** The key of the exercise of a history, as `historyKey` gives it for its
 * entry; null when the history names none. */
export function setupKeyOf(of: { exercise?: string; name?: string }): string | null {
  if (of.exercise !== undefined && of.exercise !== "") {
    return of.exercise;
  }
  if (of.name !== undefined && sameName(of.name) !== "") {
    return `name:${sameName(of.name)}`;
  }
  return null;
}

/** What a kept file holds: every key with a note that reads, the rest left
 * out. */
export function setupsFrom(data: unknown): ExerciseSetups {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {};
  }
  const setups: Record<string, string> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (key === "" || typeof value !== "string") {
      continue;
    }
    const note = cleanSetup(value);
    if (note !== "") {
      setups[key] = note;
    }
  }
  return setups;
}

/** `setups` with the note of `key` set to `text`; an empty note takes the
 * exercise out. */
export function withSetup(
  setups: ExerciseSetups,
  key: string,
  text: string,
): ExerciseSetups {
  const { [key]: _old, ...rest } = setups;
  const note = cleanSetup(text);
  return note === "" ? rest : { ...rest, [key]: note };
}

/** The file of the account signed in, written through a copy beside it. */
const setupsFile = ownedKept(EXERCISE_SETUP_FILE);

let current: ExerciseSetups | null = null;
const listeners = new Set<() => void>();

function kept(): ExerciseSetups {
  if (current === null) {
    current = setupsFrom(setupsFile.load());
  }
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none: its own notes.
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

/** The note of `key` for the account signed in; "" when it has none. */
export function exerciseSetup(key: string): string {
  return kept()[key] ?? "";
}

/** Keeps `text` as the note of `key`; an empty one removes it. Whether the
 * phone kept it: a phone that refuses still has it until the app closes. */
export function saveExerciseSetup(key: string, text: string): boolean {
  const next = withSetup(kept(), key, text);
  current = next;
  tell();
  return setupsFile.save(Object.keys(next).length === 0 ? null : next);
}

/** The note of `key`, following each change and each account. */
export function useExerciseSetup(key: string): string {
  const setups = useSyncExternalStore(subscribe, kept, kept);
  return setups[key] ?? "";
}

/** Forgets what was read from the phone: for the tests. */
export function forgetExerciseSetups(): void {
  current = null;
  tell();
}
