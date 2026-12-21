/**
 * The Live map in the app (TASK-592 part D, ADR-0456): off until its
 * privacy pages are online and the server has its steps, then turned on by
 * one line and an update of the app, with the user's yes. While it is off
 * the «Map» button and the setting are not shown, nothing asks the API of
 * the map, and no live starts by itself with an activity.
 */
export const LIVE_MAP_ON: boolean = false;
