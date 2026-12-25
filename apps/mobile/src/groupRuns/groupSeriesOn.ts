import { isPreview } from "../updates/channel";

/**
 * The outings of a group that repeat (TASK-610 part B2, ADR-0473): «Repeats»
 * in the form of a group's outing, «Every Tuesday · 19:00» on its cards and
 * page, «Only this date» or «This and the next dates» to change and cancel.
 * On only in the testers' preview, for the user's trial on the phone; off
 * for everybody else until the user's yes (part C). Off, the form, the cards
 * and the page are as before. The API answers already (parts A and B1).
 */
export const GROUP_SERIES_ON: boolean = isPreview();
