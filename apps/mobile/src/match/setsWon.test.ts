import { isSetFinished, setsWon } from "./setsWon";

// TASK-552: only a finished set counts in the sets won (the user,
// 2026-12-21).

const set = (us: number, them: number) => ({ us, them });

test.each([
  [6, 4],
  [6, 0],
  [4, 6],
  [7, 5],
  [7, 6],
  [6, 7],
  [8, 6],
  [70, 68],
])("%i-%i is finished", (us, them) => {
  expect(isSetFinished(set(us, them))).toBe(true);
});

test.each([
  [2, 1],
  [0, 0],
  [5, 4],
  [6, 5],
  [6, 6],
  [5, 5],
  [7, 7],
  [8, 7],
])("%i-%i is not", (us, them) => {
  expect(isSetFinished(set(us, them))).toBe(false);
});

test("a set stopped in the middle does not count", () => {
  // The indoor padel of the photos: 2–0 before, now 1–0.
  expect(setsWon([set(6, 4), set(2, 1)])).toEqual({ us: 1, them: 0 });
  expect(setsWon([set(6, 4), set(3, 6), set(2, 1)])).toEqual({ us: 1, them: 1 });
  expect(setsWon([set(1, 0)])).toEqual({ us: 0, them: 0 });
  expect(setsWon([])).toEqual({ us: 0, them: 0 });
});

test("finished sets count, the tie-break too", () => {
  expect(setsWon([set(6, 4), set(3, 6), set(7, 6)])).toEqual({ us: 2, them: 1 });
  expect(setsWon([set(6, 7), set(4, 6)])).toEqual({ us: 0, them: 2 });
});
