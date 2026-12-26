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
 * Teaser: from lying long with the legs lifted, the trunk rolls up to meet
 * them in a V, the arms along the legs; then it goes down slowly, one part
 * of the back after the other. The legs stay where they are.
 */
type Name = "low" | "middle" | "high" | "head" | "arm";
const NAMES: readonly Name[] = ["low", "middle", "high", "head", "arm"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, low: 180, middle: 180, high: 180, head: 180, arm: 148 },
  { t: 0.14, low: 180, middle: 180, high: 176, head: 162, arm: 90 },
  { t: 0.27, low: 180, middle: 162, high: 136, head: 116, arm: 52 },
  { t: 0.42, low: 140, middle: 126, high: 110, head: 100, arm: 38 },
  { t: 0.5, low: 128, middle: 121, high: 112, head: 104, arm: 36 },
  { t: 0.6, low: 128, middle: 121, high: 112, head: 104, arm: 36 },
  { t: 0.72, low: 148, middle: 130, high: 112, head: 100, arm: 40 },
  { t: 0.84, low: 180, middle: 165, high: 138, head: 118, arm: 56 },
  { t: 0.93, low: 180, middle: 180, high: 177, head: 166, arm: 100 },
  { t: 1, low: 180, middle: 180, high: 180, head: 180, arm: 148 },
];

const HIP = { x: 0, y: 0.052 };
const LEG = legBy(HIP, 47, 45, 38);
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
    belly: 1,
    thigh: 0,
  };
}

export const TEASER: Motion = {
  id: "teaser",
  ms: 10000,
  shown: 0.55,
  facing: 1,
  box: { left: -0.56, right: 0.44, top: 0.56, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.55, right: 0.43, top: 0, bottom: -0.024 },
  trail: trailOf((t) => at(t).armNear.hand, 0, 0.5),
  at,
};
