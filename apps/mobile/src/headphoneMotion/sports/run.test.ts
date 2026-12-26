import { runMetrics } from "./run";
import { G_MPS2 } from "./signal";
import { lying, motion } from "./testMotion";
import { series } from "./testSeries";

// A run from a headphone in the ear (TASK-627): made-up data.

/** The head going up and down `eachWayM` each way, `stepsASecond` times:
 * what the headphone gives along its axis that points up. iOS gives the
 * user's acceleration the other way round from the movement (see
 * `verticalG`), so a push upwards is negative there. */
function bounceG(t: number, eachWayM: number, stepsASecond: number): number {
  const turn = 2 * Math.PI * stepsASecond;
  return (eachWayM * turn * turn * Math.sin(turn * t)) / G_MPS2;
}

test("standing still: no steps", () => {
  expect(runMetrics(series(10))).toEqual({
    steps: 0,
    cadenceSpm: 0,
    verticalOscillationCm: 0,
    symmetry: 0,
    flightMs: 0,
    contactMs: 0,
    impactG: 0,
  });
});

test("in the air and on the ground: the two parts of a step", () => {
  // A step every nine samples (0.36 s): three of them falling (0.12 s),
  // then six on the ground, pushed up in a bump that gives back the fall.
  const running = (t: number) => {
    const at = Math.round(t * 25) % 9;
    return { upG: at < 3 ? -1 : 0.7765 * Math.sin((Math.PI * (at - 2.5)) / 6) };
  };
  for (const mount of [undefined, lying(35, -60, 100)]) {
    const metrics = runMetrics(motion(30, running, mount));
    expect(metrics.cadenceSpm).toBeGreaterThan(165);
    expect(metrics.cadenceSpm).toBeLessThan(168);
    expect(metrics.flightMs).toBeGreaterThan(110);
    expect(metrics.flightMs).toBeLessThan(130);
    expect(metrics.contactMs).toBeGreaterThan(230);
    expect(metrics.contactMs).toBeLessThan(250);
    expect(metrics.flightMs + metrics.contactMs).toBeGreaterThan(357);
    expect(metrics.flightMs + metrics.contactMs).toBeLessThan(364);
    // The top of the bump: 0.75 g more than the weight.
    expect(metrics.impactG).toBeCloseTo(1.75, 2);
  }
});

test("walking has no air: the whole step is on the ground", () => {
  const metrics = runMetrics(series(20, (t) => ({ accZ: bounceG(t, 0.02, 2) })));
  expect(metrics.steps).toBeGreaterThan(35);
  expect(metrics.flightMs).toBe(0);
  expect(metrics.contactMs).toBeGreaterThan(490);
  expect(metrics.contactMs).toBeLessThan(510);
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
