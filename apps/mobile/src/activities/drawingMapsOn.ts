import { isPreview } from "../updates/channel";

/**
 * The map under the drawings of «My activities», of «Already recorded» and
 * of the search (TASK-670). On only in the testers' preview, for the user's
 * trial on the phone (how the three places look, how a long list scrolls);
 * off for everybody else until the user's yes: there the drawings are on
 * the dark as before, no map is asked for and its makers are not named.
 */
export const DRAWING_MAPS_ON: boolean = isPreview();
