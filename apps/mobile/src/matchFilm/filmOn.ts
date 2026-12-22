/**
 * The film of a match of tennis or padel, from the phone left behind the
 * court (TASK-663 part A, ADR-0488). Off: nothing of it is in the app, no
 * film is kept and no camera is asked for. It shows only where the matches
 * of the court do (`COURT_MATCHES_ON`), and is switched on last, after the
 * native build that brings the camera and the player.
 */
export const MATCH_FILM_ON: boolean = false;
