import { isPreview } from "../updates/channel";

/**
 * The map under the track of the form of «Add past activity» (TASK-668): on
 * only in the testers' preview, for the user's trial on the phone; off for
 * everybody else until the user's yes. Off, the form is as it was: the line
 * on the dark, and no picture of the map asked for.
 */
export const IMPORT_FORM_MAP_ON: boolean = isPreview();
