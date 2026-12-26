import { along, type Key, step } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  legTo,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Supported curl: the small ball behind the ribs, the knees bent. Breathing
 * in, the chest and the head go back over the ball; breathing out they curl
 * up. The pelvis and the ball stay where they are.
 */
type Name = "middle" | "high" | "head" | "arm" | "belly";
const NAMES: readonly Name[] = ["middle", "high", "head", "arm", "belly"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, middle: 149, high: 126, head: 108, arm: 0, belly: 1 },
  { t: 0.1, middle: 149, high: 126, head: 108, arm: 0, belly: 1 },
  { t: 0.46, middle: 152, high: 178, head: 180, arm: 62, belly: 0.2 },
  { t: 0.54, middle: 152, high: 178, head: 180, arm: 62, belly: 0.2 },
  { t: 0.9, middle: 149, high: 126, head: 108, arm: 0, belly: 1 },
  { t: 1, middle: 149, high: 126, head: 108, arm: 0, belly: 1 },
];

const HIP = { x: 0, y: 0.052 };
const ANKLE = { x: 0.2, y: 0.024 };
const BALL = { at: { x: -0.226, y: 0.064 }, turn: 0, wide: 0.067, tall: 0.064 };

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  const spine = backFrom(HIP, [152, k.middle, k.high]);
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  return {
    spine,
    head: k.head,
    armNear: armTo(shoulder, step(shoulder, k.arm, 0.28), -1),
    armFar: armTo(far, step(far, k.arm, 0.28), -1),
    legNear: legTo(HIP, ANKLE, -3, 1),
    belly: k.belly,
    thigh: 0,
    ball: BALL,
  };
}

export const SUPPORTED_CURL: Motion = {
  id: "supported-curl",
  ms: 6000,
  shown: 0.95,
  facing: 1,
  box: { left: -0.5, right: 0.36, top: 0.48, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.49, right: 0.35, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
