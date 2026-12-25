import { isPreview } from "../updates/channel";

/**
 * The body measurements once a month (TASK-674, ADR-0397 precisazione 17):
 * the reminder of the 1st and the card in the diary (part A), the form with
 * weight and height (part B), the monthly table and its summary (part C). On
 * only in the testers' preview, for the user's trial on the phone; off for
 * everybody else until the user's yes (part D). It counts only with the
 * measurements of TASK-624 on (`MEASUREMENTS_ON`).
 */
export const MEASURE_MONTH_ON: boolean = isPreview();

/**
 * Whether the reminders and the analysis of the measurements stop (the
 * user's choice 7): while a pregnancy is marked in «My cycle» (TASK-673).
 * The one question to TASK-673, asked by everything of this task; until
 * TASK-673 is in `main` (part E) the answer is always no.
 */
export function measuresPaused(): boolean {
  return false;
}
