import { step } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  legBy,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Hundred: the shoulders off the mat, the legs long and lifted, and the arms
 * beating beside the body: five small beats breathing in, five breathing
 * out. The trunk and the legs do not move.
 */
const HIP = { x: 0, y: 0.052 };
const SPINE = backFrom(HIP, [180, 164, 136]);
const SHOULDER = shoulderOf(SPINE);
export const HUNDRED_BEATS = 10;
/** Where the arms point at rest, and how far a beat takes them. */
const ARM = { rest: 4, beat: 8, long: 0.283 };

/** The body of the Hundred, with the legs as given: with the ring too. */
export function hundredAt(t: number, leg: ReturnType<typeof legBy>): Body {
  const turn = ARM.rest - ARM.beat * Math.sin(2 * Math.PI * HUNDRED_BEATS * t);
  const far = beyond(SHOULDER);
  return {
    spine: SPINE,
    head: 114,
    armNear: armTo(SHOULDER, step(SHOULDER, turn, ARM.long), -1),
    armFar: armTo(far, step(far, turn, ARM.long), -1),
    legNear: leg,
    belly: 1,
    thigh: 0,
  };
}

const LEG = legBy(HIP, 46, 42, 34);

export const HUNDRED: Motion = {
  id: "hundred",
  ms: 10000,
  shown: 0.025,
  facing: 1,
  box: { left: -0.5, right: 0.5, top: 0.48, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.49, right: 0.49, top: 0, bottom: -0.024 },
  trail: [],
  at: (t) => hundredAt(t, LEG),
};
