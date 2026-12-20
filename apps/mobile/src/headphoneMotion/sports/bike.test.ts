import { bikeMetrics } from "./bike";
import { series, swing } from "./testSeries";

// A ride from a headphone in the ear (TASK-627): made-up data.

test("no samples: all zeros", () => {
  expect(bikeMetrics([])).toEqual({
    lowS: 0,
    lowShare: 0,
    standingS: 0,
    maxLeanLeftDeg: 0,
    maxLeanRightDeg: 0,
  });
});

test("the head low for 40 s of 100", () => {
  const metrics = bikeMetrics(series(100, (t) => ({ pitchDeg: t >= 60 ? -25 : 0 })));
  expect(metrics.lowS).toBeGreaterThan(39);
  expect(metrics.lowS).toBeLessThan(41);
  expect(metrics.lowShare).toBeCloseTo(0.4, 1);
  expect(metrics.standingS).toBe(0);
});

test("a nod of 8° is not «low»", () => {
  expect(bikeMetrics(series(100, (t) => ({ pitchDeg: t >= 60 ? -8 : 0 }))).lowS).toBe(
    0,
  );
});

test("out of the saddle the head rocks: 10 s of it", () => {
  const metrics = bikeMetrics(
    series(100, (t) => ({ rollDeg: t >= 20 && t < 30 ? swing(t, 10, 1) : 0 })),
  );
  expect(metrics.standingS).toBeGreaterThan(8.5);
  expect(metrics.standingS).toBeLessThan(11.5);
  // Rocking is not a bend.
  expect(metrics.maxLeanRightDeg).toBeLessThan(3);
});

test("a bend leans the head for a few seconds", () => {
  const metrics = bikeMetrics(
    // Into the bend in 1.5 s, 5 s at 20°, out of it in 1.5 s.
    series(100, (t) => ({
      rollDeg: 20 * Math.max(0, Math.min(1, (t - 50) / 1.5, (58 - t) / 1.5)),
    })),
  );
  expect(metrics.maxLeanRightDeg).toBeGreaterThan(17);
  expect(metrics.maxLeanRightDeg).toBeLessThan(20);
  expect(metrics.maxLeanLeftDeg).toBeLessThan(3);
  expect(metrics.standingS).toBeLessThan(3);
});
