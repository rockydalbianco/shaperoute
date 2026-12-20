/**
 * Contests and monthly challenges, on or off for the whole app (TASK-578).
 * Off since 2026-12-05, the user's choice: the app shows no contest and has
 * no way into one. With it off the phone asks the API for no contest and
 * reads none it kept (`contestKept`), so the card of «Feed», the row of
 * «Challenges», the switch «Enter …» of a post, the page of a challenge and
 * «Winner» are not there; a notification of a contest opens nothing
 * (`contestDoor`) and has no line in the bell (`contestLines`). The code
 * and the API stay as they are: `true` brings it all back.
 */
export const CONTESTS_ON: boolean = false;
