import { mix } from "./geometry";
import {
  armTo,
  backFrom,
  type Body,
  legBy,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Leg lowers on the ball: the small ball under the pelvis, the legs long and
 * up; they go down together as far as the back can stay still, and come
 * back up.
 */
const HIP = { x: 0, y: 0.168 };
const SPINE = backFrom(HIP, [206, 204, 192]);
const SHOULDER = shoulderOf(SPINE);
const ARM = armTo(SHOULDER, { x: SHOULDER.x + 0.28, y: 0.026 }, 1);
const BALL = { at: { x: -0.015, y: 0.059 }, turn: 0, wide: 0.071, tall: 0.059 };
const LEGS = { up: 88, down: 44 };

function at(t: number): Body {
  const turn = mix(LEGS.up, LEGS.down, 0.5 - 0.5 * Math.cos(2 * Math.PI * t));
  return {
    spine: SPINE,
    head: 180,
    armNear: ARM,
    armFar: ARM,
    legNear: legBy(HIP, turn, turn - 2, turn - 12),
    belly: 1,
    thigh: 0,
    ball: BALL,
  };
}

export const LEG_LOWERS_BALL: Motion = {
  id: "leg-lowers-ball",
  ms: 7000,
  shown: 0.35,
  facing: 1,
  box: { left: -0.51, right: 0.46, top: 0.74, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.5, right: 0.45, top: 0, bottom: -0.024 },
  trail: trailOf((t) => at(t).legNear.ankle, 0, 0.5),
  at,
};
