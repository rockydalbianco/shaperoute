/**
 * The switch of «My thermals» (TASK-625, ADR-0388 precisazione TASK-625):
 * the thermals of the pilot's own past flights, kept on the phone, as dots
 * on the flight map. Off until the user's yes, given to the Coordinatore:
 * while it is off nothing is worked out, no file is written and the map has
 * no button, so the app is as before. Turning it on is one line of its own.
 */
export const MY_THERMALS_ON: boolean = false;
