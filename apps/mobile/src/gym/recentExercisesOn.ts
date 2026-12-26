import { isPreview } from "../updates/channel";

/**
 * «Recent» on top of «+ Exercise» (TASK-653): on in the testers'
 * preview app only; in production, in Expo Go and in the tests off, until
 * the user has seen it and says yes.
 */
export const RECENT_EXERCISES_ON: boolean = isPreview();
