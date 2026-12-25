import { along, type Key, step } from "./geometry";
import {
  armTo,
  backFrom,
  type Body,
  LENGTH,
  type Leg,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Side kick, seen from above: lying on the side along the back edge of the
 * mat, the face towards the bottom of the picture. Only the upper leg moves,
 * at the height of the hip: forward with a small second beat, then back, no
 * further than the trunk can stay still. The lower leg rests a little
 * forward, the head on the lower arm, the upper hand on the mat.
 */
type Name = "leg" | "foot" | "thigh";
const NAMES: readonly Name[] = ["leg", "foot", "thigh"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, leg: 15, foot: 25, thigh: 1 },
  { t: 0.4, leg: -66, foot: 84, thigh: 0.9 },
  { t: 0.47, leg: -59, foot: 84, thigh: 0.9 },
  { t: 0.55, leg: -71, foot: 84, thigh: 0.9 },
  { t: 1, leg: 15, foot: 25, thigh: 1 },
];

const HIP = { x: 0, y: 0 };
const BACK = backFrom(HIP, [180, 180, 180]);
const SHOULDER = shoulderOf(BACK);
const UPPER_ARM_FREE = armTo(SHOULDER, { x: -0.12, y: -0.17 }, 1);
const LOWER_ARM = armTo(SHOULDER, step(SHOULDER, 192, 0.285), 1);

/** A straight leg, the foot turned `foot` degrees towards the front. */
function straight(turn: number, foot: number): Leg {
  const knee = step(HIP, turn, LENGTH.thigh);
  return {
    hip: HIP,
    knee,
    ankle: step(knee, turn, LENGTH.shin),
    foot: turn - foot,
  };
}
const LOWER_LEG = straight(-20, 70);

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  return {
    spine: BACK,
    head: 180,
    armNear: UPPER_ARM_FREE,
    armFar: LOWER_ARM,
    legNear: straight(k.leg, k.foot),
    legFar: LOWER_LEG,
    belly: 0,
    thigh: k.thigh,
  };
}

export const SIDE_KICK: Motion = {
  id: "side-kick",
  ms: 5000,
  shown: 0.4,
  facing: -1,
  box: { left: -0.63, right: 0.63, top: 0.2, bottom: -0.54 },
  legsInFront: true,
  mat: { left: -0.62, right: 0.62, top: 0.1, bottom: -0.29 },
  trail: trailOf((t) => at(t).legNear.ankle, 0, 0.55),
  at,
};
