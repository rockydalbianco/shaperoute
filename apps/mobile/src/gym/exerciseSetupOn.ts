import { isPreview } from "../updates/channel";

/**
 * The switch of «My setup» (TASK-630): on in the testers' preview only, off
 * for everybody else until the user's yes (part C). Off, «History» of an
 * exercise and the workout under way are as they were: no line under the
 * name.
 */
export const EXERCISE_SETUP_ON: boolean = isPreview();
