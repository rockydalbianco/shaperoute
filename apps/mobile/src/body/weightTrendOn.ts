import { isPreview } from "../updates/channel";

/**
 * The switch of the weight «Trend» (TASK-652, ADR-0397 precisazione 16): on
 * only in the testers' preview, for the user's trial on the phone; off for
 * everybody else until the user's yes (part B). Off, the weight page is as
 * it was: no trend line, no «Trend» line of words.
 */
export const WEIGHT_TREND_ON: boolean = isPreview();
