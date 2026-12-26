import { ease, mix, step } from "./geometry";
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
 * Leg press with band: lying, the band round the feet and its ends in the
 * hands, the elbows on the mat. The feet press away until the legs are long,
 * then the knees bend again; the back stays flat.
 */
const HIP = { x: 0, y: 0.052 };
const SPINE = backFrom(HIP, [180, 180, 180]);
const SHOULDER = shoulderOf(SPINE);
const HAND = { x: SHOULDER.x + 0.17, y: 0.15 };
const ARM = armTo(SHOULDER, HAND, -1);
const FAR = armTo(beyond(SHOULDER), beyond(HAND), -1);

function pressed(t: number): number {
  return t < 0.5 ? 1 - ease((t - 0.04) / 0.4) : ease((t - 0.52) / 0.36);
}

function at(t: number): Body {
  const share = pressed(t);
  const leg = legBy(HIP, mix(104, 46, share), mix(6, 43, share), mix(86, 122, share));
  return {
    spine: SPINE,
    head: 180,
    armNear: ARM,
    armFar: FAR,
    legNear: leg,
    belly: 0,
    thigh: mix(0.25, 1, share),
    // Round the soles, under the front of the foot.
    bands: [
      {
        from: ARM.hand,
        to: step(step(leg.ankle, leg.foot, 0.05), leg.foot - 90, 0.018),
      },
    ],
  };
}

export const LEG_PRESS_BAND: Motion = {
  id: "leg-press-band",
  ms: 5000,
  shown: 0.95,
  facing: 1,
  box: { left: -0.52, right: 0.42, top: 0.5, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.51, right: 0.41, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
