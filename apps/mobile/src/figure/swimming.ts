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
 * Swimming: on the front, the chest and the thighs just off the mat, the
 * opposite arm and leg go up together in small quick beats. The back is
 * long and still, the eyes on the mat, the arms below the face.
 */
const HIP = { x: 0, y: 0.056 };
const SPINE = backFrom(HIP, [178, 170, 157]);
const SHOULDER = shoulderOf(SPINE);
const BEATS = 6;
const ARM = { rest: 187, beat: 5, long: 0.2885 };
const LEG = { rest: 7, beat: 4.5 };

function at(t: number): Body {
  const beat = Math.sin(2 * Math.PI * BEATS * t);
  const far = beyond(SHOULDER);
  const leg = (from: typeof HIP, turn: number) => legBy(from, turn, turn + 1, turn - 4);
  return {
    spine: SPINE,
    head: 160,
    armNear: armTo(SHOULDER, step(SHOULDER, ARM.rest - ARM.beat * beat, ARM.long), 1),
    armFar: armTo(far, step(far, ARM.rest + ARM.beat * beat, ARM.long), 1),
    legNear: leg(HIP, LEG.rest - LEG.beat * beat),
    legFar: leg(HIP, LEG.rest + LEG.beat * beat),
    belly: 0,
    thigh: 0,
    back: 1,
  };
}

export const SWIMMING: Motion = {
  id: "swimming",
  ms: 6000,
  shown: 0.04,
  facing: -1,
  box: { left: -0.6, right: 0.58, top: 0.3, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.59, right: 0.57, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
