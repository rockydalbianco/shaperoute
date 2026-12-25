import { isPreview } from "../updates/channel";

/**
 * The flights before MuW in the logbook (TASK-645, ADR-0388 precisazione
 * TASK-645): on only in the testers' preview, for the user's trial on the
 * phone; off for everybody else until the user's yes (part C). Off, the
 * logbook is as TASK-617 left it and the file is never read.
 */
export const BEFORE_MUW_ON: boolean = isPreview();
