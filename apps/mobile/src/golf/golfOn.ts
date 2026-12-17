/**
 * Golf in the app (TASK-552 part C, ADR-0436). Off: no round is kept at
 * «Save», none is sent to /me/golf-rounds and /golf-courses is never asked,
 * so an update of the app changes nothing and asks the API for nothing it
 * may not have yet. Golf stays «Soon». Switched on with `MATCHES_ON` and
 * `COURT_MATCHES_ON`, when the six sports of the field go out together, and
 * only once Overpass has a global budget (task file, «Condizione per
 * accendere GOLF_ON»).
 */
export const GOLF_ON: boolean = false;
