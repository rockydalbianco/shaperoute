import { APPROVED_FIGURES } from "./approvedFigures.testing";
import { BAR, BED, CARRIAGE, FOOTWORK, GRIP, REST_TOP } from "./footwork";
import { direction, distance, step, toSegment } from "./geometry";
import {
  backCurve,
  type Body,
  HALF,
  LENGTH,
  MOMENTS,
  type Motion,
  tracksOf,
} from "./motion";
import { checkMotion, neckOf } from "./motionChecks.testing";
import { ROLL_UP } from "./rollUp";
import { SIDE_KICK } from "./sideKick";

const ALL: readonly [string, Motion][] = [ROLL_UP, SIDE_KICK, FOOTWORK].map((m) => [
  m.id,
  m,
]);

describe.each(ALL)("%s", (_, motion) => checkMotion(motion));

test.each(ALL)("%s is as the user approved it on 2026-12-25", (id, motion) => {
  const { back, neck, armNear, armFar, legNear, legFar, belly, thigh, carriage } =
    tracksOf(motion);
  const bones = [
    ...back,
    neck,
    ...[armNear, armFar].flatMap((arm) => [arm.upper, arm.lower]),
    ...[legNear, legFar].flatMap((leg) =>
      leg === null ? [] : [leg.thigh, leg.shin, leg.foot],
    ),
  ];
  expect(bones.every(({ long }) => long === undefined)).toBe(true);
  const now = [0, 30, 60].flatMap((i) => [
    ...bones.flatMap(({ x, y, turn }) => [x[i], y[i], turn[i]]),
    belly[i],
    thigh[i],
    carriage?.[i] ?? 0,
  ]);
  const then = APPROVED_FIGURES[id].split(" ").map(Number);
  expect(now).toHaveLength(then.length);
  now.forEach((n, i) => expect(Math.abs(n - then[i])).toBeLessThan(0.0011));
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
