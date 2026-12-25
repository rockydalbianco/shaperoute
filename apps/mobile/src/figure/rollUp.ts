import { along, type Key, step } from "./geometry";
import {
  armTo,
  backFrom,
  type Body,
  LENGTH,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Roll-up: from lying long to sitting over the legs and back, the back
 * leaving the mat one part after the other from the top, and coming down
 * from the bottom. The arms stay in front of the face, never across it.
 */
type Name = "low" | "middle" | "high" | "head" | "arm" | "belly";
const NAMES: readonly Name[] = ["low", "middle", "high", "head", "arm", "belly"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, low: 180, middle: 180, high: 180, head: 180, arm: 148, belly: 0 },
  { t: 0.14, low: 180, middle: 180, high: 178, head: 165, arm: 90, belly: 0.25 },
  { t: 0.28, low: 180, middle: 163, high: 132, head: 112, arm: 38, belly: 1 },
  { t: 0.42, low: 138, middle: 106, high: 76, head: 56, arm: 2, belly: 1 },
  { t: 0.54, low: 104, middle: 68, high: 36, head: 20, arm: -20, belly: 0.6 },
  { t: 0.6, low: 104, middle: 68, high: 36, head: 20, arm: -20, belly: 0.6 },
  { t: 0.72, low: 140, middle: 108, high: 78, head: 58, arm: 6, belly: 1 },
  { t: 0.83, low: 180, middle: 165, high: 136, head: 116, arm: 50, belly: 0.9 },
  { t: 0.91, low: 180, middle: 180, high: 178, head: 168, arm: 100, belly: 0.2 },
  { t: 1, low: 180, middle: 180, high: 180, head: 180, arm: 148, belly: 0 },
];

const HIP = { x: 0, y: 0.052 };
const KNEE = { x: LENGTH.thigh, y: 0.052 };
const LEG = {
  hip: HIP,
  knee: KNEE,
  ankle: { x: KNEE.x + LENGTH.shin, y: 0.045 },
  foot: 78,
};
/** The arms almost straight. */
const ARM = 0.283;

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  const spine = backFrom(HIP, [k.low, k.middle, k.high]);
  const shoulder = shoulderOf(spine);
  const hand = step(shoulder, k.arm, ARM);
  // The other arm is the same arm, a little further away.
  const beyond = { x: shoulder.x + 0.012, y: shoulder.y + 0.008 };
  return {
    spine,
    head: k.head,
    armNear: armTo(shoulder, hand, -1),
    armFar: armTo(beyond, step(beyond, k.arm, ARM), -1),
    legNear: LEG,
    belly: k.belly,
    thigh: 0,
  };
}

export const ROLL_UP: Motion = {
  id: "roll-up",
  ms: 10000,
  shown: 0.4,
  facing: 1,
  box: { left: -0.62, right: 0.62, top: 0.6, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.61, right: 0.61, top: 0, bottom: -0.024 },
  trail: trailOf((t) => at(t).armNear.hand, 0, 0.54),
  at,
};
