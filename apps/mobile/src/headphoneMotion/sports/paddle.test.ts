import { paddleMetrics } from "./paddle";
import { series, swing } from "./testSeries";

// Paddling from a headphone in the ear (TASK-627): made-up data.

test("not paddling: no strokes", () => {
  expect(paddleMetrics(series(30))).toEqual({
    strokes: 0,
    strokesLeft: 0,
    strokesRight: 0,
    strokesPerMin: 0,
  });
});

test("a stroke a second, left and right, while the boat slowly turns", () => {
  const metrics = paddleMetrics(
    series(60, (t) => {
      const yaw = t * 2 + swing(t, 8, 2);
      return { yawDeg: ((((yaw + 180) % 360) + 360) % 360) - 180 };
    }),
  );
  expect(metrics.strokes).toBeGreaterThanOrEqual(58);
  expect(metrics.strokes).toBeLessThanOrEqual(61);
  expect(Math.abs(metrics.strokesLeft - metrics.strokesRight)).toBeLessThanOrEqual(1);
  expect(metrics.strokesPerMin).toBeGreaterThan(58);
  expect(metrics.strokesPerMin).toBeLessThan(62);
});

test("the boat turning without paddling: no strokes", () => {
  expect(paddleMetrics(series(60, (t) => ({ yawDeg: t * 2 }))).strokes).toBe(0);
});
