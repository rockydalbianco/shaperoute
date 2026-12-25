import { along, type Key, step } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  LENGTH,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Spine stretch forward: sitting tall with the legs long and the arms in
 * front, the back rounds forward from the head, one part after the other,
 * over a pelvis that stays up; then it stacks up again from the bottom.
 */
type Name = "low" | "middle" | "high" | "head" | "arm" | "belly";
const NAMES: readonly Name[] = ["low", "middle", "high", "head", "arm", "belly"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, low: 92, middle: 91, high: 89, head: 88, arm: 2, belly: 0.3 },
  { t: 0.14, low: 92, middle: 88, high: 74, head: 58, arm: 0, belly: 0.7 },
  { t: 0.3, low: 89, middle: 70, high: 46, head: 28, arm: -12, belly: 1 },
  { t: 0.44, low: 84, middle: 56, high: 26, head: 6, arm: -26, belly: 1 },
  { t: 0.54, low: 84, middle: 56, high: 26, head: 6, arm: -26, belly: 1 },
  { t: 0.7, low: 89, middle: 74, high: 54, head: 36, arm: -10, belly: 0.9 },
  { t: 0.84, low: 92, middle: 88, high: 78, head: 66, arm: 0, belly: 0.5 },
  { t: 1, low: 92, middle: 91, high: 89, head: 88, arm: 2, belly: 0.3 },
];

const HIP = { x: 0, y: 0.052 };
const LEG = {
  hip: HIP,
  knee: { x: LENGTH.thigh, y: 0.052 },
  ankle: { x: LENGTH.thigh + LENGTH.shin, y: 0.045 },
  foot: 84,
};
const ARM = 0.283;

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  const spine = backFrom(HIP, [k.low, k.middle, k.high]);
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  return {
    spine,
    head: k.head,
    armNear: armTo(shoulder, step(shoulder, k.arm, ARM), -1),
    armFar: armTo(far, step(far, k.arm, ARM), -1),
    legNear: LEG,
    belly: k.belly,
    thigh: 0,
  };
}

export const SPINE_STRETCH: Motion = {
  id: "spine-stretch",
  ms: 8000,
  shown: 0.46,
  facing: 1,
  box: { left: -0.18, right: 0.62, top: 0.58, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.17, right: 0.61, top: 0, bottom: -0.024 },
  trail: trailOf((t) => at(t).armNear.hand, 0, 0.44),
  at,
};
