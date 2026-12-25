import { isPreview } from "../updates/channel";

/**
 * «Send to my dietitian» (TASK-648, ADR-0397 precisazione 15): on only in
 * the testers' preview, for the user's trial on the phone, a test file
 * opened in Numbers with it; off for everybody else until the user's yes
 * (part B). Off, the page «Nutrition» shows no row for it.
 */
export const DIARY_CSV_ON: boolean = isPreview();
