import { paddleMetrics } from "./paddle";
import { lying, motion } from "./testMotion";
import { series } from "./testSeries";

// Paddling from a headphone in the ear (TASK-627): made-up data.

/** A stroke a second, twisting 8° each way, while the boat slowly turns
 * to the right. */
const paddling = (t: number) => ({
  headingDeg: t * 2 + 8 * Math.sin((2 * Math.PI * t) / 2),
});

test("not paddling: no strokes", () => {
  expect(paddleMetrics(series(30))).toEqual({
    strokes: 0,
    strokesLeft: 0,
    strokesRight: 0,
    strokesPerMin: 0,
  });
});

test("a stroke a second, left and right, while the boat slowly turns", () => {
  const metrics = paddleMetrics(motion(60, paddling));
  expect(metrics.strokes).toBeGreaterThanOrEqual(58);
  expect(metrics.strokes).toBeLessThanOrEqual(61);
  expect(Math.abs(metrics.strokesLeft - metrics.strokesRight)).toBeLessThanOrEqual(1);
  expect(metrics.strokesPerMin).toBeGreaterThan(58);
  expect(metrics.strokesPerMin).toBeLessThan(62);
});

test("the headphone sitting another way in the ear gives the same", () => {
  const straight = paddleMetrics(motion(60, paddling));
  expect(paddleMetrics(motion(60, paddling, lying(30, -75, 140)))).toEqual(straight);
});

test("twists to one side only are strokes of that side", () => {
  // Two seconds of twist to the right and back, every four seconds.
  const metrics = paddleMetrics(
    motion(60, (t) => ({
      headingDeg: t % 4 < 2 ? 8 * Math.sin((Math.PI * (t % 4)) / 2) : 0,
    })),
  );
  expect(metrics.strokesRight).toBeGreaterThanOrEqual(14);
  expect(metrics.strokesRight).toBeGreaterThan(metrics.strokesLeft);
});

test("the boat turning without paddling: no strokes", () => {
  expect(paddleMetrics(motion(60, (t) => ({ headingDeg: t * 2 }))).strokes).toBe(0);
});
