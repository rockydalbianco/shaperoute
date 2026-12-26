import { ELEPHANT, HANDS } from "./elephant";
import { BAR, BED, GRIP } from "./footwork";
import { direction, distance, type Point, step, toSegment } from "./geometry";
import { KNEE_STRETCH } from "./kneeStretch";
import { LEG_CIRCLES_STRAPS, PULLEY } from "./legCirclesStraps";
import { LONG_STRETCH } from "./longStretch";
import {
  backHalf,
  type Body,
  HALF,
  headOf,
  LENGTH,
  MOMENTS,
  type Motion,
} from "./motion";
import { checkMotion, neckOf } from "./motionChecks.testing";
import { RUNNING_IN_PLACE } from "./runningInPlace";

// TASK-676 part C4: the five figures on the reformer besides Footwork.

const ALL: readonly Motion[] = [
  LEG_CIRCLES_STRAPS,
  ELEPHANT,
  KNEE_STRETCH,
  LONG_STRETCH,
  RUNNING_IN_PLACE,
];
/** Where a leg comes towards who looks. */
const OUT_OF_PLANE: readonly Motion[] = [LEG_CIRCLES_STRAPS];

const all = (motion: Motion): Body[] => MOMENTS.map(motion.at);
const still = (points: readonly Point[]): void => {
  for (const p of points) {
    expect(distance(p, points[0])).toBeLessThan(1e-6);
  }
};
const toeOf = ({ legNear }: Body): Point =>
  step(legNear.ankle, legNear.foot, LENGTH.foot);

describe.each(ALL.map((m) => [m.id, m] as const))("%s", (_, motion) => {
  checkMotion(motion, OUT_OF_PLANE.includes(motion));

  test("the carriage stays on its rail, its springs never shut", () => {
    for (const { carriage } of all(motion)) {
      expect(carriage).toBeGreaterThan(-0.17);
      expect(carriage).toBeLessThan(0.24);
    }
  });

  test("nothing of the reformer is before the neck or the face", () => {
    for (const body of all(motion)) {
      for (const p of [...neckOf(body), headOf(body)]) {
        // The bed is below, the bar and its foot aside.
        expect(p.y - HALF.neck).toBeGreaterThan(BED + 0.02);
        expect(toSegment(p, BAR, { x: 0.545, y: 0.14 })).toBeGreaterThan(0.08);
      }
    }
  });

  test("no part of the body goes into the bed", () => {
    for (const body of all(motion)) {
      const lowest = Math.min(
        ...body.spine.map((p, i) => p.y - backHalf(i / 3)),
        body.legNear.knee.y - 0.031,
        body.legNear.ankle.y - 0.018,
        toeOf(body).y - 0.013,
      );
      expect(lowest).toBeGreaterThan(BED - 0.004);
    }
  });
});

test("the yellow is on what each exercise works", () => {
  expect(
    ALL.map((m) => {
      const bodies = all(m);
      return [
        m.id,
        bodies.some((b) => b.belly > 0.3),
        bodies.some((b) => b.thigh > 0.3),
        m.facing,
      ];
    }),
  ).toEqual([
    ["leg-circles-straps", false, true, 1],
    ["elephant", true, false, 1],
    ["knee-stretch", true, false, 1],
    ["long-stretch", true, false, 1],
    ["running-in-place", false, true, 1],
  ]);
});

