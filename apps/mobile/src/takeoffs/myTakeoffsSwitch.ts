import { isPreview } from "../updates/channel";

/**
 * The switch of «My takeoffs» (TASK-639, ADR-0400 precisazione C): the star
 * on a takeoff's card and, from part B, the row over the map of takeoffs.
 * On only in the testers' preview, for the user's trial on the phone; off
 * for everybody else until the user's yes (part C). Off, there is no star,
 * nothing is read or written.
 */
export const MY_TAKEOFFS_ON: boolean = isPreview();
