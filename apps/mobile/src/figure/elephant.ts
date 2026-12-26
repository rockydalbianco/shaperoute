import { BAR, BED, GRIP } from "./footwork";
import { direction, ease, mix, type Point, reach } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  legTo,
  LENGTH,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Elephant: standing on the carriage with the heels down and the hands on
 * the bar, the hips high and the back round. The legs push the carriage
 * back, the belly brings it in; the knees and the elbows stay long, and the
 * head hangs in front of the arms, never behind them.
 */
/** Where the hands lie on the bar. */
export const HANDS: Point = { x: BAR.x - 0.02, y: BAR.y + GRIP + 0.012 };
/** The carriage near and pushed away. */
const PLACE = { near: 0.235, far: 0.1 };
/** The feet, from the carriage's own point. */
const FEET = -0.3;
const LEG = (LENGTH.thigh + LENGTH.shin) * 0.996;
/** From the hip to the hands, by the round back and the long arms. */
const UPPER = 0.538;
/** How the three parts of the back bend from the way to the hands. */
const ROUND = [21, 0, -25] as const;

/** Away breathing in, near breathing out. */
export function away(t: number): number {
  return t < 0.5 ? ease((t - 0.03) / 0.42) : 1 - ease((t - 0.53) / 0.42);
}

function at(t: number): Body {
  const carriage = mix(PLACE.near, PLACE.far, away(t));
  const ankle = { x: carriage + FEET, y: BED + 0.022 };
  const hip = reach(ankle, HANDS, LEG, UPPER, 1).joint;
  const turn = direction(hip, HANDS);
  const spine = backFrom(
    hip,
    ROUND.map((bend) => turn + bend),
  );
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  return {
    spine,
    head: turn - 58,
    armNear: armTo(shoulder, HANDS, 1),
    armFar: armTo(far, beyond(HANDS), 1),
    legNear: legTo(hip, ankle, -2, 1),
    // The belly brings the carriage in: it lets go once it is there.
    belly: 0.2 + 0.8 * ease((t - 0.44) / 0.12) - 0.8 * ease((t - 0.86) / 0.14),
    thigh: 0,
    carriage,
  };
}

export const ELEPHANT: Motion = {
  id: "elephant",
  ms: 6000,
  shown: 0.7,
  facing: 1,
  box: { left: -0.71, right: 0.61, top: 0.82, bottom: 0 },
  legsInFront: true,
  reformer: true,
  trail: [],
  at,
};
