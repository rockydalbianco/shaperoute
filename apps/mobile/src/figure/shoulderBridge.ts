import { along, type Key, type Point, step } from "./geometry";
import { armTo, type Body, legTo, LENGTH, type Motion, shoulderOf } from "./motion";

/**
 * Shoulder bridge: lying with the knees bent and the feet flat, the pelvis
 * goes up and the back leaves the mat from the tail, one part after the
 * other, until knee, hip and shoulder are in one line; it comes down from
 * the top. The shoulders, the arms and the feet stay on the mat.
 */
type Name = "low" | "middle" | "high" | "thigh";
const NAMES: readonly Name[] = ["low", "middle", "high", "thigh"];

/** How much each part of the back slopes, from the shoulders to the tail. */
const KEYS: readonly Key<Name>[] = [
  { t: 0, low: 0, middle: 0, high: 0, thigh: 0.2 },
  { t: 0.12, low: 16, middle: 3, high: 0, thigh: 0.7 },
  { t: 0.24, low: 30, middle: 22, high: 6, thigh: 1 },
  { t: 0.35, low: 34, middle: 30, high: 14, thigh: 1 },
  { t: 0.5, low: 34, middle: 30, high: 14, thigh: 1 },
  { t: 0.62, low: 32, middle: 20, high: 3, thigh: 1 },
  { t: 0.74, low: 18, middle: 5, high: 0, thigh: 0.7 },
  { t: 0.86, low: 0, middle: 0, high: 0, thigh: 0.2 },
  { t: 1, low: 0, middle: 0, high: 0, thigh: 0.2 },
];

/** The top of the back, which does not move. */
const TOP = { x: -0.3, y: 0.052 };
export const BRIDGE_ANKLE: Point = { x: 0.185, y: 0.024 };

/** The body lifted by the slopes of the three parts of the back. */
export function bridge(
  slopes: { low: number; middle: number; high: number },
  thigh: number,
): Body {
  const chest = step(TOP, slopes.high, LENGTH.back);
  const waist = step(chest, slopes.middle, LENGTH.back);
  const hip = step(waist, slopes.low, LENGTH.back);
  const spine = [hip, waist, chest, TOP];
  const shoulder = shoulderOf(spine);
  const arm = armTo(shoulder, { x: shoulder.x + 0.28, y: 0.026 }, 1);
  return {
    spine,
    head: 180,
    armNear: arm,
    armFar: arm,
    legNear: legTo(hip, BRIDGE_ANKLE, -3, 1),
    belly: 0,
    thigh,
  };
}

/** The bridge at its highest, held in the ring's and the ball's. */
export const BRIDGE_UP = { low: 34, middle: 30, high: 14 } as const;

function at(t: number): Body {
  const k = along(NAMES, KEYS, t);
  return bridge(k, k.thigh);
}

export const SHOULDER_BRIDGE: Motion = {
  id: "shoulder-bridge",
  ms: 10000,
  shown: 0.42,
  facing: 1,
  box: { left: -0.52, right: 0.36, top: 0.34, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.51, right: 0.35, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
