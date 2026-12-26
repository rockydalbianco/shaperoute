import { skiMetrics } from "./ski";
import { lying, motion, type Body } from "./testMotion";
import { series } from "./testSeries";

// A ski descent from the headphone's samples (TASK-627): made-up data,
// the thresholds wait for real recordings.

const TURN = (2 * Math.PI) / 4;

/** Turns of four seconds, a left and a right: the lean swings `leanDeg`
 * each way and the heading goes with it, down a slope of 15°. */
function carving(leanDeg: (way: number) => number): (t: number) => Body {
  return (t) => {
    const way = Math.sin(TURN * t);
    return {
      rollDeg: leanDeg(way) * way,
      // Leaning right is turning right: 40° a second at the most.
      headingDeg: (-40 / TURN) * Math.cos(TURN * t),
      pitchDeg: 15,
    };
  };
}

/** Ways a headphone may lie in a boot: one of them standing upright,
 * where roll and yaw cannot be told apart. */
const LYING = [lying(40, 25, -70), lying(-120, 80, 10), lying(10, -89, 170)];

test("no samples: all zeros", () => {
  const metrics = skiMetrics([]);
  expect(metrics.turns).toBe(0);
  expect(metrics.headingTurns).toBe(0);
  expect(metrics.peakG).toBe(0);
  expect(metrics.jumps).toBe(0);
  expect(metrics.sidesKnown).toBe(0);
});

test("even turns: one each two seconds, the same lean both sides", () => {
  const metrics = skiMetrics(
    motion(
      40,
      carving(() => 30),
    ),
  );
  expect(metrics.turns).toBe(20);
  expect(metrics.turnsLeft).toBe(10);
  expect(metrics.turnsRight).toBe(10);
  expect(metrics.turnsPerMin).toBeCloseTo(30, 1);
  expect(metrics.maxLeanLeftDeg).toBeGreaterThan(28);
  expect(metrics.maxLeanLeftDeg).toBeLessThan(32);
  expect(metrics.maxLeanRightDeg).toBeGreaterThan(28);
  expect(metrics.maxLeanRightDeg).toBeLessThan(32);
  expect(metrics.symmetry).toBeGreaterThan(0.97);
  expect(metrics.sidesKnown).toBe(1);
  expect(metrics.axisShare).toBeGreaterThan(0.9);
  expect(metrics.secondsPerTurn).toBeCloseTo(2, 1);
  expect(metrics.rhythm).toBeGreaterThan(0.95);
  // A swing of 30° every 4 s is 47° a second at its fastest.
  expect(metrics.edgeChangeDps).toBeGreaterThan(40);
  expect(metrics.edgeChangeDps).toBeLessThan(50);
  expect(metrics.peakG).toBeCloseTo(1, 3);
  expect(metrics.jumps).toBe(0);
});

test("the same turns from the heading: what a headphone in the ear turns with", () => {
  const metrics = skiMetrics(
    motion(
      40,
      carving(() => 30),
    ),
  );
  expect(metrics.headingTurns).toBe(20);
  expect(metrics.headingTurnsLeft).toBe(10);
  expect(metrics.headingTurnsRight).toBe(10);
  // 40° a second at the most over two seconds: some 51° a turn.
  expect(metrics.meanTurnDeg).toBeGreaterThan(44);
  expect(metrics.meanTurnDeg).toBeLessThan(54);
});

test("the headphone lying any way in the boot gives the same turns and leans", () => {
  const straight = skiMetrics(
    motion(
      40,
      carving(() => 30),
    ),
  );
  for (const mount of LYING) {
    const metrics = skiMetrics(
      motion(
        40,
        carving(() => 30),
        mount,
      ),
    );
    expect(metrics.turns).toBe(straight.turns);
    expect(metrics.turnsLeft).toBe(straight.turnsLeft);
    expect(metrics.turnsRight).toBe(straight.turnsRight);
    expect(metrics.sidesKnown).toBe(1);
    expect(metrics.maxLeanLeftDeg).toBeCloseTo(straight.maxLeanLeftDeg, 3);
    expect(metrics.maxLeanRightDeg).toBeCloseTo(straight.maxLeanRightDeg, 3);
    expect(metrics.edgeChangeDps).toBeCloseTo(straight.edgeChangeDps, 2);
    expect(metrics.headingTurns).toBe(straight.headingTurns);
    expect(metrics.meanTurnDeg).toBeCloseTo(straight.meanTurnDeg, 3);
  }
});

