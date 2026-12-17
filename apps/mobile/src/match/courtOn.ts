/**
 * The matches of basketball, tennis and padel in the app (TASK-552 parts D2
 * and H2, ADR-0436). Off: no match of theirs is kept at «Save» and none is
 * sent to /me/court-matches, so an update of the app changes nothing and
 * asks the API for nothing it may not have yet. Switched on with
 * `MATCHES_ON` (matchesOn.ts), when the six sports of the field go out
 * together.
 */
export const COURT_MATCHES_ON: boolean = false;
