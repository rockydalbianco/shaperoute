import { isPreview } from "../updates/channel";

/**
 * «Import several flights» (TASK-642, docs/IMPORTAZIONI.md §3 bis): on only
 * in the testers' preview, for the user's trial on the phone; off for
 * everybody else until the user's yes (part B). Off, «Add past activity» is
 * as it was.
 */
export const SEVERAL_FLIGHTS_ON: boolean = isPreview();
