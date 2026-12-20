import { runMetrics } from "./run";
import { G_MPS2 } from "./signal";
import { series } from "./testSeries";

// A run from a headphone in the ear (TASK-627): made-up data.

/** The head going up and down `eachWayM` each way, `stepsASecond` times. */
function bounceG(t: number, eachWayM: number, stepsASecond: number): number {
  const turn = 2 * Math.PI * stepsASecond;
  return (-eachWayM * turn * turn * Math.sin(turn * t)) / G_MPS2;
}

test("standing still: no steps", () => {
  expect(runMetrics(series(10))).toEqual({
    steps: 0,
    cadenceSpm: 0,
    verticalOscillationCm: 0,
    symmetry: 0,
  });
});

test("180 steps a minute, 8 cm up and down", () => {
  const metrics = runMetrics(series(20, (t) => ({ accZ: bounceG(t, 0.04, 3) })));
  expect(metrics.steps).toBeGreaterThanOrEqual(59);
  expect(metrics.steps).toBeLessThanOrEqual(61);
  expect(metrics.cadenceSpm).toBeGreaterThan(178);
  expect(metrics.cadenceSpm).toBeLessThan(182);
  expect(metrics.verticalOscillationCm).toBeGreaterThan(7.5);
  expect(metrics.verticalOscillationCm).toBeLessThan(8.5);
  expect(metrics.symmetry).toBeGreaterThan(0.9);
});

test("the headphone lying another way gives the same", () => {
  const metrics = runMetrics(
    series(20, (t) => ({ gravX: -1, gravZ: 0, accX: bounceG(t, 0.04, 3) })),
  );
  expect(metrics.cadenceSpm).toBeGreaterThan(178);
  expect(metrics.cadenceSpm).toBeLessThan(182);
});

test("one foot pushing harder lowers the symmetry", () => {
  // 2.5 steps a second, every other one a third weaker.
  const metrics = runMetrics(
    series(20, (t) => ({
      accZ: bounceG(t, 0.05, 2.5) * (Math.floor(t * 2.5 + 0.5) % 2 === 0 ? 1 : 0.65),
    })),
  );
  expect(metrics.cadenceSpm).toBeGreaterThan(147);
  expect(metrics.cadenceSpm).toBeLessThan(153);
  expect(metrics.symmetry).toBeGreaterThan(0.5);
  expect(metrics.symmetry).toBeLessThan(0.8);
});
