import { FOOTWORK } from "./footwork";
import { glow, MOMENTS, type Motion, type Track, tracksOf } from "./motion";
import { ROLL_UP } from "./rollUp";
import { SIDE_KICK } from "./sideKick";

const ALL: readonly [string, Motion][] = [ROLL_UP, SIDE_KICK, FOOTWORK].map((m) => [
  m.id,
  m,
]);

/** Every bone of an exercise. */
function bones(motion: Motion): Track[] {
  const t = tracksOf(motion);
  const legs = [t.legNear, ...(t.legFar === null ? [] : [t.legFar])];
  return [
    ...t.back,
    t.neck,
    ...[t.armNear, t.armFar].flatMap((a) => [a.upper, a.lower]),
    ...legs.flatMap((l) => [l.thigh, l.shin, l.foot]),
  ];
}

test.each(ALL)("%s moves with no jerk, and its cycle closes", (_, motion) => {
  for (const { x, y, turn } of bones(motion)) {
    expect(x).toHaveLength(MOMENTS.length);
    for (let i = 1; i < x.length; i += 1) {
      expect(Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1])).toBeLessThan(0.03);
      expect(Math.abs(turn[i] - turn[i - 1])).toBeLessThan(12);
    }
    const last = x.length - 1;
    expect(x[last]).toBeCloseTo(x[0]);
    expect(y[last]).toBeCloseTo(y[0]);
    expect(turn[last]).toBeCloseTo(turn[0]);
  }
});

test.each(ALL)("%s keeps every joint closed between two steps", (_, motion) => {
  // What the native side draws half way between two of the steps.
  const half = (v: number[], i: number) => (v[i] + v[i - 1]) / 2;
  const t = tracksOf(motion);
  const pairs = [
    [t.armNear.upper, t.armNear.lower],
    [t.legNear.thigh, t.legNear.shin],
    [t.legNear.shin, t.legNear.foot],
    ...t.back.slice(1).map((piece, i) => [t.back[i], piece]),
  ];
  for (const [bone, next] of pairs) {
    for (let i = 1; i < MOMENTS.length; i += 1) {
      const turn = (half(bone.turn, i) * Math.PI) / 180;
      const x = half(bone.x, i) + Math.cos(turn) * bone.length;
      const y = half(bone.y, i) + Math.sin(turn) * bone.length;
      // Far less than half of the thinnest joint.
      expect(Math.hypot(x - half(next.x, i), y - half(next.y, i))).toBeLessThan(0.008);
    }
  }
});

test("the yellow is all there or not at all, but for a moment", () => {
  expect([glow(0), glow(0.3), glow(0.6), glow(1)]).toEqual([0, 0, 1, 1]);
});
