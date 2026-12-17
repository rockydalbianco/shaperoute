/**
 * The switch of «Send my landing spot» on a flight's end (TASK-615, ADR-0388
 * precisazione TASK-615): off until the user's yes, given to the
 * Coordinatore. While it is off the flight's end shows no new row. Turning it
 * on is one line of its own.
 */
export const LANDING_SPOT_ON: boolean = false;
