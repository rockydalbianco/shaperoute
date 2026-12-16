/**
 * The switch of the forecast wind on a takeoff's card (TASK-609, ADR-0400
 * precisazione B): off until the user's yes, given to the Coordinatore.
 * While it is off the card asks nothing of GET /winds. Turning it on is one
 * line of its own.
 */
export const TAKEOFF_WIND_ON: boolean = false;
