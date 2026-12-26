import { isPreview } from "../updates/channel";

/**
 * The switch of «Prevention» (TASK-634 part E, ADR-0481): on only in the
 * testers' preview, for the user's trial on the phone; off for everybody
 * else until the user's yes. Off, «Workouts» is as it was: no row, no
 * page, and no routine done goes to the Feed.
 */
export const PREVENTION_ON: boolean = isPreview();
