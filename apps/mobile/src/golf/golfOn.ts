/**
 * Golf in the app (TASK-552 part C, ADR-0436). Off: no round is kept at
 * «Save», none is sent to /me/golf-rounds and /golf-courses is never asked.
 * On for all since part C8, on its own after the other five field sports:
 * the server has the global budget of Overpass (part C5) and golf's badges
 * (part G5) since step 54, and the user tried it in the testers' preview
 * (part C7) and said yes.
 */
export const GOLF_ON: boolean = true;
