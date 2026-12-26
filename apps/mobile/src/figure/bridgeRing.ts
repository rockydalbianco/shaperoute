import { mix, type Point } from "./geometry";
import { type Leg, legTo, type Motion } from "./motion";
import { bridge, BRIDGE_ANKLE, BRIDGE_UP } from "./shoulderBridge";

/**
 * Bridge with ring: the hips stay high while the knees squeeze the ring
 * between them and let it open. Seen a little from the feet, so the two
 * knees are apart: the near one to the right, the far one to the left.
 */

/** Where a knee is seen for each length it is away from the middle. */
const ASIDE = { x: 0.5, y: -0.08 };
/** Half the ring between the knees, open and squeezed, and the other way. */
const HALF = { open: 0.1, squeezed: 0.058, tall: 0.098 };

/** 0 let go, 1 squeezed: it lets go breathing in, squeezes breathing out. */
export function squeeze(t: number): number {
  return 0.5 + 0.5 * Math.cos(2 * Math.PI * (t + 0.08));
}

/** The two legs of a bridge, the knees `half` away from the middle and the
 * feet and the hips as wide as the pelvis. */
export function kneesApart(
  hip: Point,
  half: number,
): { near: Leg; far: Leg; middle: Point } {
  const flat = legTo(hip, BRIDGE_ANKLE, -3, 1);
  // Turned aside, a leg is seen a little shorter: the knees are lower.
  const middle = { x: flat.knee.x - 0.028, y: flat.knee.y - 0.01 };
  const one = (side: 1 | -1): Leg => ({
    hip: { x: hip.x + side * 0.02, y: hip.y },
    knee: { x: middle.x + side * ASIDE.x * half, y: middle.y + side * ASIDE.y * half },
    ankle: { x: BRIDGE_ANKLE.x + side * 0.03, y: BRIDGE_ANKLE.y },
    foot: -3,
  });
  return { near: one(1), far: one(-1), middle };
}

export const BRIDGE_RING: Motion = {
  id: "bridge-ring",
  ms: 5000,
  shown: 0.92,
  facing: 1,
  box: { left: -0.52, right: 0.36, top: 0.42, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.51, right: 0.35, top: 0, bottom: -0.024 },
  trail: [],
  at: (t) => {
    const share = squeeze(t);
    const body = bridge(BRIDGE_UP, mix(0.25, 1, share));
    const half = mix(HALF.open, HALF.squeezed, share);
    const { near, far, middle } = kneesApart(body.spine[0], half);
    return {
      ...body,
      legNear: near,
      legFar: far,
      ring: { at: middle, turn: 0, wide: half * ASIDE.x, tall: HALF.tall },
    };
  },
};
