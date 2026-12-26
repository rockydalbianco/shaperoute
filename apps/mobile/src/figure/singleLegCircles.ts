import { type Point, step } from "./geometry";
import {
  armTo,
  backFrom,
  type Body,
  legBy,
  type Leg,
  LENGTH,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Single leg circles: lying long, one leg up, drawing a circle from the hip
 * while everything else is still. It starts across the body, goes down, out
 * and up again. The circle is seen from a little above, so the leg is
 * shorter where it comes towards who looks or goes away.
 */
const HIP = { x: 0, y: 0.052 };
const SPINE = backFrom(HIP, [180, 180, 180]);
const SHOULDER = shoulderOf(SPINE);
const ARM = armTo(SHOULDER, { x: SHOULDER.x + 0.285, y: 0.032 }, 1);
const FLAT: Leg = {
  hip: HIP,
  knee: { x: LENGTH.thigh, y: 0.052 },
  ankle: { x: LENGTH.thigh + LENGTH.shin, y: 0.045 },
  foot: 75,
};

const RAD = Math.PI / 180;
/** The middle of the circle, and how wide it is, from the hip. */
const CIRCLE = { middle: 74, wide: 16 };
/** How what comes towards who looks moves on the picture. */
const NEARER = { x: 0.1, y: -0.45 };

/** A leg of length one circling round `middle`, `turn` degrees along it. */
export function circling(
  middle: number,
  wide: number,
  turn: number,
): { turn: number; long: number } {
  const out = Math.cos(wide * RAD);
  const round = Math.sin(wide * RAD);
  const inPlane = middle + Math.atan2(round * Math.cos(turn * RAD), out) / RAD;
  const long = Math.hypot(out, round * Math.cos(turn * RAD));
  // Away first: across the body, for the leg on the side of who looks.
  const near = -round * Math.sin(turn * RAD);
  const tip: Point = {
    x: Math.cos(inPlane * RAD) * long + near * NEARER.x,
    y: Math.sin(inPlane * RAD) * long + near * NEARER.y,
  };
  return {
    turn: Math.atan2(tip.y, tip.x) / RAD,
    long: Math.min(1, Math.hypot(tip.x, tip.y)),
  };
}

function at(t: number): Body {
  const { turn, long } = circling(CIRCLE.middle, CIRCLE.wide, 360 * t);
  return {
    spine: SPINE,
    head: 180,
    armNear: ARM,
    armFar: ARM,
    legNear: legBy(HIP, turn, turn, turn - 14, long),
    legFar: FLAT,
    belly: 0,
    thigh: 1,
  };
}

export const SINGLE_LEG_CIRCLES: Motion = {
  id: "single-leg-circles",
  ms: 5000,
  shown: 0.3,
  facing: 1,
  box: { left: -0.52, right: 0.58, top: 0.62, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.51, right: 0.57, top: 0, bottom: -0.024 },
  trail: trailOf(
    (t) =>
      step(
        HIP,
        circling(CIRCLE.middle, CIRCLE.wide, 360 * t).turn,
        circling(CIRCLE.middle, CIRCLE.wide, 360 * t).long *
          (LENGTH.thigh + LENGTH.shin),
      ),
    0,
    0.96,
  ),
  at,
};
