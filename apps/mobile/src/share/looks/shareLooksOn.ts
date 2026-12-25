import { isPreview } from "../../updates/channel";

/**
 * The switch of the ready looks of «Share» (TASK-699, ADR-0508): on only in
 * the testers' preview, for the user's trial on the phone; off for everybody
 * else until the user's yes (part A3). Off, «Share» opens the editor of
 * TASK-529 at once, as before.
 */
export const SHARE_LOOKS_ON: boolean = isPreview();
