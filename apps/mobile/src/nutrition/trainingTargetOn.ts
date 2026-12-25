import { isPreview } from "../updates/channel";

/**
 * «On training days» (TASK-647, ADR-0397 clarification 14): on only in the
 * testers' preview, for the user's trial on the phone; off for everybody
 * else until the user's yes (part C). Off, «My daily target» shows no second
 * field and the diary shows the one target of today, so an update of the
 * app changes nothing on the screen.
 */
export const TRAINING_TARGET_ON: boolean = isPreview();
