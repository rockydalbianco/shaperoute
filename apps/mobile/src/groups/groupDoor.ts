import { useSyncExternalStore } from "react";

/**
 * The page of a group, and the «New group» form, asked for from anywhere in
 * the app (TASK-495 part B): one's groups on the profile, an invite, one of
 * the group's three notifications touched. `ProfileLayer` shows them over
 * the app, as the page of a group run (groupRunDoor), and takes the page
 * down when the app goes elsewhere. Nothing in `App` changes for it.
 *
 * The group's chat (TASK-495 part E) comes through the same door, so that
 * the same layer shows it and the same «elsewhere» takes it down: over the
 * group's page when opened from there, alone from «Messages» or its push.
 */

/** One request: a new object each time. `chat`: the chat is open, over
 * the page («over_page») or without it («alone»). `shape`: a group shape
 * open over the page (TASK-602 part B): back from the map after «Start». */
export type AskedGroup = {
  readonly id: string;
  readonly chat?: "over_page" | "alone";
  readonly shape?: string;
};
/** «New group» asked for: a new object each time. */
export type AskedGroupForm = { readonly kind: "new" };

let asked: AskedGroup | null = null;
let form: AskedGroupForm | null = null;
const listeners = new Set<() => void>();

function tell(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Asks the app to show the page of the group `id`. */
export function openGroupPage(id: string): void {
  asked = { id };
  tell();
}

/** Asks the app to show the page of the group `id` with its shape
 * `shapeId` open over it (TASK-602 part B). */
export function openGroupShape(id: string, shapeId: string): void {
  asked = { id, shape: shapeId };
  tell();
}

/**
 * Asks the app to show the chat of the group `id`: over its page when that
 * page is the one on screen, else alone.
 */
export function openGroupChat(id: string): void {
  const onPage = asked !== null && asked.id === id && asked.chat === undefined;
  asked = { id, chat: onPage ? "over_page" : "alone" };
  tell();
}

/** The chat goes: back to the page under it, or nothing when alone. */
export function closeGroupChat(): void {
  if (asked === null || asked.chat === undefined) {
    return;
  }
  asked = asked.chat === "over_page" ? { id: asked.id } : null;
  tell();
}

/** The page goes, and its chat with it: «←», a group left, or the app
 * going elsewhere. */
export function closeGroupPage(): void {
  if (asked !== null) {
    asked = null;
    tell();
  }
}

export function askedGroup(): AskedGroup | null {
  return asked;
}

/** The group whose page is asked for, and a new render when it changes. */
export function useAskedGroup(): AskedGroup | null {
  return useSyncExternalStore(subscribe, askedGroup);
}

/** Asks the app to show the «New group» form. */
export function openNewGroupForm(): void {
  form = { kind: "new" };
  tell();
}

/** The form goes: «Not now», or the group created. */
export function closeGroupForm(): void {
  if (form !== null) {
    form = null;
    tell();
  }
}

export function askedGroupForm(): AskedGroupForm | null {
  return form;
}

/** Whether «New group» is asked for, and a new render when it changes. */
export function useAskedGroupForm(): AskedGroupForm | null {
  return useSyncExternalStore(subscribe, askedGroupForm);
}
