import { tLater } from "../i18n";
import { keptDocument, type KeptValue } from "../storage/keptValue";

/**
 * The warning before the first video (TASK-667 part B, the user's choice
 * 9): «Your video shows where you are, right now. Ask the people you film
 * first.» It is shown once on a phone, before the first link is sent, and
 * kept as read from «Got it» on. A phone that cannot write it shows it
 * again: once too many, never once too few.
 */

export const VIDEO_WARNING_FILE = "live-video-warning.json";

/** Approved by the user on 2026-12-22 (TASK-667, «Testi della parte B»,
 * text 5). In English; shown with t(). */
export const VIDEO_WARNING = tLater(
  "Your video shows where you are, right now. Ask the people you film first.",
);

let kept: KeptValue | null = null;

function file(): KeptValue {
  kept ??= keptDocument(VIDEO_WARNING_FILE);
  return kept;
}

/** Whether «Got it» was touched on this phone. */
export function videoWarningRead(store: KeptValue = file()): boolean {
  return store.load() === true;
}

/** «Got it». */
export function readVideoWarning(store: KeptValue = file()): void {
  store.save(true);
}
