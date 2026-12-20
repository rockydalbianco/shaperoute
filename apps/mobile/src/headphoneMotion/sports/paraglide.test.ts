import { paraglideMetrics } from "./paraglide";
import { series, swing } from "./testSeries";

// A flight from a headphone in the ear (TASK-627): made-up data.

const wrapped = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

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
  const metrics = paraglideMetrics(
    series(80, (t) => {
      if (t < 10) {
        return {};
      }
      if (t < 46) {
        // 30° a second for 36 s: 1080°, pressed in the seat.
        return { yawDeg: wrapped((t - 10) * 30), accZ: -0.5 };
      }
      if (t < 56) {
        return { yawDeg: wrapped(1080) };
      }
      if (t < 65) {
        return { yawDeg: wrapped(1080 - (t - 56) * 20) };
      }
      return { yawDeg: wrapped(900) };
    }),
  );
  expect(metrics.turnedLeftDeg).toBeGreaterThan(1065);
  expect(metrics.turnedLeftDeg).toBeLessThan(1085);
  expect(metrics.circlesLeft).toBe(2 + 1);
  expect(metrics.turnedRightDeg).toBeGreaterThan(170);
  expect(metrics.turnedRightDeg).toBeLessThan(185);
  expect(metrics.circlesRight).toBe(0);
  expect(metrics.peakG).toBeCloseTo(1.5, 2);
  // 1 / cos(bank) = 1.5: 48°.
  expect(metrics.maxBankDeg).toBeCloseTo(48.2, 0);
});

test("looking around is not a turn", () => {
  const metrics = paraglideMetrics(series(60, (t) => ({ yawDeg: swing(t, 15, 5) })));
  expect(metrics.turnedLeftDeg).toBe(0);
  expect(metrics.turnedRightDeg).toBe(0);
  expect(metrics.peakG).toBeCloseTo(1, 6);
  expect(metrics.maxBankDeg).toBe(0);
});
