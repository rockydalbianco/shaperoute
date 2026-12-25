import {
  along,
  distance,
  ease,
  type Key,
  reach,
  smooth,
  step,
  toSegment,
  unwound,
} from "./geometry";

const ORIGIN = { x: 0, y: 0 };

test("a step goes right at 0 degrees and up at 90", () => {
  expect(step(ORIGIN, 0, 2).x).toBeCloseTo(2);
  expect(step(ORIGIN, 90, 2).y).toBeCloseTo(2);
});

test("a limb keeps its two lengths, bends to its side and does not overreach", () => {
  for (const side of [1, -1] as const) {
    const { joint, end } = reach(ORIGIN, { x: 0.3, y: 0 }, 0.24, 0.23, side);
    expect(distance(ORIGIN, joint)).toBeCloseTo(0.24);
    expect(distance(joint, end)).toBeCloseTo(0.23);
    expect(Math.sign(joint.y)).toBe(side);
    expect(end.x).toBeCloseTo(0.3);
  }
  const far = reach(ORIGIN, { x: 9, y: 0 }, 0.24, 0.23, 1);
  expect(far.end.x).toBeLessThan(0.47);
  expect(distance(far.joint, far.end)).toBeCloseTo(0.23);
});

test("the curve goes through its key poses, never past one, and rests at the ends", () => {
  const keys: readonly Key<"a">[] = [
    { t: 0, a: 0 },
    { t: 0.4, a: 10 },
    { t: 0.6, a: 10 },
    { t: 1, a: 0 },
  ];
  const at = (t: number) => along(["a"], keys, t).a;
  for (const key of keys) {
    expect(at(key.t)).toBeCloseTo(key.a);
  }
  for (let t = 0; t <= 1; t += 0.01) {
    expect(at(t)).toBeGreaterThanOrEqual(-1e-9);
    expect(at(t)).toBeLessThanOrEqual(10 + 1e-9);
  }
  expect(at(0.001)).toBeLessThan(0.01);
});

test("ease, distance from a segment, a smooth curve and angles with no jump", () => {
  expect([ease(-1), ease(0.5), ease(2)]).toEqual([0, 0.5, 1]);
  expect(toSegment({ x: 1, y: 1 }, ORIGIN, { x: 2, y: 0 })).toBeCloseTo(1);
  expect(toSegment({ x: 3, y: 0 }, ORIGIN, ORIGIN)).toBeCloseTo(3);
  const curve = smooth([ORIGIN, { x: 1, y: 0 }, { x: 2, y: 1 }], 4);
  expect(curve).toHaveLength(9);
  expect(curve[4]).toEqual({ x: 1, y: 0 });
  expect(unwound([170, -175, -160])).toEqual([170, 185, 200]);
});
