import { BAR, BED, CARRIAGE, FOOTWORK, GRIP, REST_TOP } from "./footwork";
import { between, direction, distance, type Point, step, toSegment } from "./geometry";
import {
  type Arm,
  backCurve,
  backHalf,
  type Body,
  HALF,
  headOf,
  LENGTH,
  MOMENTS,
  type Motion,
  SLEEVE,
} from "./motion";
import { ROLL_UP } from "./rollUp";
import { SIDE_KICK } from "./sideKick";

const ALL: readonly [string, Motion][] = [ROLL_UP, SIDE_KICK, FOOTWORK].map((m) => [
  m.id,
  m,
]);
/** The widest an arm's skin is, half. */
const ARM = 0.023;

const top = (body: Body): Point => body.spine[body.spine.length - 1];
/** The part of the neck between the shirt and the chin. */
function neckOf(body: Body): readonly [Point, Point] {
  return [
    step(top(body), body.head, backHalf(1)),
    step(top(body), body.head, LENGTH.neck - HALF.headTall),
  ];
}
function points(body: Body): Point[] {
  const legs = [body.legNear, ...(body.legFar === undefined ? [] : [body.legFar])];
  return [
    ...body.spine,
    headOf(body),
    ...[body.armNear, body.armFar].flatMap((a) => [a.shoulder, a.elbow, a.hand]),
    ...legs.flatMap((l) => [l.knee, l.ankle, step(l.ankle, l.foot, LENGTH.foot)]),
  ];
}
function awayFromArm(p: Point, arm: Arm): number {
  return Math.min(
    toSegment(p, arm.shoulder, arm.elbow),
    toSegment(p, arm.elbow, arm.hand),
  );
}

describe.each(ALL)("%s", (_, motion) => {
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

  test("it is all inside its box", () => {
    for (const p of [...bodies.flatMap(points), ...motion.trail]) {
      expect(p.x).toBeGreaterThan(motion.box.left);
      expect(p.x).toBeLessThan(motion.box.right);
      expect(p.y).toBeGreaterThan(motion.box.bottom);
      expect(p.y).toBeLessThan(motion.box.top);
    }
  });

  test("the bones never change length", () => {
    for (const { armNear, legNear, spine } of bodies) {
      expect(distance(armNear.shoulder, armNear.elbow)).toBeCloseTo(LENGTH.upperArm);
      expect(distance(armNear.elbow, armNear.hand)).toBeCloseTo(LENGTH.forearm);
      expect(distance(legNear.hip, legNear.knee)).toBeCloseTo(LENGTH.thigh);
      expect(distance(legNear.knee, legNear.ankle)).toBeCloseTo(LENGTH.shin);
      expect(distance(spine[0], spine[1])).toBeCloseTo(LENGTH.back);
    }
  });
});

describe("Roll-up", () => {
  const turns = (body: Body) =>
    [0, 1, 2].map((i) => direction(body.spine[i], body.spine[i + 1]));

  test("the back leaves the mat from the top, one part after the other", () => {
    const leaves = [2, 1, 0].map((part) =>
      MOMENTS.findIndex((t) => 180 - Math.abs(turns(ROLL_UP.at(t))[part]) > 5),
    );
    expect(leaves[0]).toBeLessThan(leaves[1]);
    expect(leaves[1]).toBeLessThan(leaves[2]);
  });

  test("it bends in a curve over the legs, which stay on the mat", () => {
    const over = turns(ROLL_UP.at(0.57));
    expect(over[0] - over[1]).toBeGreaterThan(20);
    expect(over[1] - over[2]).toBeGreaterThan(20);
    // No corner: each piece of the drawn curve turns a little.
    const curve = backCurve(ROLL_UP.at(0.57));
    for (let i = 2; i < curve.length; i += 1) {
      const bend =
        direction(curve[i - 2], curve[i - 1]) - direction(curve[i - 1], curve[i]);
      expect(Math.abs(bend)).toBeLessThan(15);
    }
    expect(new Set(MOMENTS.map((t) => ROLL_UP.at(t).legNear)).size).toBe(1);
  });

  test("the belly works, not the legs, and rests when lying", () => {
    expect(ROLL_UP.at(0.35).belly).toBeGreaterThan(0.6);
    expect(ROLL_UP.at(0).belly).toBe(0);
    expect(MOMENTS.every((t) => ROLL_UP.at(t).thigh === 0)).toBe(true);
  });
});

describe("Side kick", () => {
  const bodies = MOMENTS.map(SIDE_KICK.at);

  test("only the upper leg moves: the trunk, the arms and the lower leg are still", () => {
    for (const body of bodies) {
      expect(body.spine).toBe(bodies[0].spine);
      expect(body.armNear).toBe(bodies[0].armNear);
      expect(body.legFar).toBe(bodies[0].legFar);
    }
  });

  test("forward more than back, both within what a still trunk allows", () => {
    // The front is down: forward is below the line of the trunk.
    const turns = bodies.map((b) => direction(b.legNear.hip, b.legNear.knee));
    expect(Math.min(...turns)).toBeGreaterThanOrEqual(-75);
    expect(Math.min(...turns)).toBeLessThan(-60);
    expect(Math.max(...turns)).toBeGreaterThan(5);
    expect(Math.max(...turns)).toBeLessThanOrEqual(20);
  });

  test("the hand holds the mat in front of the chest, on the side of the face", () => {
    const { hand, shoulder } = bodies[0].armNear;
    expect(SIDE_KICK.facing).toBe(-1);
    expect(hand.y).toBeLessThan(shoulder.y - 0.1);
    expect(hand.y).toBeGreaterThan(SIDE_KICK.mat?.bottom ?? 0);
  });
});

describe("Footwork", () => {
  const bodies = MOMENTS.map(FOOTWORK.at);

  test("the feet stay on the bar while the carriage goes away and comes back", () => {
    for (const { legNear } of bodies) {
      expect(distance(legNear.ankle, bodies[0].legNear.ankle)).toBeLessThan(1e-6);
      const toe = step(legNear.ankle, legNear.foot, LENGTH.foot);
      // The sole touches the grip: neither above it nor inside it.
      const sole = toSegment(BAR, legNear.ankle, toe) - GRIP;
      expect(sole).toBeGreaterThan(0.011);
      expect(sole).toBeLessThan(0.016);
      // With the front of the foot.
      expect(distance(BAR, toe)).toBeLessThan(distance(BAR, legNear.ankle));
    }
    const places = bodies.map((b) => b.carriage ?? NaN);
    expect(Math.max(...places)).toBeCloseTo(CARRIAGE.near);
    expect(Math.min(...places)).toBeCloseTo(CARRIAGE.far);
  });

  test("the knee points up and never locks", () => {
    for (const { legNear } of bodies) {
      expect(legNear.knee.y).toBeGreaterThan(legNear.hip.y);
      expect(distance(legNear.hip, legNear.ankle)).toBeLessThan(
        0.97 * (LENGTH.thigh + LENGTH.shin),
      );
    }
  });

  test("nothing of the reformer is as high as the neck", () => {
    expect(BED).toBeLessThan(REST_TOP);
    for (const body of bodies) {
      expect(neckOf(body)[0].y - HALF.neck).toBeGreaterThan(REST_TOP);
    }
  });

  test("the thighs work most while they push", () => {
    expect(FOOTWORK.at(0.3).thigh).toBeGreaterThan(0.6);
    expect(FOOTWORK.at(0.3).thigh).toBeGreaterThan(FOOTWORK.at(0.75).thigh);
    expect(FOOTWORK.at(0).thigh).toBeLessThanOrEqual(0.3);
  });
});
