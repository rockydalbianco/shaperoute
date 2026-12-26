import { between, distance, type Point, step, toSegment } from "./geometry";
import {
  type Arm,
  backHalf,
  type Body,
  HALF,
  headOf,
  LENGTH,
  MOMENTS,
  type Motion,
  SLEEVE,
} from "./motion";

/**
 * What every exercise of the moving figure must keep (TASK-676, the user's
 * corrections of 2026-12-23), at every step of its cycle. For the tests.
 */

/** The widest an arm's skin is, half. */
const ARM = 0.023;

export const topOf = (body: Body): Point => body.spine[body.spine.length - 1];

/** The part of the neck between the shirt and the chin. */
export function neckOf(body: Body): readonly [Point, Point] {
  return [
    step(topOf(body), body.head, backHalf(1)),
    step(topOf(body), body.head, LENGTH.neck - HALF.headTall),
  ];
}

export function pointsOf(body: Body): Point[] {
  const legs = [body.legNear, ...(body.legFar === undefined ? [] : [body.legFar])];
  return [
    ...body.spine,
    headOf(body),
    ...[body.armNear, body.armFar].flatMap((a) => [a.shoulder, a.elbow, a.hand]),
    ...[body.ring, body.ball].flatMap((r) =>
      r === undefined
        ? []
        : [
            { x: r.at.x - r.wide, y: r.at.y - r.tall },
            { x: r.at.x + r.wide, y: r.at.y + r.tall },
          ],
    ),
    ...(body.bands ?? []).flatMap(({ from, to }) => [from, to]),
    ...legs.flatMap((l) => [l.knee, l.ankle, step(l.ankle, l.foot, LENGTH.foot)]),
  ];
}

function awayFromArm(p: Point, arm: Arm): number {
  return Math.min(
    toSegment(p, arm.shoulder, arm.elbow),
    toSegment(p, arm.elbow, arm.hand),
  );
}

/** The checks of one exercise. `outOfPlane`: a limb comes towards who looks,
 * so it may be seen shorter, never longer. */
export function checkMotion(motion: Motion, outOfPlane = false): void {
  const bodies = MOMENTS.map(motion.at);

  test("the head is apart from the shoulder, with a neck between, at every step", () => {
    for (const body of bodies) {
      const { shoulder, elbow } = body.armNear;
      const sleeve = between(shoulder, elbow, SLEEVE);
      expect(toSegment(headOf(body), shoulder, sleeve)).toBeGreaterThan(
        HALF.headTall + HALF.sleeve + 0.01,
      );
      const [collar, chin] = neckOf(body);
      expect(distance(collar, chin)).toBeGreaterThan(0.02);
    }
  });

  test("the near arm never crosses the neck or the face", () => {
    for (const body of bodies) {
      const [collar, chin] = neckOf(body);
      for (const share of [0, 0.5, 1]) {
        const p = between(collar, chin, share);
        expect(awayFromArm(p, body.armNear)).toBeGreaterThan(ARM);
      }
      expect(awayFromArm(headOf(body), body.armNear)).toBeGreaterThan(
        HALF.headWide + 0.013,
      );
    }
  });

  test("nothing it holds is before the neck or the face", () => {
    for (const body of bodies) {
      const parts = [...neckOf(body), headOf(body)];
      for (const { from, to } of body.bands ?? []) {
        for (const p of parts) {
          expect(toSegment(p, from, to)).toBeGreaterThan(HALF.headTall + 0.006);
        }
      }
      for (const { at, wide, tall } of [body.ring, body.ball].flatMap((r) =>
        r === undefined ? [] : [r],
      )) {
        for (const p of parts) {
          expect(distance(p, at)).toBeGreaterThan(Math.max(wide, tall) + HALF.neck);
        }
      }
    }
  });

  test("it is all inside its box", () => {
    for (const p of [...bodies.flatMap(pointsOf), ...motion.trail]) {
      expect(p.x).toBeGreaterThan(motion.box.left);
      expect(p.x).toBeLessThan(motion.box.right);
      expect(p.y).toBeGreaterThan(motion.box.bottom);
      expect(p.y).toBeLessThan(motion.box.top);
    }
  });

  test("the bones never change length", () => {
    for (const { armNear, legNear, spine } of bodies) {
      const seen: readonly (readonly [number, number])[] = [
        [distance(armNear.shoulder, armNear.elbow), LENGTH.upperArm],
        [distance(armNear.elbow, armNear.hand), LENGTH.forearm],
        [distance(legNear.hip, legNear.knee), LENGTH.thigh],
        [distance(legNear.knee, legNear.ankle), LENGTH.shin],
      ];
      for (const [now, whole] of seen) {
        if (outOfPlane) {
          expect(now).toBeLessThan(whole + 1e-6);
          expect(now).toBeGreaterThan(0.8 * whole);
        } else {
          expect(now).toBeCloseTo(whole);
        }
      }
      expect(distance(spine[0], spine[1])).toBeCloseTo(LENGTH.back);
    }
  });

  test("a cycle ends where it began, and no step is a jump", () => {
    const all = bodies.map(pointsOf);
    all[0].forEach((p, i) =>
      expect(distance(p, all[all.length - 1][i])).toBeLessThan(1e-6),
    );
    for (let n = 1; n < all.length; n += 1) {
      all[n].forEach((p, i) => expect(distance(p, all[n - 1][i])).toBeLessThan(0.06));
    }
  });
}

/** Nothing of a body on the mat goes under it: `drawn` is how much thinner a
 * joint may be there than the trunk. */
export function lowestOf(body: Body): number {
  const { spine } = body;
  return Math.min(
    ...spine.map((p, i) => p.y - backHalf(i / (spine.length - 1))),
    headOf(body).y - HALF.headTall,
    ...[body.armNear, body.armFar].flatMap((a) => [
      a.elbow.y - 0.018,
      a.hand.y - 0.013,
    ]),
    ...[body.legNear, body.legFar ?? body.legNear].flatMap((l) => [
      l.knee.y - 0.031,
      l.ankle.y - 0.02,
      step(l.ankle, l.foot, LENGTH.foot).y - 0.013,
    ]),
  );
}
