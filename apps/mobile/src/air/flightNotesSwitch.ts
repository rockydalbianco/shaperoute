import { isPreview } from "../updates/channel";

/**
 * The flight note (TASK-659, ADR-0388 precisazione TASK-659): on only in the
 * testers' preview, for the user's trial on the phone; off for everybody
 * else until the user's yes (part C). Off, the flight's end, «My activities»
 * and the logbook's CSV are as before and the file is never read.
 */
export const FLIGHT_NOTE_ON: boolean = isPreview();
