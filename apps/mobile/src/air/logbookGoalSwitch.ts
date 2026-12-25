import { isPreview } from "../updates/channel";

/**
 * The pilot's goal for the year in the logbook (TASK-655, ADR-0388
 * precisazione TASK-655): on only in the testers' preview, for the user's
 * trial on the phone; off for everybody else until the user's yes (part C).
 * Off, the logbook is as before and the file is never read.
 */
export const LOGBOOK_GOAL_ON: boolean = isPreview();
