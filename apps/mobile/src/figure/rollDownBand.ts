import { along, direction, type Key, type Point, step } from "./geometry";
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
 * Roll-down with band: sitting with the band round the feet, the back goes
 * down from the pelvis, one part after the other, while the band holds; the
 * band helps it up again.
 */
type Name = "low" | "middle" | "high" | "head" | "belly";
const NAMES: readonly Name[] = ["low", "middle", "high", "head", "belly"];

const KEYS: readonly Key<Name>[] = [
  { t: 0, low: 93, middle: 91, high: 89, head: 88, belly: 0.2 },
  { t: 0.14, low: 98, middle: 90, high: 80, head: 72, belly: 0.6 },
  { t: 0.32, low: 136, middle: 112, high: 88, head: 72, belly: 1 },
  { t: 0.48, low: 170, middle: 146, high: 116, head: 98, belly: 1 },
  { t: 0.58, low: 170, middle: 146, high: 116, head: 98, belly: 1 },
  { t: 0.75, low: 136, middle: 110, high: 84, head: 66, belly: 1 },
  { t: 0.9, low: 98, middle: 90, high: 80, head: 72, belly: 0.6 },
  { t: 1, low: 93, middle: 91, high: 89, head: 88, belly: 0.2 },
];

const HIP = { x: 0, y: 0.052 };
/** The legs of who sits with the band round the feet, the knees soft. */
export const BAND_LEG = legTo(HIP, { x: 0.45, y: 0.036 }, 84, 1);
/** Where the band goes round the feet. */
export const BAND_FOOT: Point = { x: 0.477, y: 0.075 };

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  const spine = backFrom(HIP, [k.low, k.middle, k.high]);
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  const turn = direction(shoulder, BAND_FOOT);
  const armNear = armTo(shoulder, step(shoulder, turn, 0.27), -1);
  return {
    spine,
    head: k.head,
    armNear,
    armFar: armTo(far, step(far, turn, 0.27), -1),
    legNear: BAND_LEG,
    belly: k.belly,
    thigh: 0,
    bands: [{ from: BAND_FOOT, to: armNear.hand }],
  };
}

export const ROLL_DOWN_BAND: Motion = {
  id: "roll-down-band",
  ms: 10000,
  shown: 0.4,
  facing: 1,
  box: { left: -0.46, right: 0.6, top: 0.58, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.45, right: 0.59, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
