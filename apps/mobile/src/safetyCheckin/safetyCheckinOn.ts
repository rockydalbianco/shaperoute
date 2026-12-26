/**
 * The safety check-in in the app (TASK-597 part C, ADR-0463): off until the
 * server has it on (`safety_checkins.SWITCHED_ON`) and its privacy lines are
 * online, then turned on by one line and an update of the app, with the
 * user's yes. While it is off «Settings» has no «Safety contacts», nothing
 * asks the API of them, and a notification of theirs opens nothing.
 */
export const SAFETY_CHECKIN_ON: boolean = false;
