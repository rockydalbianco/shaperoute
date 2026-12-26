import { between, mix } from "./geometry";
import { armTo, backFrom, type Body, legBy, type Motion, shoulderOf } from "./motion";

/**
 * Side-lying ring press, seen from the front: lying on the side, the head on
 * the lower arm, the ring standing between the ankles. The upper leg presses
 * it down and lets it open slowly; the trunk does not move.
 */
const HIP = { x: 0, y: 0.054 };
const SPINE = backFrom(HIP, [180, 180, 178]);
const SHOULDER = shoulderOf(SPINE);
/** The hand on the mat in front of the chest: nearer who looks. */
const HOLDS = armTo(SHOULDER, { x: SHOULDER.x + 0.15, y: 0.024 }, 1);
const UNDER = armTo(
  { x: SHOULDER.x, y: 0.03 },
  { x: SHOULDER.x - 0.286, y: 0.016 },
  -1,
);
const LOWER = legBy({ x: 0, y: 0.045 }, -1, -1, 6);
/** The upper leg's turn, the ring open and pressed. */
const UPPER = { open: 27, pressed: 21 };

function pressed(t: number): number {
  return 0.5 + 0.5 * Math.cos(2 * Math.PI * (t + 0.08));
}

function at(t: number): Body {
  const share = pressed(t);
  const turn = mix(UPPER.open, UPPER.pressed, share);
  const upper = legBy({ x: 0, y: 0.066 }, turn, turn, turn + 4);
  const middle = between(upper.ankle, LOWER.ankle, 0.5);
  const gap = (upper.ankle.y - LOWER.ankle.y) / 2 - 0.018;
  return {
    spine: SPINE,
    head: 176,
    armNear: HOLDS,
    armFar: UNDER,
    legNear: upper,
    legFar: LOWER,
    belly: 0,
    thigh: mix(0.25, 1, share),
    // Pressed, it is lower and wider.
    ring: {
      at: { x: middle.x - 0.01, y: middle.y },
      turn: 0,
      wide: mix(0.1, 0.112, share),
      tall: gap,
    },
  };
}

export const SIDE_RING_PRESS: Motion = {
  id: "side-ring-press",
  ms: 5000,
  shown: 0.92,
  facing: 1,
  look: "front",
  box: { left: -0.58, right: 0.58, top: 0.36, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.57, right: 0.57, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