test("left and right are the turning's own, however the headphone lies", () => {
  // Deeper to the right: 30° against 15°.
  const deeperRight = carving((way) => (way > 0 ? 30 : 15));
  for (const mount of [undefined, ...LYING]) {
    const metrics = skiMetrics(motion(40, deeperRight, mount));
    expect(metrics.turns).toBe(20);
    expect(metrics.sidesKnown).toBe(1);
    expect(metrics.meanLeanRightDeg).toBeGreaterThan(metrics.meanLeanLeftDeg + 8);
    expect(metrics.symmetry).toBeGreaterThan(0.4);
    expect(metrics.symmetry).toBeLessThan(0.75);
  }
});

test("a boot tilted by hand, without turning: the leans count, the sides are not known", () => {
  const metrics = skiMetrics(
    motion(40, (t) => ({ rollDeg: 25 * Math.sin(TURN * t) }), LYING[0]),
  );
  expect(metrics.turns).toBe(20);
  expect(metrics.maxLeanLeftDeg).toBeGreaterThan(23);
  expect(metrics.maxLeanRightDeg).toBeGreaterThan(23);
  expect(metrics.sidesKnown).toBe(0);
  expect(metrics.headingTurns).toBe(0);
});

test("skiing straight: no turns", () => {
  const metrics = skiMetrics(
    motion(20, (t) => ({ rollDeg: 4 * Math.sin((2 * Math.PI * t) / 3) })),
  );
  expect(metrics.turns).toBe(0);
  expect(metrics.headingTurns).toBe(0);
  expect(skiMetrics(series(20)).turns).toBe(0);
});

test("turns a minute are of the skiing, not of the lift", () => {
  // 40 s of turns, then two minutes still on the lift.
  const metrics = skiMetrics(
    motion(160, (t) => (t < 40 ? carving(() => 30)(t) : { pitchDeg: 15 })),
  );
  expect(metrics.turns).toBe(20);
  expect(metrics.turnsPerMin).toBeGreaterThan(27);
  expect(metrics.turnsPerMin).toBeLessThan(31);
});

test("uneven turns show in the rhythm", () => {
  // The turns get slower and slower: from two seconds to five.
  const metrics = skiMetrics(
    motion(60, (t) => {
      const phase = 2 * Math.PI * (t / 4 - (t * t) / 800);
      return { rollDeg: 30 * Math.sin(phase), headingDeg: -25 * Math.cos(phase) };
    }),
  );
  expect(metrics.turns).toBeGreaterThan(12);
  expect(metrics.rhythm).toBeLessThan(0.9);
  expect(metrics.rhythm).toBeGreaterThan(0.3);
});

test("the load of the turns: pressed into each one", () => {
  // 0.4 g more at the deepest of each turn, as at the bottom of a curve.
  const metrics = skiMetrics(
    motion(40, (t) => ({
      ...carving(() => 30)(t),
      upG: 0.4 * Math.sin(TURN * t) ** 2,
    })),
  );
  expect(metrics.turns).toBe(20);
  expect(metrics.meanTurnG).toBeGreaterThan(1.3);
  expect(metrics.meanTurnG).toBeLessThan(1.45);
  expect(metrics.peakG).toBeGreaterThan(1.35);
});

test("a jump is the weight gone for a while, and the landing the strongest load", () => {
  const metrics = skiMetrics(
    motion(10, (t) => {
      if (t >= 5 && t < 5.6) {
        return { upG: -1 }; // falling: nothing is felt
      }
      if (t >= 5.6 && t < 5.72) {
        return { upG: 2 }; // the landing: 3 g
      }
      if (t >= 8 && t < 8.08) {
        return { upG: -1 }; // a bump, too short for a jump
      }
      return {};
    }),
  );
  expect(metrics.jumps).toBe(1);
  expect(metrics.airTimeS).toBeCloseTo(0.6, 1);
  expect(metrics.longestAirS).toBeCloseTo(0.6, 1);
  expect(metrics.peakG).toBeCloseTo(3, 6);
});
