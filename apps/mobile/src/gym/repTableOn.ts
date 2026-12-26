import { isPreview } from "../updates/channel";

/**
 * The switch of «For reps» in the history of an exercise (TASK-640): on only
 * in the testers' preview, for the user's trial on the phone, and off for
 * everybody else until the user's yes. Off, «History» is as it was: no
 * «For reps» under the estimated max.
 */
export const REP_TABLE_ON: boolean = isPreview();
