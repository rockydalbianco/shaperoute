import { isPreview } from "../../updates/channel";

/**
 * The weather of a group outing (TASK-616 part B, ADR-0477): MET Norway's
 * forecast at the meeting point on the outing's page, in the 48 hours before
 * the start. On only in the testers' preview, for the photos from the
 * simulator and the user's trial on the phone; off for everybody else until
 * the user's yes (part C). Off, the page is as before and the app asks the
 * API nothing new. The route answers already (part A, server step 53).
 */
export const OUTING_WEATHER_ON: boolean = isPreview();
