import { isPreview } from "../updates/channel";

/**
 * The switch of «Save as plan» at the end of a free workout (TASK-638 part
 * A): on only in the testers' preview, for the user's trial on the phone;
 * off for everybody else until the user's yes (part B). Off, the end of a
 * workout is as it was.
 */
export const SAVE_AS_PLAN_ON: boolean = isPreview();
