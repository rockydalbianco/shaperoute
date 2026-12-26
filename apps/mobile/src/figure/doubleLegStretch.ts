import { along, type Key, step } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  legBy,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Double leg stretch: curled up with the hands on the shins; then the arms
 * and the legs reach away together, the arms go round by the sides and the
 * knees come back. The shoulders stay off the mat all along, and the arms in
 * front of the face, never across it.
 */
type Name = "thigh" | "shin" | "foot" | "arm" | "long";
const NAMES: readonly Name[] = ["thigh", "shin", "foot", "arm", "long"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, thigh: 116, shin: -8, foot: -26, arm: 27, long: 0.225 },
  { t: 0.08, thigh: 116, shin: -8, foot: -26, arm: 27, long: 0.225 },
  { t: 0.38, thigh: 42, shin: 40, foot: 30, arm: 80, long: 0.283 },
  { t: 0.5, thigh: 42, shin: 40, foot: 30, arm: 82, long: 0.283 },
  // Round by the sides: seen shorter, as the arms come towards who looks.
  { t: 0.68, thigh: 66, shin: 26, foot: 12, arm: 30, long: 0.25 },
  { t: 0.8, thigh: 100, shin: 4, foot: -14, arm: 8, long: 0.26 },
  { t: 0.94, thigh: 116, shin: -8, foot: -26, arm: 27, long: 0.225 },
  { t: 1, thigh: 116, shin: -8, foot: -26, arm: 27, long: 0.225 },
];

const HIP = { x: 0, y: 0.052 };
const SPINE = backFrom(HIP, [178, 162, 134]);
const SHOULDER = shoulderOf(SPINE);

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  const far = beyond(SHOULDER);
  return {
    spine: SPINE,
    head: 116,
    armNear: armTo(SHOULDER, step(SHOULDER, k.arm, k.long), -1),
    armFar: armTo(far, step(far, k.arm, k.long), -1),
    legNear: legBy(HIP, k.thigh, k.shin, k.foot),
    belly: 1,
    thigh: 0,
  };
}

export const DOUBLE_LEG_STRETCH: Motion = {
  id: "double-leg-stretch",
  ms: 7000,
  shown: 0.44,
  facing: 1,
  box: { left: -0.47, right: 0.5, top: 0.5, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.46, right: 0.49, top: 0, bottom: -0.024 },
  trail: trailOf((t) => at(t).legNear.ankle, 0, 0.44),
  at,
};
