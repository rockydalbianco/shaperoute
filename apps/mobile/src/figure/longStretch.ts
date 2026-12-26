import { away, HANDS } from "./elephant";
import { BED } from "./footwork";
import { direction, distance, mix, reach, step } from "./geometry";
import {
  backFrom,
  beyond,
  type Body,
  armTo,
  legBy,
  LENGTH,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Long stretch: a plank on the reformer, the hands on the bar and the toes
 * on the carriage. The whole body goes back with the carriage and comes
 * forward over the hands, always in one line.
 */
const PLACE = { near: 0.225, far: 0.09 };
const FEET = -0.32;
const ANKLE_HEIGHT = BED + 0.08;
/** From the ankle to the shoulder, in one line. */
const LINE =
  LENGTH.thigh +
  LENGTH.shin +
  distance({ x: 0, y: 0 }, shoulderOf(backFrom({ x: 0, y: 0 }, [0, 0, 0])));
const ARM = (LENGTH.upperArm + LENGTH.forearm) * 0.99;

function at(t: number): Body {
  const carriage = mix(PLACE.near, PLACE.far, away(t));
  const ankle = { x: carriage + FEET, y: ANKLE_HEIGHT };
  const line = direction(ankle, reach(ankle, HANDS, LINE, ARM, 1).joint);
  const hip = step(ankle, line, LENGTH.thigh + LENGTH.shin);
  const spine = backFrom(hip, [line, line, line]);
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  return {
    spine,
    head: line + 3,
    armNear: armTo(shoulder, HANDS, -1),
    armFar: armTo(far, beyond(HANDS), -1),
    legNear: legBy(hip, line + 180, line + 180, -64),
    belly: 1,
    thigh: 0,
    carriage,
  };
}

export const LONG_STRETCH: Motion = {
  id: "long-stretch",
  ms: 6000,
  shown: 0.48,
  facing: 1,
  box: { left: -0.71, right: 0.72, top: 0.92, bottom: 0 },
  legsInFront: true,
  reformer: true,
  trail: [],
  at,
};
