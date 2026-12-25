import {
  headingDeg,
  leanAboutDeg,
  leanSeries,
  tiltAxis,
  tiltFromMiddleDeg,
  turnRateDps,
} from "./mount";
import { lying, motion, type Body } from "./testMotion";
import { series } from "./testSeries";

// What a headphone says wherever it lies (TASK-627).

const LYING = [undefined, lying(40, 25, -70), lying(-120, 80, 10), lying(10, -89, 170)];
const TURN = (2 * Math.PI) / 4;

/** Leaning `right` and `left` degrees in turns of four seconds, the
 * heading going with the lean, down a slope of `slopeDeg`. */
function turns(right: number, left: number, slopeDeg = 0): (t: number) => Body {
  return (t) => {
    const way = Math.sin(TURN * t);
    return {
      rollDeg: (way > 0 ? right : left) * way,
      headingDeg: (-40 / TURN) * Math.cos(TURN * t),
      pitchDeg: slopeDeg,
    };
  };
}

test("turning to the right is positive, however the headphone lies", () => {
  for (const mount of LYING) {
    const samples = motion(10, (t) => ({ headingDeg: 20 * t, rollDeg: 15 }), mount);
    for (const sample of samples) {
      expect(turnRateDps(sample)).toBeCloseTo(20, 3);
    }
    const heading = headingDeg(samples);
    expect(heading[0]).toBe(0);
    expect(heading[heading.length - 1]).toBeCloseTo(200, 2);
  }
  const [left] = motion(0, (t) => ({ headingDeg: -35 * t }), LYING[1]);
  expect(turnRateDps(left)).toBeCloseTo(-35, 3);
});

test("a headphone that does not tilt has no axis, and no lean", () => {
  expect(tiltAxis(series(20))).toBeNull();
  expect(leanSeries(series(20))).toBeNull();
  expect(leanSeries([])).toBeNull();
  // Turning on the spot tilts nothing.
  const spinning = motion(20, (t) => ({ headingDeg: 30 * t }), LYING[1]);
  expect(tiltAxis(spinning)).toBeNull();
});

test("the lean is the same however the headphone lies, to the right positive", () => {
  for (const mount of LYING) {
    const samples = motion(40, turns(30, 30), mount);
    const lean = leanSeries(samples);
    expect(lean).not.toBeNull();
    expect(lean?.sidesKnown).toBe(true);
    expect(lean?.axisShare ?? 0).toBeGreaterThan(0.95);
    samples.forEach((sample, index) => {
      const real = 30 * Math.sin(TURN * sample.t);
      expect(Math.abs((lean?.deg[index] ?? 0) - real)).toBeLessThan(1);
    });
  }
});

test("without turning the lean is still read, but not which side is which", () => {
  const samples = motion(40, (t) => ({ rollDeg: 25 * Math.sin(TURN * t) }), LYING[2]);
  const lean = leanSeries(samples);
  expect(lean?.sidesKnown).toBe(false);
  expect(Math.max(...(lean?.deg ?? []))).toBeCloseTo(25, 0);
  expect(Math.min(...(lean?.deg ?? []))).toBeCloseTo(-25, 0);
  expect(lean?.middleShiftDeg).toBe(0);
});

test("turns deeper on one side: the middle is the lean between two turns", () => {
  for (const mount of LYING) {
    const lean = leanSeries(motion(40, turns(30, 15), mount));
    // The plain mean sits 4.8° to the right: read from it, the turns
    // would be 25° and 20°.
    expect(lean?.middleShiftDeg ?? 0).toBeLessThan(-2.5);
    expect(Math.max(...(lean?.deg ?? []))).toBeGreaterThan(27.5);
    expect(Math.min(...(lean?.deg ?? []))).toBeGreaterThan(-18);
    expect(Math.min(...(lean?.deg ?? []))).toBeLessThan(-14);
  }
});

test("on a slope the leaning is not taken for turning", () => {
  for (const mount of LYING) {
    const samples = motion(40, turns(30, 30, 25), mount);
    const lean = leanSeries(samples);
    expect(lean?.sidesKnown).toBe(true);
    // Away from the two ends, where the smoothing has less to work with.
    samples.forEach((sample, index) => {
      if (sample.t > 2 && sample.t < 38) {
        const real = 40 * Math.sin(TURN * sample.t);
        expect(Math.abs((lean?.turnDps[index] ?? 0) - real)).toBeLessThan(6);
      }
    });
  }
});

test("the angle around a given axis, the right-hand way", () => {
  const samples = motion(8, (t) => ({ rollDeg: 20 * Math.sin((2 * Math.PI * t) / 8) }));
  // Lying straight the first axis points forwards: leaning right turns
  // the right-hand way around it.
  const about = leanAboutDeg(samples, [1, 0, 0]);
  expect(about[25 * 2]).toBeCloseTo(20, 1);
  expect(about[25 * 6]).toBeCloseTo(-20, 1);
  expect(leanAboutDeg(samples, [-1, 0, 0])[25 * 2]).toBeCloseTo(-20, 1);
});

test("how far from where it mostly stays, whichever way", () => {
  for (const mount of LYING) {
    const tilt = tiltFromMiddleDeg(
      motion(20, (t) => (t >= 10 && t < 12 ? { pitchDeg: 30 } : {}), mount),
    );
    // Two seconds of twenty at 30°: the middle sits 3° towards them.
    expect(tilt[0]).toBeGreaterThan(2);
    expect(tilt[0]).toBeLessThan(4);
    expect(tilt[25 * 11]).toBeGreaterThan(26);
    expect(tilt[25 * 11]).toBeLessThan(28);
  }
  expect(tiltFromMiddleDeg([])).toEqual([]);
});