test("Leg circles: both legs round, each its own way, on straps of one length", () => {
  const bodies = all(LEG_CIRCLES_STRAPS);
  const whole = bodies.map(({ legNear, legFar, carriage }) => {
    const far = legFar ?? legNear;
    const foot = {
      x: (legNear.ankle.x + far.ankle.x) / 2,
      y: (legNear.ankle.y + far.ankle.y) / 2,
    };
    return distance(foot, PULLEY) + (carriage ?? NaN);
  });
  for (const long of whole) {
    expect(Math.abs(long - whole[0])).toBeLessThan(1e-4);
  }
  // Open half way down, together at the top and at the bottom.
  const apart = (t: number) => {
    const { legNear, legFar } = LEG_CIRCLES_STRAPS.at(t);
    return distance(legNear.ankle, legFar?.ankle ?? legNear.ankle);
  };
  expect(apart(0)).toBeLessThan(1e-3);
  expect(apart(0.25)).toBeGreaterThan(0.08);
  expect(apart(0.5)).toBeLessThan(1e-3);
  const { legNear, legFar } = LEG_CIRCLES_STRAPS.at(0.25);
  // The near leg opens towards who looks: lower on the picture.
  expect(legNear.ankle.y).toBeLessThan(legFar?.ankle.y ?? NaN);
});

test.each([ELEPHANT, KNEE_STRETCH, LONG_STRETCH].map((m) => [m.id, m] as const))(
  "%s: the hands stay on the bar, away breathing in and back breathing out",
  (_, motion) => {
    for (const { armNear } of all(motion)) {
      expect(distance(armNear.hand, HANDS)).toBeLessThan(0.004);
    }
    expect(distance(HANDS, BAR)).toBeLessThan(GRIP + 0.02);
    const place = (t: number) => motion.at(t).carriage ?? NaN;
    expect(place(0)).toBeGreaterThan(place(0.48) + 0.1);
    expect(place(1)).toBeCloseTo(place(0));
  },
);

test("Elephant: the heels down, the legs long, the hips highest", () => {
  for (const { legNear, spine, carriage } of all(ELEPHANT)) {
    expect(legNear.ankle.x - (carriage ?? NaN)).toBeCloseTo(-0.3);
    expect(legNear.ankle.y).toBeCloseTo(BED + 0.022);
    expect(distance(legNear.hip, legNear.ankle)).toBeGreaterThan(
      0.985 * (LENGTH.thigh + LENGTH.shin),
    );
    expect(spine[0].y).toBeGreaterThan(spine[3].y);
  }
  // The belly brings the carriage in, it does not push it away.
  expect(ELEPHANT.at(0.25).belly).toBeLessThan(0.3);
  expect(ELEPHANT.at(0.7).belly).toBeGreaterThan(0.9);
});

test("Knee stretch: the trunk is still over knees that go and come", () => {
  const bodies = all(KNEE_STRETCH);
  for (const { spine, legNear, carriage } of bodies) {
    expect(distance(spine[3], bodies[0].spine[3])).toBeLessThan(0.04);
    expect(spine[3].x).toBeCloseTo(bodies[0].spine[3].x);
    expect(legNear.knee.x - (carriage ?? NaN)).toBeCloseTo(-0.1);
    // The hips never sit on the heels.
    expect(distance(spine[0], legNear.ankle)).toBeGreaterThan(0.2);
  }
});

test("Long stretch: from the ankles to the shoulders one line, always", () => {
  for (const { spine, legNear } of all(LONG_STRETCH)) {
    const trunk = direction(spine[0], spine[3]);
    expect(trunk).toBeCloseTo(direction(legNear.ankle, spine[0]));
  }
});

test("Running: one heel down as the other comes up, on a carriage that is still", () => {
  const bodies = all(RUNNING_IN_PLACE);
  still(bodies.map((b) => b.spine[0]));
  for (const body of bodies) {
    // The ball of the foot stays on the bar.
    const sole = toSegment(BAR, body.legNear.ankle, toeOf(body)) - GRIP;
    expect(sole).toBeGreaterThan(0.011);
    expect(sole).toBeLessThan(0.016);
  }
  const { legNear, legFar } = RUNNING_IN_PLACE.at(0.25);
  expect(legNear.ankle.y).toBeLessThan((legFar?.ankle.y ?? NaN) - 0.03);
  expect(legNear.knee.y).toBeLessThan((legFar?.knee.y ?? NaN) - 0.02);
  const after = RUNNING_IN_PLACE.at(0.75);
  expect(after.legNear.ankle.y).toBeGreaterThan((after.legFar?.ankle.y ?? NaN) + 0.03);
});
