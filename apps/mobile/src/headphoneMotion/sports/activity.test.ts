import { activeStretches, activityMetrics } from "./activity";
import { motion, type Body } from "./testMotion";
import { series } from "./testSeries";

// When the headphone moves and when it rests (TASK-627).

const TURNS = (t: number): Body => ({ rollDeg: 25 * Math.sin((2 * Math.PI * t) / 3) });

/** Two descents of 40 s and of 60 s, with a lift of 50 s between them and
 * a breath of 3 s in the middle of the second. */
function day(t: number): Body {
  if (t >= 10 && t < 50) {
    return TURNS(t);
  }
  if ((t >= 100 && t < 128) || (t >= 131 && t < 160)) {
    return TURNS(t);
  }
  return {};
}

test("nothing moves: no stretch", () => {
  expect(activeStretches(series(60))).toEqual([]);
  expect(activityMetrics(series(60))).toEqual({
    activeS: 0,
    activeShare: 0,
    stretches: 0,
    longestS: 0,
  });
  expect(activityMetrics([])).toEqual({
    activeS: 0,
    activeShare: 0,
    stretches: 0,
    longestS: 0,
  });
});

test("two descents and the lift between them", () => {
  const stretches = activeStretches(motion(180, day));
  expect(stretches).toHaveLength(2);
  expect(stretches[0].fromS).toBeGreaterThan(8);
  expect(stretches[0].fromS).toBeLessThan(11);
  expect(stretches[0].toS).toBeGreaterThan(49);
  expect(stretches[0].toS).toBeLessThan(52);
  // The breath of three seconds does not split the second descent.
  expect(stretches[1].fromS).toBeGreaterThan(98);
  expect(stretches[1].toS).toBeGreaterThan(159);
  expect(stretches[1].toS).toBeLessThan(162);
  const metrics = activityMetrics(motion(180, day));
  expect(metrics.stretches).toBe(2);
  expect(metrics.activeS).toBeGreaterThan(98);
  expect(metrics.activeS).toBeLessThan(106);
  expect(metrics.longestS).toBeGreaterThan(59);
  expect(metrics.activeShare).toBeGreaterThan(0.54);
  expect(metrics.activeShare).toBeLessThan(0.59);
});

test("a twitch of two seconds is not a stretch", () => {
  const samples = motion(60, (t) => (t >= 30 && t < 32 ? TURNS(t) : {}));
  expect(activeStretches(samples)).toEqual([]);
});

test("a hole in the flow ends a stretch", () => {
  const samples = motion(60, TURNS).filter((sample) => sample.t < 25 || sample.t > 27);
  const stretches = activeStretches(samples);
  expect(stretches).toHaveLength(2);
  expect(stretches[0].toS).toBeLessThanOrEqual(25);
  expect(stretches[1].fromS).toBeGreaterThanOrEqual(27);
});
