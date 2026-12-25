import { type Part, partsOf } from "./figureParts";
import { type Move, MOVE_BOX, type Point } from "./moves";

/** The edges of what a move draws, in the box's units. */
export type Bounds = { left: number; top: number; right: number; bottom: number };

/** How far a part reaches from each of its points, across and down. */
function reachOf(part: Part): readonly [number, number] {
  if (part.kind === "stroke") {
    return [part.width / 2, part.width / 2];
  }
  if (part.kind === "disc") {
    return [part.radius, part.radius];
  }
  if (part.angle === 0) {
    return [part.width / 2, part.height / 2];
  }
  // Turned: no further than half its diagonal.
  const most = Math.hypot(part.width, part.height) / 2;
  return [most, most];
}

function pointsOf(part: Part): readonly Point[] {
  return part.kind === "stroke" ? [...part.from, ...part.to] : part.at;
}

/**
 * All that a move draws through its poses (the figure, its load, the bench
 * or the machine), as one rectangle (TASK-636): a figure stands on the
 * floor of its box, so one lying on a bench fills only the bottom of it.
 * The whole box for a move that draws nothing.
 */
export function figureBounds(move: Move): Bounds {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const part of partsOf(move)) {
    const [across, down] = reachOf(part);
    for (const [x, y] of pointsOf(part)) {
      left = Math.min(left, x - across);
      right = Math.max(right, x + across);
      top = Math.min(top, y - down);
      bottom = Math.max(bottom, y + down);
    }
  }
  if (!(left <= right && top <= bottom)) {
    return { left: 0, top: 0, right: MOVE_BOX, bottom: MOVE_BOX };
  }
  return { left, top, right, bottom };
}

/**
 * How far to move a figure drawn in a square of `size` so that what it
 * draws, not its box, is in the middle of the square: [across, down].
 */
export function centreShift(move: Move, size: number): readonly [number, number] {
  const { left, top, right, bottom } = figureBounds(move);
  const scale = size / MOVE_BOX;
  return [
    (MOVE_BOX / 2 - (left + right) / 2) * scale,
    (MOVE_BOX / 2 - (top + bottom) / 2) * scale,
  ];
}
