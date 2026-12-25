import { isPreview } from "../updates/channel";

/**
 * The new look of «Nutrition» (TASK-694, ADR-0502): on only in the testers'
 * preview, for the user's trial on the phone; off for everybody else until
 * the user's yes (part A3). Off, the page is the one of before, with
 * `DiaryView`, so an update of the app changes nothing on the screen.
 */
export const NUTRITION_LOOK_ON: boolean = isPreview();
