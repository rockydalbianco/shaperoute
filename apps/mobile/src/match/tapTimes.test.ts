import { CUT_TOLERANCE_MS, placeOfTap, type SentPeriod } from "./tapTimes";

const MIN = 60_000;

const period = (
  fromMs: number,
  toMs: number,
  index: number,
  cutMs = 0,
): SentPeriod => ({
  fromMs,
  toMs,
  index,
  cutMs,
});

test("a tap in an uncut period keeps its period and second", () => {
  const periods = [period(0, 10 * MIN, 0), period(12 * MIN, 22 * MIN, 1)];
  expect(placeOfTap(15 * MIN, periods, true)).toEqual({ period: 2, secondMs: 3 * MIN });
});

test("a start cut within the tolerance keeps the times", () => {
  const periods = [period(MIN, 10 * MIN, 0, CUT_TOLERANCE_MS)];
  expect(placeOfTap(2 * MIN, periods, false)).toEqual({ period: 1, secondMs: MIN });
});

test("a period cut by more than the tolerance gives no time", () => {
  const periods = [period(5 * MIN, 10 * MIN, 0, 4 * MIN)];
  expect(placeOfTap(6 * MIN, periods, false)).toBeNull();
});

test("after a period left out, no tap keeps a shifted number (tennis, basketball)", () => {
  // Set 1 wholly before the first fix: set 2 is the first one sent.
  const periods = [period(41 * MIN, 80 * MIN, 1, 0)];
  expect(placeOfTap(50 * MIN, periods, false)).toBeNull();
});

test("after a cut period, a court's next period keeps its times", () => {
  const periods = [
    period(5 * MIN, 10 * MIN, 0, 4 * MIN),
    period(12 * MIN, 22 * MIN, 1),
  ];
  expect(placeOfTap(15 * MIN, periods, false)).toEqual({
    period: 2,
    secondMs: 3 * MIN,
  });
});

test("football's second half counts on from the first: none after a cut first half", () => {
  const periods = [
    period(12 * MIN, 35 * MIN, 0, 11 * MIN),
    period(45 * MIN, 80 * MIN, 1),
  ];
  expect(placeOfTap(50 * MIN, periods, true)).toBeNull();
});

test("no time, or outside the periods: none", () => {
  const periods = [period(0, 10 * MIN, 0)];
  expect(placeOfTap(null, periods, false)).toBeNull();
  expect(placeOfTap(11 * MIN, periods, false)).toBeNull();
});
