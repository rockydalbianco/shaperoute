import { isPreview } from "../updates/channel";

/**
 * The end of a workout at the gym says what was beaten: «New best» and how
 * it went against the last time of the same plan (TASK-664). On in the
 * testers' preview app only; in production, in Expo Go and in the tests off,
 * until the user has seen it and says yes.
 */
export const NEW_BEST_ON: boolean = isPreview();
