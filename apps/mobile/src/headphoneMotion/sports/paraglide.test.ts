import { paraglideMetrics } from "./paraglide";
import { lying, motion, type Body } from "./testMotion";

// A flight from a headphone in the ear (TASK-627): made-up data.

/** Three circles to the left at 1.5 g, then half a turn to the right. */
function flight(t: number): Body {
  if (t < 10) {
    return {};
  }
  if (t < 46) {
    // 30° a second for 36 s: 1080°, pressed in the seat.
    return { headingDeg: -(t - 10) * 30, upG: 0.5 };
  }
  if (t < 56) {
    return { headingDeg: -1080 };
  }
  if (t < 65) {
    return { headingDeg: -1080 + (t - 56) * 20 };
  }
  return { headingDeg: -900 };
}

test("no samples: all zeros", () => {
  expect(paraglideMetrics([])).toEqual({
    turnedLeftDeg: 0,
    turnedRightDeg: 0,
    circlesLeft: 0,
    circlesRight: 0,
    peakG: 0,
    maxBankDeg: 0,
  });
});

test("three circles to the left at 1.5 g, then half a turn to the right", () => {
  const metrics = paraglideMetrics(motion(80, flight));
  expect(metrics.turnedLeftDeg).toBeGreaterThan(1060);
  expect(metrics.turnedLeftDeg).toBeLessThan(1085);
  expect(metrics.circlesLeft).toBe(3);
  expect(metrics.turnedRightDeg).toBeGreaterThan(170);
  expect(metrics.turnedRightDeg).toBeLessThan(185);
  expect(metrics.circlesRight).toBe(0);
  expect(metrics.peakG).toBeCloseTo(1.5, 2);
  // 1 / cos(bank) = 1.5: 48°.
  expect(metrics.maxBankDeg).toBeCloseTo(48.2, 0);
});

test("the headphone sitting another way gives the same flight", () => {
  const straight = paraglideMetrics(motion(80, flight));
  const tilted = paraglideMetrics(motion(80, flight, lying(-50, 70, 20)));
  expect(tilted.turnedLeftDeg).toBeCloseTo(straight.turnedLeftDeg, 3);
  expect(tilted.turnedRightDeg).toBeCloseTo(straight.turnedRightDeg, 3);
  expect(tilted.circlesLeft).toBe(straight.circlesLeft);
  expect(tilted.peakG).toBeCloseTo(straight.peakG, 6);
});

test("looking around is not a turn", () => {
  const metrics = paraglideMetrics(
    motion(60, (t) => ({ headingDeg: 15 * Math.sin((2 * Math.PI * t) / 5) })),
  );
  expect(metrics.turnedLeftDeg).toBe(0);
  expect(metrics.turnedRightDeg).toBe(0);
  expect(metrics.peakG).toBeCloseTo(1, 6);
  expect(metrics.maxBankDeg).toBe(0);
});

test("a heading that drifts a degree a second is not a turn", () => {
  // Five minutes straight: 300° of drift, no turn.
  const metrics = paraglideMetrics(motion(300, (t) => ({ headingDeg: t })));
  expect(metrics.turnedLeftDeg).toBe(0);
  expect(metrics.turnedRightDeg).toBe(0);
});
