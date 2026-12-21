/**
 * The switch of the pre-flight check (TASK-628, ADR-0388 precisazione
 * TASK-628): the «Pre-flight check · 2/6» row at the bottom of «Ready to
 * fly» and its sheet. Off until the user's yes, given to the Coordinatore:
 * while it is off the app is as before, and no file is written. Turning it
 * on is one line of its own.
 */
export const PREFLIGHT_ON: boolean = false;
