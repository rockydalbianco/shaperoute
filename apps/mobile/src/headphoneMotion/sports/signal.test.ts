import {
  correlation,
  detrended,
  integrated,
  largest,
  leans,
  median,
  movingMean,
  peaks,
  secondsWhere,
  slopes,
  spread,
  totalG,
  unwrapDeg,
  verticalG,
} from "./signal";
import { series } from "./testSeries";

// The tools the sports' calculations share (TASK-627).

test("angles do not jump at ±180°", () => {
  expect(unwrapDeg([170, 179, -175, -165])).toEqual([170, 179, 185, 195]);
  expect(unwrapDeg([])).toEqual([]);
});

test("the moving mean takes half the window each side, less at the ends", () => {
  const times = [0, 1, 2, 3, 4];
  expect(movingMean([0, 10, 20, 30, 40], times, 2)).toEqual([5, 10, 20, 30, 35]);
  expect(detrended([5, 5, 5, 5, 5], times, 2)).toEqual([0, 0, 0, 0, 0]);
});

test("adding up a steady value over time gives a straight line", () => {
  expect(integrated([2, 2, 2], [0, 0.1, 0.2])).toEqual([0, 0.2, 0.4]);
});

test("the tops: high enough, and of two close ones the higher", () => {
  const times = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const values = [0, 5, 0, 1, 0, 6, 0, 9, 0];
  expect(peaks(values, times, 2, 1).map((peak) => peak.t)).toEqual([1, 5, 7]);
  // 5 and 7 are closer than 3: the higher stays.
  expect(peaks(values, times, 2, 3).map((peak) => peak.t)).toEqual([1, 7]);
});

test("a lean for each change of side, with its furthest point", () => {
  const times = [0, 1, 2, 3, 4, 5, 6];
  expect(leans([0, 12, 20, 5, -11, -30, 15], times, 10)).toEqual([
    { side: "right", t: 2, index: 2, peak: 20 },
    { side: "left", t: 5, index: 5, peak: 30 },
    { side: "right", t: 6, index: 6, peak: 15 },
  ]);
});

test("the largest value, however many there are", () => {
  expect(largest([])).toBe(0);
  expect(largest([-3, -1])).toBe(0);
  expect(largest([-3, -1], -5)).toBe(-1);
  expect(largest([2, 9, 4])).toBe(9);
  // Half a million values: too many to hand to one call as arguments.
  expect(largest(Array.from({ length: 500000 }, (_, index) => index % 977))).toBe(976);
});

test("how fast the values change, and nothing beside a hole", () => {
  const fast = slopes([0, 1, 4, 9], [0, 0.1, 0.2, 0.3]);
  [10, 20, 40, 50].forEach((want, index) => expect(fast[index]).toBeCloseTo(want, 6));
  const holed = slopes([0, 1, 50, 51], [0, 0.1, 9, 9.1]);
  [10, 0, 0, 10].forEach((want, index) => expect(holed[index]).toBeCloseTo(want, 6));
  expect(slopes([], [])).toEqual([]);
});

test("the middle value, the spread, and how two series go together", () => {
  expect(median([])).toBe(0);
  expect(median([5, 1, 9])).toBe(5);
  expect(median([4, 1, 9, 2])).toBe(3);
  expect(spread([2, 2, 2])).toBe(0);
  expect(spread([1, 3])).toBeCloseTo(1, 6);
  expect(correlation([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1, 6);
  expect(correlation([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1, 6);
  expect(correlation([1, 2, 3, 4], [5, 5, 5, 5])).toBe(0);
  expect(correlation([], [])).toBe(0);
});

test("a hole in the flow counts for no time", () => {
  expect(secondsWhere([0, 0.04, 0.08, 5, 5.04], () => true)).toBeCloseTo(0.12, 6);
});

test("up is against gravity, wherever the headphone points", () => {
  // Half a g lighter: the headphone is speeding up downwards.
  const [sinking] = series(0, () => ({ gravX: 1, gravZ: 0, accX: -0.5 }));
  expect(verticalG(sinking)).toBeCloseTo(-0.5, 6);
  expect(totalG(sinking)).toBeCloseTo(0.5, 6);
  // Pushed upwards at half a g: half a g heavier.
  const [pushed] = series(0, () => ({ gravX: 1, gravZ: 0, accX: 0.5 }));
  expect(verticalG(pushed)).toBeCloseTo(0.5, 6);
  expect(totalG(pushed)).toBeCloseTo(1.5, 6);
  // Falling: nothing is felt.
  const [falling] = series(0, () => ({ accZ: 1 }));
  expect(verticalG(falling)).toBeCloseTo(-1, 6);
  expect(totalG(falling)).toBeCloseTo(0, 6);
  const [still] = series(0);
  expect(verticalG(still)).toBeCloseTo(0, 6);
  expect(totalG(still)).toBeCloseTo(1, 6);
});
