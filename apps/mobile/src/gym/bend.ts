import type { Point } from "./moves";

/** The length of each bone, in the box's units. */
export const BONES = {
  upperArm: 12,
  forearm: 11,
  thigh: 15,
  shin: 15,
} as const;

/**
 * The joint between `from` and `to` with bones `a` and `b`, on the side
 * `side` of the line from `from` to `to` (+1 left of it on the screen, -1
 * right). Too far apart, the joint sits on the line.
 *
 * Apart from moves.ts so that the moves of their own (moveVariants.ts) can
 * use it while moves.ts picks them up, without the two loading each other.
 */
export function bend(
  from: Point,
  to: Point,
  a: number,
  b: number,
  side: 1 | -1,
): Point {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.hypot(dx, dy);
  if (d === 0) {
    return [from[0], from[1] + a];
  }
  if (d >= a + b) {
    const k = a / (a + b);
    return [from[0] + dx * k, from[1] + dy * k];
  }
  const along = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(a * a - along * along, 0));
  const ux = dx / d;
  const uy = dy / d;
  return [from[0] + ux * along + side * h * uy, from[1] + uy * along - side * h * ux];
}
