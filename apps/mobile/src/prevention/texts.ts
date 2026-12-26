import { t, tLater, tPlural } from "../i18n";
import type { Zone } from "./zones";

/**
 * The words of «Prevention» (TASK-634 part B, ADR-0481), approved by the
 * user in the app's five languages on 2026-12-21 (`tasks/TASK-634.md`,
 * block 1). The section never says «rehab», asks nothing about pain and
 * gives no diagnosis: `TIPS_NOTE` closes the tips and every routine.
 */
export const PREVENTION_TITLE = tLater("Prevention");
export const PREVENTION_LINE = tLater("Short routines to help you stay injury-free");

export const ZONE_NAMES: Readonly<Record<Zone, string>> = {
  shoulder: tLater("Shoulder"),
  knee: tLater("Knee"),
  lowerBack: tLater("Lower back"),
  ankle: tLater("Ankle"),
  hip: tLater("Hip"),
};

export const TIPS_TITLE = tLater("How to avoid injuries");

/** The six tips, in the order the user approved them. */
export const TIPS: readonly string[] = [
  tLater("Warm up first: 5–10 easy minutes before you load."),
  tLater("Build up slowly: add no more than about 10% load or distance a week."),
  tLater("Technique before weight: if your form slips, take weight off."),
  tLater(
    "Rest: leave at least a day between two hard sessions on the same area, and sleep well.",
  ),
  tLater(
    "Listen to pain: tiredness is fine; sharp pain, or pain that stays, is not. Stop.",
  ),
  tLater("A little every week: two short routines beat one long one now and then."),
];

/** Under the tips and at the end of every routine. */
export const TIPS_NOTE = tLater(
  "If you feel pain, see a doctor or a physiotherapist. MuW does not give medical advice.",
);

/** «6 exercises · about 8 min», on a zone's tile. */
export function routineLine(exercises: number, minutes: number): string {
  return `${tPlural(exercises, "{count} exercise", "{count} exercises")} · ${t(
    "about {min} min",
    { min: String(minutes) },
  )}`;
}

/** «Done 3 days ago» on a zone's tile; `days` null, never done. */
export function doneLine(days: number | null): string {
  if (days === null) {
    return t("Not done yet");
  }
  if (days === 0) {
    return t("Done today");
  }
  if (days === 1) {
    return t("Done yesterday");
  }
  return tPlural(days, "Done {count} day ago", "Done {count} days ago");
}

// The post of a routine done (TASK-634 part D; block 3, approved by the
// user in the five languages on 2026-12-21).

/** The title when a routine is finished. */
export const DONE_TITLE = tLater("Routine done");
/** Under «Post to Feed», on from the start (the user's choice of 2026-12-21). */
export const POST_NOTE = tLater(
  "People who see your posts will see the body area and the exercises.",
);

/** «Prevention · Shoulder · 8 min»: the line of the post. */
export function postLine(zone: Zone, minutes: number): string {
  return t("Prevention · {zone} · {min} min", {
    zone: t(ZONE_NAMES[zone]),
    min: minutes,
  });
}
