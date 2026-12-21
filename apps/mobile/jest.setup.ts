/**
 * Run before every test file (`jest.setupFiles` in package.json).
 *
 * The shapes of the season (TASK-595) change with the calendar: every test
 * sees the same day, 2027-05-12, out of every season, whose shape of the
 * week (fish) is in no fixture. A test of the row passes its own day.
 */
jest.mock("./src/explore/seasonClock", () => ({
  seasonToday: () => ({ year: 2027, month: 5, day: 12 }),
}));
