import { between, mix } from "./geometry";
import { hundredAt } from "./hundred";
import { legBy, type Motion } from "./motion";

/**
 * Hundred with ring: the arms beat as in the Hundred while the ankles hold
 * the ring; breathing out they squeeze it. The two legs are seen apart.
 */
const HIP = { x: 0, y: 0.052 };
const LEGS = { turn: 44, open: 5, squeezed: 3 };

/** Squeezed through the second five beats. */
function squeezed(t: number): number {
  const u = Math.max(0, Math.min(1, t < 0.75 ? (t - 0.46) / 0.12 : (1.0 - t) / 0.1));
  return u * u * (3 - 2 * u);
}

export const HUNDRED_RING: Motion = {
  id: "hundred-ring",
  ms: 10000,
  shown: 0.725,
  facing: 1,
  box: { left: -0.5, right: 0.5, top: 0.5, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.49, right: 0.49, top: 0, bottom: -0.024 },
  trail: [],
  at: (t) => {
    const share = squeezed(t);
    const apart = mix(LEGS.open, LEGS.squeezed, share);
    const leg = (turn: number) => legBy(HIP, turn, turn - 2, turn - 10);
    const near = leg(LEGS.turn - apart);
    const far = leg(LEGS.turn + apart);
    return {
      ...hundredAt(t, near),
      legFar: far,
      thigh: 0.9 * share,
      ring: {
        at: between(near.ankle, far.ankle, 0.5),
        turn: LEGS.turn,
        wide: 0.098,
        tall: mix(0.046, 0.03, share),
      },
    };
  },
};
