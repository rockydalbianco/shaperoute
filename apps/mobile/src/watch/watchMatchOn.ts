/**
 * The match from the wrist (TASK-552 part F, ADR-0436): the phone sends the
 * match it records to the Apple Watch, and takes the taps of its buttons.
 * Off: no message of the match goes, none from the watch is taken, so an
 * update of the app changes nothing. Today's watch app (1.2.2) leaves those
 * messages out anyway; the wrist's buttons come with a native build (part
 * F2). Switched on with the six sports of the field, after that build.
 */
export const WATCH_MATCH_ON: boolean = false;
