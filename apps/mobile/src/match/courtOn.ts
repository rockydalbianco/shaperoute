/**
 * The matches of basketball, tennis and padel in the app (TASK-552 parts D2
 * and H2, ADR-0436). Off: no match of theirs is kept at «Save» and none is
 * sent to /me/court-matches, so an update of the app changes nothing and
 * asks the API for nothing it may not have yet. On since part K
 * (2026-12-17), with `MATCHES_ON` (matchesOn.ts), after the server's step
 * 52; golf, not one of them, has its own switch.
 */
export const COURT_MATCHES_ON: boolean = true;
