/**
 * Run before every test file (`jest.setupFiles` in package.json).
 *
 * The shapes of the season (TASK-595) change with the calendar: every test
 * sees the same day, 2027-05-12, out of every season, whose shape of the
 * week (fish) is in no fixture. A test of the row passes its own day.
 *
 * MuW for routes only (`ROUTES_ONLY`, 2026-12-27) is off for the tests of
 * before, which check the sports it hides; the tests in `src/routesOnly/`
 * mock it on, as the public app is.
 */
jest.mock("./src/routesOnly/routesOnly", () => ({ ROUTES_ONLY: false }));
jest.mock("./src/explore/seasonClock", () => ({
  seasonToday: () => ({ year: 2027, month: 5, day: 12 }),
}));
