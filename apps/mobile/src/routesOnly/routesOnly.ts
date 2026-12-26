/**
 * MuW for routes only: the user's choice of 2026-12-27 («lasciamo muw solo
 * per i percorsi … e teniamo solo la sezione stretching dopo un'attività»).
 *
 * On, the app offers a run, and a walk, a bike ride and a paddle only to
 * follow a drawn route (`KEPT_ACTIVITIES`, «teniamo solo camminata corsa bici
 * e canoa»); the other sports, their pages and modes, the training plans
 * and «Nutrition» are not offered, and no list of posts shows theirs.
 * Nothing is deleted: the code stays, what the phone and the API keep stays,
 * and «My activities» goes on showing every activity of its owner. Off, the
 * app is as before.
 *
 * The tests of before run with it off (jest.setup.ts); `routesOnly.test.ts`
 * and the tests that name it run with it on.
 */
export const ROUTES_ONLY: boolean = true;
