import { ease, mix, type Point, step } from "./geometry";
import {
  armTo,
  backFrom,
  type Body,
  legBy,
  LENGTH,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Side plank, seen from the front: on one hand and the side of the feet, the
 * other arm up, from the feet to the head in one line. Breathing out, the
 * hand presses the mat away and the hips go a little higher. What works is
 * the waist on the side of the mat.
 */
const HAND: Point = { x: -0.43, y: 0.042 };
const ANKLE: Point = { x: 0.24, y: 0.036 };
/** The slope of the legs and of the trunk, low and high. */
const LEGS = { low: 23, high: 27 };
const TRUNK = { low: 24, high: 18 };

function at(t: number): Body {
  const up = t < 0.75 ? ease((t - 0.45) / 0.3) : 1 - ease((t - 0.8) / 0.2);
  const legs = mix(LEGS.low, LEGS.high, up);
  const turn = 180 - mix(TRUNK.low, TRUNK.high, up);
  const hip = step(ANKLE, 180 - legs, LENGTH.thigh + LENGTH.shin);
  const spine = backFrom(hip, [turn, turn, turn]);
  const shoulder = shoulderOf(spine);
  return {
    spine,
    head: turn + 2,
    armNear: armTo(shoulder, step(shoulder, 88, 0.285), 1),
    armFar: armTo(shoulder, HAND, -1),
    legNear: legBy(hip, -legs, -legs, -8),
    belly: 0,
    thigh: 0,
    back: 1,
  };
}

export const SIDE_PLANK: Motion = {
  id: "side-plank",
  ms: 8000,
  shown: 0.77,
  facing: 1,
  look: "front",
  box: { left: -0.71, right: 0.36, top: 0.68, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.7, right: 0.35, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
