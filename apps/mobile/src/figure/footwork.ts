import { ease, mix } from "./geometry";
import { armTo, backFrom, type Body, legTo, type Motion, shoulderOf } from "./motion";

/**
 * Footwork on the reformer: lying on the carriage, the balls of the feet on
 * the bar. The legs push the carriage away, never to a locked knee, and
 * bring it back more slowly than it went; the back stays flat.
 */

/** The bar the feet push, which does not move. */
export const BAR = { x: 0.49, y: 0.39 } as const;
/** The hip's place with the knees bent and with the legs long. */
export const CARRIAGE = { near: 0.235, far: -0.005 } as const;
/** The bed's top, and the top of what the head and the shoulders lie on. */
export const BED = 0.21;
export const REST_TOP = 0.232;
/** The hip above the floor: the bed and half the trunk. */
const HIP_HEIGHT = 0.262;
/** The ball of the foot on the bar, not its arch. */
const ANKLE = { x: BAR.x - 0.0675, y: BAR.y - 0.0175 };
const FOOT = 50;
/** Half the grip's thickness. */
export const GRIP = 0.025;

/** How far the carriage is pushed, 0 to 1. */
export function push(t: number): number {
  if (t < 0.52) {
    return ease((t - 0.08) / 0.34);
  }
  return 1 - ease((t - 0.52) / 0.42);
}

function at(t: number): Body {
  const pushed = push(t);
  const hip = { x: mix(CARRIAGE.near, CARRIAGE.far, pushed), y: HIP_HEIGHT };
  const spine = backFrom(hip, [180, 180, 180]);
  const shoulder = shoulderOf(spine);
  const arm = armTo(shoulder, { x: shoulder.x + 0.27, y: 0.242 }, 1);
  const beside = { x: hip.x + 0.008, y: hip.y + 0.006 };
  return {
    spine,
    head: 180,
    armNear: arm,
    armFar: arm,
    legNear: legTo(hip, ANKLE, FOOT, 1),
    legFar: legTo(beside, { x: ANKLE.x + 0.008, y: ANKLE.y + 0.006 }, FOOT, 1),
    belly: 0,
    // Pushing works more than coming back, and both more than waiting.
    thigh:
      t < 0.52
        ? 0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, pushed * 0.75))
        : 0.3 + 0.5 * pushed,
    carriage: hip.x,
  };
}

export const FOOTWORK: Motion = {
  id: "footwork",
  ms: 6000,
  shown: 0.3,
  facing: 1,
  box: { left: -0.71, right: 0.61, top: 0.58, bottom: 0 },
  legsInFront: true,
  reformer: true,
  trail: [],
  at,
};
