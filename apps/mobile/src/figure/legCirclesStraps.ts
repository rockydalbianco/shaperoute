import { type Point } from "./geometry";
import { armTo, backFrom, type Body, legBy, type Motion, shoulderOf } from "./motion";
import { circling } from "./singleLegCircles";

/**
 * Leg circles in straps: lying on the reformer's carriage with the feet in
 * the straps, both legs open, go down, close and come up, each drawing its
 * circle. The straps hold, so the carriage goes a little with the legs.
 */
const HIP_HEIGHT = 0.262;
/** Where the straps come from: high, behind the head. */
export const PULLEY: Point = { x: -0.655, y: 0.46 };
const CIRCLE = { middle: 57, wide: 15 };
/** The carriage with the legs at their highest. */
const NEAR = 0.1;
/** Where the strap is fixed on the carriage, from the hip. */
const FIXED = -0.5;

/** Each leg opens away from the other: the near one towards who looks. */
function legAt(hip: Point, t: number, near: boolean) {
  const { turn, long } = circling(
    CIRCLE.middle,
    CIRCLE.wide,
    near ? -360 * t : 360 * t,
  );
  return legBy(hip, turn, turn, turn - 10, long);
}

/** The strap is one length: what the foot takes, the carriage gives. */
function strap(x: number, t: number): number {
  const { ankle } = legAt({ x, y: HIP_HEIGHT }, t, true);
  const other = legAt({ x, y: HIP_HEIGHT }, t, false).ankle;
  const foot = { x: (ankle.x + other.x) / 2, y: (ankle.y + other.y) / 2 };
  return Math.hypot(foot.x - PULLEY.x, foot.y - PULLEY.y) + (x + FIXED - PULLEY.x);
}
const WHOLE = strap(NEAR, 0);

function carriageAt(t: number): number {
  let [low, high] = [NEAR - 0.25, NEAR + 0.05];
  for (let i = 0; i < 30; i += 1) {
    const x = (low + high) / 2;
    if (strap(x, t) > WHOLE) {
      high = x;
    } else {
      low = x;
    }
  }
  return (low + high) / 2;
}

function at(t: number): Body {
  const hip = { x: carriageAt(t), y: HIP_HEIGHT };
  const spine = backFrom(hip, [180, 180, 180]);
  const shoulder = shoulderOf(spine);
  const arm = armTo(shoulder, { x: shoulder.x + 0.27, y: 0.242 }, 1);
  const legNear = legAt(hip, t, true);
  const legFar = legAt(hip, t, false);
  return {
    spine,
    head: 180,
    armNear: arm,
    armFar: arm,
    legNear,
    legFar,
    belly: 0,
    thigh: 1,
    carriage: hip.x,
    bands: [
      { from: PULLEY, to: legFar.ankle },
      { from: PULLEY, to: legNear.ankle },
    ],
  };
}

export const LEG_CIRCLES_STRAPS: Motion = {
  id: "leg-circles-straps",
  ms: 6000,
  shown: 0.3,
  facing: 1,
  box: { left: -0.71, right: 0.61, top: 0.84, bottom: 0 },
  legsInFront: true,
  reformer: true,
  straps: true,
  trail: [],
  at,
};
