import { isPreview } from "../updates/channel";

/**
 * The switch of «Your highest flight» at the end of a flight (TASK-665): on
 * only in the testers' preview, for the user's trial on the phone, and off
 * for everybody else until the user's yes. Off, the end of a flight is as it
 * was.
 */
export const FLIGHT_RECORDS_ON: boolean = isPreview();
