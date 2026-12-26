import { lying, motion } from "./testMotion";
import { series } from "./testSeries";
import { yogaMetrics } from "./yoga";

// How steady a held position is (TASK-627): made-up data.

/** The head wobbling 3° to the sides every two seconds and 4° forwards
 * and back every three. */
const wobbling = (t: number) => ({
  rollDeg: 3 * Math.sin((2 * Math.PI * t) / 2),
  pitchDeg: 4 * Math.sin((2 * Math.PI * t) / 3),
});

test("no samples: all zeros", () => {
  expect(yogaMetrics([])).toEqual({ swayDeg: 0, rotationDps: 0, stillShare: 0 });
});

test("perfectly still, however the head is held", () => {
  const metrics = yogaMetrics(motion(30, () => ({ rollDeg: 12, pitchDeg: -40 })));
  expect(metrics.swayDeg).toBeCloseTo(0, 4);
  expect(metrics.rotationDps).toBeCloseTo(0, 6);
  expect(metrics.stillShare).toBe(1);
});

test("wobbling: how far and how fast", () => {
  const metrics = yogaMetrics(motion(30, wobbling));
  // 3° and 4° of swing are 2.1° and 2.8° of root mean square: 3.5° together.
  expect(metrics.swayDeg).toBeGreaterThan(3.3);
  expect(metrics.swayDeg).toBeLessThan(3.7);
  // 9.4° and 8.4° a second at the most: 8.9° a second together.
  expect(metrics.rotationDps).toBeGreaterThan(8.5);
  expect(metrics.rotationDps).toBeLessThan(9.3);
  expect(metrics.stillShare).toBeLessThan(0.3);
});

test("the headphone sitting another way in the ear gives the same", () => {
  const straight = yogaMetrics(motion(30, wobbling));
  const tilted = yogaMetrics(motion(30, wobbling, lying(80, 20, -130)));
  expect(tilted.swayDeg).toBeCloseTo(straight.swayDeg, 4);
  expect(tilted.rotationDps).toBeCloseTo(straight.rotationDps, 4);
  expect(tilted.stillShare).toBeCloseTo(straight.stillShare, 6);
});

test("still for three quarters of the time", () => {
  const metrics = yogaMetrics(series(40, (t) => ({ rotZ: t > 30 ? 30 : 1 })));
  expect(metrics.stillShare).toBeCloseTo(0.75, 2);
});
