import { isPreview } from "../updates/channel";

/**
 * The switch of «Send my landing spot» on a flight's end (TASK-615, ADR-0388
 * precisazione TASK-615): on only in the testers' preview, for the user's
 * trial on the phone; off for everybody else until the user's yes, given to
 * the Coordinatore. While it is off the flight's end shows no new row.
 * Turning it on for all is one line of its own.
 */
export const LANDING_SPOT_ON: boolean = isPreview();
