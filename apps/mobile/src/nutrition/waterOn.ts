import { isPreview } from "../updates/channel";

/**
 * Water in the diary (TASK-611): on only in the testers' preview, for the
 * user's trial on the phone; off for everybody else until the user's yes
 * (part C). Off, the diary shows nothing of it.
 */
export const WATER_ON: boolean = isPreview();
