import {
  detrended,
  integrated,
  leans,
  movingMean,
  peaks,
  secondsWhere,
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
    { side: "right", t: 2, peak: 20 },
    { side: "left", t: 5, peak: 30 },
    { side: "right", t: 6, peak: 15 },
  ]);
});

test("a hole in the flow counts for no time", () => {
  expect(secondsWhere([0, 0.04, 0.08, 5, 5.04], () => true)).toBeCloseTo(0.12, 6);
});

test("up is against gravity, wherever the headphone points", () => {
  const [lying] = series(0, () => ({ gravX: 1, gravZ: 0, accX: -0.5 }));
  expect(verticalG(lying)).toBeCloseTo(0.5, 6);
  expect(totalG(lying)).toBeCloseTo(0.5, 6);
  const [still] = series(0);
  expect(verticalG(still)).toBeCloseTo(0, 6);
  expect(totalG(still)).toBeCloseTo(1, 6);
});
