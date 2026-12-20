import { series, swing } from "./testSeries";
import { yogaMetrics } from "./yoga";

// How steady a held position is (TASK-627): made-up data.

test("no samples: all zeros", () => {
  expect(yogaMetrics([])).toEqual({ swayDeg: 0, rotationDps: 0, stillShare: 0 });
});

test("perfectly still", () => {
  expect(yogaMetrics(series(30, () => ({ rollDeg: 12, pitchDeg: -40 })))).toEqual({
    swayDeg: 0,
    rotationDps: 0,
    stillShare: 1,
  });
});

test("wobbling: how far and how fast", () => {
  const metrics = yogaMetrics(
    series(30, (t) => ({
      rollDeg: swing(t, 3, 2),
      pitchDeg: swing(t, 4, 3),
      rotX: 12,
      rotY: 16,
    })),
  );
  // 3° and 4° of swing are 2.1° and 2.8° of root mean square: 3.5° together.
  expect(metrics.swayDeg).toBeGreaterThan(3.3);
  expect(metrics.swayDeg).toBeLessThan(3.7);
  expect(metrics.rotationDps).toBeCloseTo(20, 6);
  expect(metrics.stillShare).toBe(0);
});

test("still for three quarters of the time", () => {
  const metrics = yogaMetrics(series(40, (t) => ({ rotZ: t > 30 ? 30 : 1 })));
  expect(metrics.stillShare).toBeCloseTo(0.75, 2);
});
