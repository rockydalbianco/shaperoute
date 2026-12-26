import { between, ease, mix, type Point } from "./geometry";
import {
  armTo,
  backFrom,
  beyond,
  type Body,
  legBy,
  type Leg,
  type Motion,
  shoulderOf,
  trailOf,
} from "./motion";

/**
 * Single leg stretch: the shoulders off the mat, one knee held to the chest
 * while the other leg goes long and low; then they change, twice in a cycle.
 * The trunk stays where it is.
 */
const HIP = { x: 0, y: 0.052 };
const SPINE = backFrom(HIP, [178, 162, 134]);
const SHOULDER = shoulderOf(SPINE);

/** How bent the near leg is, 0 to 1: held, changed, held, changed. */
function bent(t: number): number {
  return t < 0.5 ? 1 - ease((t - 0.06) / 0.36) : ease((t - 0.56) / 0.36);
}

function leg(hip: Point, share: number): Leg {
  return legBy(hip, mix(28, 118, share), mix(28, -8, share), mix(18, -26, share));
}

/** Where the hands hold a leg: on the shin, under the knee. */
function hold(one: Leg): Point {
  const p = between(one.knee, one.ankle, 0.42);
  return { x: p.x, y: p.y + 0.028 };
}

function at(t: number): Body {
  const share = bent(t);
  const near = leg(HIP, share);
  const far = leg(beyond(HIP), 1 - share);
  // The hands go from the leg that leaves to the one that comes.
  const hand = between(
    hold(leg(HIP, 1)),
    { x: 0.02, y: 0.29 },
    4 * share * (1 - share),
  );
  return {
    spine: SPINE,
    head: 114,
    armNear: armTo(SHOULDER, hand, -1),
    armFar: armTo(beyond(SHOULDER), { x: hand.x + 0.05, y: hand.y + 0.004 }, -1),
    legNear: near,
    legFar: far,
    belly: 1,
    thigh: 0,
  };
}

export const SINGLE_LEG_STRETCH: Motion = {
  id: "single-leg-stretch",
  ms: 5000,
  shown: 0.48,
  facing: 1,
  box: { left: -0.46, right: 0.56, top: 0.46, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.45, right: 0.55, top: 0, bottom: -0.024 },
  trail: trailOf((t) => at(t).legNear.ankle, 0, 0.5),
  at,
};
