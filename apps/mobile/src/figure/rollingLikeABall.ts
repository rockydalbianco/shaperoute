import { between, ease, mix, type Point, step } from "./geometry";
import {
  armTo,
  backFrom,
  backHalf,
  beyond,
  type Body,
  legBy,
  type Motion,
  shoulderOf,
} from "./motion";

/**
 * Rolling like a ball: curled up, the hands on the shins, rolling back to
 * the shoulders and up again to balance on the sitting bones, the feet off
 * the mat. The shape never changes: it only rolls, without slipping.
 */
const O = { x: 0, y: 0 };
const TUCK = { spine: [128, 92, 52], head: 30, thigh: 64, shin: -100, foot: -28 };
/** How far it leans when it balances, and at the shoulders. */
const LEAN = { up: 14, back: 116 };

function curl(lean: number, hip: Point): Body {
  const spine = backFrom(
    hip,
    TUCK.spine.map((turn) => turn + lean),
  );
  const leg = legBy(hip, TUCK.thigh + lean, TUCK.shin + lean, TUCK.foot + lean);
  const shoulder = shoulderOf(spine);
  const far = beyond(shoulder);
  const hold = step(between(leg.knee, leg.ankle, 0.62), TUCK.shin + 90 + lean, 0.03);
  return {
    spine,
    head: TUCK.head + lean,
    armNear: armTo(shoulder, hold, 1),
    armFar: armTo(far, beyond(hold), 1),
    legNear: leg,
    belly: 1,
    thigh: 0,
  };
}

/** The lowest point of the back at `lean`, from the hip, and where on the
 * back it is. */
function lowest(lean: number): { spot: number; at: Point } {
  const spine = backFrom(
    O,
    TUCK.spine.map((turn) => turn + lean),
  );
  let best = { spot: 0, at: { x: 0, y: Infinity } };
  for (let i = 0; i <= 120; i += 1) {
    const along = (i / 120) * 3;
    const part = Math.min(2, Math.floor(along));
    const middle = between(spine[part], spine[part + 1], along - part);
    const y = middle.y - backHalf(along / 3);
    if (y < best.at.y) {
      best = { spot: along / 10, at: { x: middle.x, y } };
    }
  }
  return best;
}

const STEPS = 84;
/** The hip's place for each lean: on the mat, and as far as it has rolled. */
const PLACES: readonly Point[] = Array.from({ length: STEPS + 1 }, (_, i) => {
  const { spot, at } = lowest(mix(LEAN.up, LEAN.back, i / STEPS));
  // What has rolled on the mat is what of the back has touched it.
  return { x: -spot - at.x, y: -at.y };
});

function hipAt(share: number): Point {
  const along = share * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(along));
  return between(PLACES[i], PLACES[i + 1], along - i);
}

/** Back in the first half, up in the second, a moment of balance between. */
function rolled(t: number): number {
  return t < 0.5 ? ease((t - 0.06) / 0.42) : 1 - ease((t - 0.5) / 0.42);
}

function at(t: number): Body {
  const share = rolled(t);
  return curl(mix(LEAN.up, LEAN.back, share), hipAt(share));
}

export const ROLLING_LIKE_A_BALL: Motion = {
  id: "rolling-like-a-ball",
  ms: 5000,
  shown: 0,
  facing: 1,
  box: { left: -0.56, right: 0.36, top: 0.5, bottom: -0.03 },
  legsInFront: false,
  mat: { left: -0.55, right: 0.35, top: 0, bottom: -0.024 },
  trail: [],
  at,
};
