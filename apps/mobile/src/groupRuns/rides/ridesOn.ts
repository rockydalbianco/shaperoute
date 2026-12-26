import { isPreview } from "../../updates/channel";

/**
 * Car rides for an outing (TASK-626 part B, ADR-0478): «I can drive» or «I
 * need a ride» on the page of an outing of a group, for the members who go,
 * before the start. On only in the testers' preview, for the user's trial on
 * the phone; off for everybody else until the privacy sentence is online and
 * the user's yes (part C). Off, the outing's page is as before and asks the
 * API nothing new. The routes answer already (part A, server step 54).
 */
export const GROUP_RIDES_ON: boolean = isPreview();
