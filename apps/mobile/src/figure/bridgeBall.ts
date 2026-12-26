import { kneesApart, squeeze } from "./bridgeRing";
import { mix } from "./geometry";
import type { Motion } from "./motion";
import { bridge, BRIDGE_UP } from "./shoulderBridge";

/**
 * Bridge with ball: the hips stay high while the knees squeeze the small
 * ball between them and let it open, seen a little from the feet.
 */
const HALF = { open: 0.066, squeezed: 0.036 };

export const BRIDGE_BALL: Motion = {
  id: "bridge-ball",
  ms: 5000,
  shown: 0.92,
  facing: 1,
  box: { left: -0.52, right: 0.36, top: 0.38, bottom: -0.03 },
  legsInFront: true,
  mat: { left: -0.51, right: 0.35, top: 0, bottom: -0.024 },
  trail: [],
  at: (t) => {
    const share = squeeze(t);
    const body = bridge(BRIDGE_UP, mix(0.25, 1, share));
    const half = mix(HALF.open, HALF.squeezed, share);
    const { near, far, middle } = kneesApart(body.spine[0], half);
    return {
      ...body,
      legNear: near,
      legFar: far,
      // Squeezed, it is thinner between the knees and taller.
      ball: {
        at: { x: middle.x, y: middle.y + 0.016 },
        turn: 0,
        wide: mix(0.066, 0.05, share),
        tall: mix(0.066, 0.076, share),
      },
    };
  },
};
