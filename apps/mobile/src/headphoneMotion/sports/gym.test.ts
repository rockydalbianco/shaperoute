import { gymMetrics } from "./gym";
import { G_MPS2 } from "./signal";
import { series } from "./testSeries";

// A set in the gym from a headphone in the ear (TASK-627): made-up data.

/** Ten repetitions of 3 s from second 3, the head going `range(k)` metres
 * up and back at the k-th, still before and after. */
function set(range: (rep: number) => number) {
  const turn = (2 * Math.PI) / 3;
  return series(36, (t) => {
    if (t < 3 || t >= 33) {
      return {};
    }
    const rep = Math.floor((t - 3) / 3);
    // Height (range / 2)(1 − cos): its acceleration is (range / 2) ω² cos.
    // iOS gives it the other way round (see `verticalG`).
    return {
      accZ: (-(range(rep) / 2) * turn * turn * Math.cos(turn * (t - 3))) / G_MPS2,
    };
  });
}

test("standing still: no repetitions", () => {
  expect(gymMetrics(series(20))).toEqual({
    reps: 0,
    secondsPerRep: 0,
    meanPeakSpeedMps: 0,
    bestPeakSpeedMps: 0,
    speedLoss: 0,
  });
});

test("ten repetitions of three seconds, half a metre each", () => {
  const metrics = gymMetrics(set(() => 0.5));
  expect(metrics.reps).toBe(10);
  expect(metrics.secondsPerRep).toBeCloseTo(3, 1);
  // Half a metre up in 1.5 s as a wave: 0.52 m/s at the fastest.
  expect(metrics.meanPeakSpeedMps).toBeGreaterThan(0.42);
  expect(metrics.meanPeakSpeedMps).toBeLessThan(0.62);
  expect(metrics.speedLoss).toBeLessThan(0.2);
});

test("the last repetitions slower: the loss of speed", () => {
  const metrics = gymMetrics(set((rep) => 0.5 * (1 - 0.04 * rep)));
  expect(metrics.reps).toBe(10);
  expect(metrics.speedLoss).toBeGreaterThan(0.2);
  expect(metrics.speedLoss).toBeLessThan(0.5);
});
