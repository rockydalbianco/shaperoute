/**
 * The form of the measurements asked for from outside the diary (TASK-674
 * part A, the user's choice 1: the monthly notification touched opens the
 * form). `openTarget` shows «Nutrition» and asks here; the diary's card
 * (`MeasuresDueCard`) opens the form when it sees the request, and says so.
 * Until it listens, the request waits here without harm.
 */

/** The kind in the data of the monthly notification (measureReminder.ts),
 * and the account it was set for in `owner`. */
export const MEASURE_NOTICE_KIND = "measure_month";

let asked = false;
const listeners = new Set<() => void>();

function tell(): void {
  listeners.forEach((listener) => listener());
}

/** Asks the diary to open the form of the measurements. */
export function openMeasuresForm(): void {
  asked = true;
  tell();
}

export function measuresFormAsked(): boolean {
  return asked;
}

/** The form is on screen, or the request is no longer wanted. */
export function measuresFormShown(): void {
  if (asked) {
    asked = false;
    tell();
  }
}

export function subscribeMeasuresForm(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
