import { summaryOf, unwrappedRolls } from "./summary";
import { sampleAt } from "./testSamples";

// What a recording of the AirPods trial says (TASK-627).

/** `seconds` at 25 a second, the roll swinging ±`degrees` every `period` s
 * around `middle`. */
function swinging(seconds: number, degrees: number, period: number, middle = 0) {
  return Array.from({ length: seconds * 25 + 1 }, (_, index) => {
    const t = 100 + index / 25;
    return sampleAt(t, {
      rollDeg: middle + degrees * Math.sin((2 * Math.PI * (t - 100)) / period),
    });
  });
}

test("no samples: all zeros", () => {
  expect(summaryOf([])).toEqual({
    count: 0,
    durationS: 0,
    rateHz: 0,
    gaps: 0,
    longestGapS: 0,
    maxLeanLeftDeg: 0,
    maxLeanRightDeg: 0,
    leans: 0,
    peakG: 0,
    sides: [],
  });
});

test("a steady flow: 25 a second, no holes, a lean for each change of side", () => {
  // Five swings of 4 s: right, left, right… ten leans.
  const summary = summaryOf(swinging(20, 30, 4));
  expect(summary.count).toBe(501);
  expect(summary.durationS).toBeCloseTo(20, 6);
  expect(summary.rateHz).toBeCloseTo(25, 6);
  expect(summary.gaps).toBe(0);
  expect(summary.longestGapS).toBe(0);
  expect(summary.maxLeanRightDeg).toBeCloseTo(30, 1);
  expect(summary.maxLeanLeftDeg).toBeCloseTo(30, 1);
  expect(summary.leans).toBe(10);
  expect(summary.sides).toEqual(["left"]);
});

test("the middle is the recording's own: a headphone lying at 70° leans the same", () => {
  const summary = summaryOf(swinging(20, 30, 4, 70));
  expect(summary.maxLeanRightDeg).toBeCloseTo(30, 1);
  expect(summary.maxLeanLeftDeg).toBeCloseTo(30, 1);
  expect(summary.leans).toBe(10);
});

test("a swing under 10° is no lean", () => {
  expect(summaryOf(swinging(20, 6, 4)).leans).toBe(0);
});

test("holes in the flow are counted, with the longest", () => {
  const samples = [
    sampleAt(0),
    sampleAt(0.04),
    sampleAt(1.04), // a hole of 1 s
    sampleAt(1.08),
    sampleAt(4.08), // a hole of 3 s
    sampleAt(4.12),
  ];
  const summary = summaryOf(samples);
  expect(summary.gaps).toBe(2);
  expect(summary.longestGapS).toBeCloseTo(3, 6);
  expect(summary.rateHz).toBeCloseTo(5 / 4.12, 6);
});

test("the strongest acceleration and the headphones read", () => {
  const summary = summaryOf([
    sampleAt(0, { accX: 0.3 }),
    sampleAt(0.04, { accX: 3, accY: 4, side: "right" }),
    sampleAt(0.08, { accZ: -1 }),
  ]);
  expect(summary.peakG).toBeCloseTo(5, 6);
  expect(summary.sides).toEqual(["left", "right"]);
});

test("the roll does not jump at ±180°", () => {
  const rolls = unwrappedRolls([
    sampleAt(0, { rollDeg: 170 }),
    sampleAt(0.04, { rollDeg: 179 }),
    sampleAt(0.08, { rollDeg: -175 }),
    sampleAt(0.12, { rollDeg: -165 }),
  ]);
  expect(rolls).toEqual([170, 179, 185, 195]);
});
