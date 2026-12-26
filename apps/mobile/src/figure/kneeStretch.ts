import { away, HANDS } from "./elephant";
import { BED } from "./footwork";
import { mix, step } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  LENGTH,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Knee stretch: kneeling on the carriage with the hands on the bar, the back
 * round and the hips off the heels. The knees push the carriage back and
 * bring it in under a trunk that does not move.
 */
const PLACE = { near: 0.235, far: 0.07 };
/** The knees, from the carriage's own point, and their height on the bed. */
const KNEES = -0.1;
const KNEE_HEIGHT = BED + 0.032;
const HIP_X = 0.08;
const BACK = [62, 34, 4] as const;

function at(t: number): Body {
  const carriage = mix(PLACE.near, PLACE.far, away(t));
  const knee = { x: carriage + KNEES, y: KNEE_HEIGHT };
  const hip = {
    x: HIP_X,
    y: KNEE_HEIGHT + Math.sqrt(LENGTH.thigh ** 2 - (knee.x - HIP_X) ** 2),
  };
  const spine = backFrom(hip, BACK);
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  return {
    spine,
    head: -8,
    armNear: armTo(shoulder, HANDS, -1),
    armFar: armTo(far, beyond(HANDS), -1),
    // The toes against the rests, the heels up.
    legNear: { hip, knee, ankle: step(knee, 168, LENGTH.shin), foot: 238 },
    belly: 1,
    thigh: 0,
    carriage,
  };
}

export const KNEE_STRETCH: Motion = {
  id: "knee-stretch",
  ms: 5000,
  shown: 0.48,
  facing: 1,
  box: { left: -0.71, right: 0.61, top: 0.8, bottom: 0 },
  legsInFront: true,
  reformer: true,
  trail: [],
  at,
};
