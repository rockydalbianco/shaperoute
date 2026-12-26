import { ease, mix } from "./geometry";
import { armTo, backFrom, beyond, type Body, type Motion, shoulderOf } from "./motion";
import { BAND_FOOT, BAND_LEG } from "./rollDownBand";

/**
 * Seated row: sitting tall with the band round the feet, the elbows go back
 * close to the ribs and the arms go forward again. The trunk does not move.
 */
const SPINE = backFrom({ x: 0, y: 0.052 }, [92, 91, 90]);
const SHOULDER = shoulderOf(SPINE);
/** The hands from the shoulder, the arms long and pulled. */
const HANDS = { long: { x: 0.272, y: -0.065 }, pulled: { x: 0.085, y: -0.125 } };

function pulled(t: number): number {
  return t < 0.5 ? 1 - ease((t - 0.04) / 0.4) : ease((t - 0.52) / 0.36);
}

function at(t: number): Body {
  const share = pulled(t);
  const hand = {
    x: SHOULDER.x + mix(HANDS.long.x, HANDS.pulled.x, share),
    y: SHOULDER.y + mix(HANDS.long.y, HANDS.pulled.y, share),
  };
  const armNear = armTo(SHOULDER, hand, -1);
  return {
    spine: SPINE,
    head: 90,
    armNear,
    armFar: armTo(beyond(SHOULDER), beyond(hand), -1),
    legNear: BAND_LEG,
    belly: 0,
    thigh: 0,
    back: mix(0.25, 1, share),
    bands: [{ from: BAND_FOOT, to: armNear.hand }],
  };
}

export const SEATED_ROW: Motion = {
  id: "seated-row",
  ms: 5000,
  shown: 0.95,
  facing: 1,
  box: { left: -0.2, right: 0.6, top: 0.58, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.19, right: 0.59, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
