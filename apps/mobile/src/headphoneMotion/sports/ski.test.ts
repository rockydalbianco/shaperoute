import { skiMetrics } from "./ski";
import { series, swing } from "./testSeries";

// A ski descent from the headphone's samples (TASK-627): made-up data,
// the thresholds wait for real recordings.

test("no samples: all zeros", () => {
  const metrics = skiMetrics([]);
  expect(metrics.turns).toBe(0);
  expect(metrics.peakG).toBe(0);
  expect(metrics.jumps).toBe(0);
});

test("even turns: one each two seconds, the same lean both sides", () => {
  const metrics = skiMetrics(series(40, (t) => ({ rollDeg: 70 + swing(t, 30, 4) })));
  expect(metrics.turns).toBe(20);
  expect(metrics.turnsLeft).toBe(10);
  expect(metrics.turnsRight).toBe(10);
  expect(metrics.turnsPerMin).toBeCloseTo(30, 1);
  expect(metrics.maxLeanLeftDeg).toBeGreaterThan(28);
  expect(metrics.maxLeanLeftDeg).toBeLessThan(31);
  expect(metrics.maxLeanRightDeg).toBeGreaterThan(28);
  expect(metrics.symmetry).toBeGreaterThan(0.97);
  expect(metrics.peakG).toBeCloseTo(1, 6);
  expect(metrics.jumps).toBe(0);
});

test("a weaker side shows in the symmetry", () => {
  const metrics = skiMetrics(
    series(40, (t) => {
      const lean = swing(t, 1, 4);
      return { rollDeg: lean > 0 ? 30 * lean : 15 * lean };
    }),
  );
  expect(metrics.turns).toBe(20);
  expect(metrics.meanLeanRightDeg).toBeGreaterThan(metrics.meanLeanLeftDeg);
  expect(metrics.symmetry).toBeGreaterThan(0.7);
  expect(metrics.symmetry).toBeLessThan(0.85);
});

test("skiing straight: no turns", () => {
  expect(skiMetrics(series(20, (t) => ({ rollDeg: swing(t, 4, 3) }))).turns).toBe(0);
});

test("a jump is the weight gone for a while, and the landing the strongest load", () => {
  const metrics = skiMetrics(
    series(10, (t) => {
      if (t >= 5 && t < 5.6) {
        return { accZ: 1 }; // falling: nothing is felt
      }
      if (t >= 5.6 && t < 5.72) {
        return { accZ: -2 }; // the landing: 3 g
      }
      if (t >= 8 && t < 8.08) {
        return { accZ: 1 }; // a bump, too short for a jump
      }
      return {};
    }),
  );
  expect(metrics.jumps).toBe(1);
  expect(metrics.airTimeS).toBeCloseTo(0.6, 1);
  expect(metrics.longestAirS).toBeCloseTo(0.6, 1);
  expect(metrics.peakG).toBeCloseTo(3, 6);
});
