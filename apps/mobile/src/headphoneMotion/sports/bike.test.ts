import { bikeMetrics } from "./bike";
import { lying, motion, type Body } from "./testMotion";
import { series, swing } from "./testSeries";

// A ride from a headphone in the ear (TASK-627): made-up data.

test("no samples: all zeros", () => {
  expect(bikeMetrics([])).toEqual({
    lowS: 0,
    lowShare: 0,
    standingS: 0,
    maxLeanLeftDeg: 0,
    maxLeanRightDeg: 0,
    cadenceRpm: 0,
    pedallingShare: 0,
  });
});

/** A foot on the pedal at 90 turns a minute: it goes round a circle of
 * 17 cm (1.5 g of it) and rocks 20° as it does. From second 30 it stops. */
function foot(t: number): Body {
  if (t >= 30) {
    return {};
  }
  const round = 2 * Math.PI * 1.5 * t;
  return {
    pitchDeg: 20 * Math.sin(round),
    forwardG: 1.5 * Math.cos(round),
    upG: 1.5 * Math.sin(round),
  };
}

test("in a shoe: the turns of the pedals, and for how long", () => {
  for (const mount of [undefined, lying(70, -30, 110), lying(-15, 85, 40)]) {
    const metrics = bikeMetrics(motion(60, foot, mount));
    expect(metrics.cadenceRpm).toBeGreaterThan(88.5);
    expect(metrics.cadenceRpm).toBeLessThan(91.5);
    expect(metrics.pedallingShare).toBeGreaterThan(0.4);
    expect(metrics.pedallingShare).toBeLessThan(0.65);
  }
});

test("on the thigh: it only swings, and the pedals are read all the same", () => {
  const metrics = bikeMetrics(
    motion(
      60,
      (t) => ({ pitchDeg: 25 * Math.sin(2 * Math.PI * 1.2 * t) }),
      lying(5, 60, -20),
    ),
  );
  expect(metrics.cadenceRpm).toBeGreaterThan(70.5);
  expect(metrics.cadenceRpm).toBeLessThan(73.5);
  expect(metrics.pedallingShare).toBeGreaterThan(0.9);
});

test("in the ear nothing goes round: no pedalling", () => {
  const metrics = bikeMetrics(series(100, (t) => ({ pitchDeg: t >= 60 ? -25 : 0 })));
  expect(metrics.cadenceRpm).toBe(0);
  expect(metrics.pedallingShare).toBe(0);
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
