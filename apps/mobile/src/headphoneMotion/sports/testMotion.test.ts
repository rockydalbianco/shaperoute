import { totalG, verticalG } from "./signal";
import { lying, motion } from "./testMotion";

// The made-up movements of the tests (TASK-627): they must read as a real
// headphone reads, or the tests that use them prove nothing.

const LYING = [undefined, lying(40, 25, -70), lying(10, -89, 170)];

test("at rest: gravity one g long, nothing turns, nothing is felt but the weight", () => {
  for (const mount of LYING) {
    for (const sample of motion(1, () => ({ rollDeg: 20, pitchDeg: -35 }), mount)) {
      expect(Math.hypot(sample.gravX, sample.gravY, sample.gravZ)).toBeCloseTo(1, 9);
      expect(Math.hypot(sample.rotX, sample.rotY, sample.rotZ)).toBeCloseTo(0, 6);
      expect(totalG(sample)).toBeCloseTo(1, 9);
      expect(verticalG(sample)).toBeCloseTo(0, 9);
    }
  }
});

test("lying straight, gravity pulls along the headphone's own down", () => {
  const [sample] = motion(0, () => ({}));
  expect(sample.gravX).toBeCloseTo(0, 9);
  expect(sample.gravY).toBeCloseTo(0, 9);
  expect(sample.gravZ).toBeCloseTo(-1, 9);
  // Leaning right, it pulls towards the right side (left is the second axis).
  const [leaning] = motion(0, () => ({ rollDeg: 30 }));
  expect(leaning.gravY).toBeCloseTo(-0.5, 9);
  // Nose down, it pulls forwards.
  const [diving] = motion(0, () => ({ pitchDeg: 30 }));
  expect(diving.gravX).toBeCloseTo(0.5, 9);
});

test("a steady roll of 50° a second turns that fast, however the headphone lies", () => {
  for (const mount of LYING) {
    const samples = motion(2, (t) => ({ rollDeg: 50 * t }), mount);
    for (const sample of samples) {
      expect(Math.hypot(sample.rotX, sample.rotY, sample.rotZ)).toBeCloseTo(50, 3);
    }
  }
  // Lying straight it is around the axis that points forwards.
  const [straight] = motion(0, (t) => ({ rollDeg: 50 * t }));
  expect(straight.rotX).toBeCloseTo(50, 3);
});

test("falling nothing is felt; pushed up, more than the weight", () => {
  for (const mount of LYING) {
    const [falling] = motion(0, () => ({ upG: -1 }), mount);
    expect(totalG(falling)).toBeCloseTo(0, 9);
    expect(verticalG(falling)).toBeCloseTo(-1, 9);
    const [pushed] = motion(0, () => ({ upG: 0.5, pitchDeg: 20 }), mount);
    expect(totalG(pushed)).toBeCloseTo(1.5, 9);
    expect(verticalG(pushed)).toBeCloseTo(0.5, 9);
    // Speeding up along the ground does not lift.
    const [braking] = motion(0, () => ({ forwardG: -0.4, headingDeg: 70 }), mount);
    expect(verticalG(braking)).toBeCloseTo(0, 9);
    expect(totalG(braking)).toBeCloseTo(Math.hypot(1, 0.4), 9);
  }
});
