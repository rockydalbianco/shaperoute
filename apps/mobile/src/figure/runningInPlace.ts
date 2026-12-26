import { BAR, GRIP } from "./footwork";
import { mix, type Point, step } from "./geometry";
import {
  armTo,
  backFrom,
  type Body,
  type Leg,
  legTo,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Running: lying on the carriage pushed away, the balls of the feet on the
 * bar. One heel goes down under the bar while the other comes up and its
 * knee bends, then they change. The carriage and the hips stay still.
 */
const HIP = { x: 0.012, y: 0.262 };
const SPINE = backFrom(HIP, [180, 180, 180]);
const SHOULDER = shoulderOf(SPINE);
const ARM = armTo(SHOULDER, { x: SHOULDER.x + 0.27, y: 0.242 }, 1);
/** The foot's direction with the heel up and down. */
const FOOT = { up: 38, down: 88 };

/** The ankle of a foot whose ball lies on the bar, turned `foot`. */
function ankleOf(foot: number): Point {
  return step(step(BAR, foot + 90, GRIP + 0.0135), foot, -0.058);
}

function leg(hip: Point, down: number): Leg {
  const foot = mix(FOOT.up, FOOT.down, down);
  return legTo(hip, ankleOf(foot), foot, 1);
}

function at(t: number): Body {
  const down = 0.5 + 0.5 * Math.cos(2 * Math.PI * (t - 0.25));
  return {
    spine: SPINE,
    head: 180,
    armNear: ARM,
    armFar: ARM,
    legNear: leg(HIP, down),
    legFar: leg({ x: HIP.x + 0.008, y: HIP.y + 0.006 }, 1 - down),
    belly: 0,
    thigh: 1,
    carriage: HIP.x,
  };
}

export const RUNNING_IN_PLACE: Motion = {
  id: "running-in-place",
  ms: 4000,
  shown: 0.25,
  facing: 1,
  box: { left: -0.71, right: 0.61, top: 0.58, bottom: 0 },
  legsInFront: true,
  reformer: true,
  trail: [],
  at,
};
