/**
 * «Send to watch» for every watch, not only an Apple Watch paired (TASK-599
 * part A3, ADR-0465): the sheet with Garmin, COROS, Suunto and «Other watch
 * (GPX)». Off until POST /course is on the server (part A2, a server step);
 * it is turned on by a one-line change after that step, with the user's yes.
 * Off, the button under the heart is the one of before.
 */
export const COURSE_FILE_ON = false;
