import { headingDeg } from "./mount";
import type { MotionSample } from "./sample";
import { detrended, peaks } from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const PADDLE = {
  /** A stroke turns the head at least this many degrees to its side… */
  minTwistDeg: 3,
  /** …and two on the same side are at least this far apart. */
  minStrokeGapS: 0.6,
  /** What turns slower than this is the boat changing course. */
  driftWindowS: 4,
} as const;

export type PaddleMetrics = {
  strokes: number;
  strokesLeft: number;
  strokesRight: number;
  /** Strokes a minute, both sides together; 0 with fewer than two. */
  strokesPerMin: number;
};

/**
 * Paddling (canoe, kayak, SUP) from a headphone in the ear: at each stroke
 * the body, and the head with it, twists to one side. The twist is the
 * turning around the vertical added up, so it is the same however the
 * headphone sits, and its sides are real: a twist to the left is a
 * «left». Whether the paddle is then on that side or on the other, to be
 * checked on the recordings.
 */
export function paddleMetrics(samples: readonly MotionSample[]): PaddleMetrics {
  const times = samples.map((sample) => sample.t);
  const twist = detrended(headingDeg(samples), times, PADDLE.driftWindowS);
  const right = peaks(twist, times, PADDLE.minTwistDeg, PADDLE.minStrokeGapS);
  const left = peaks(
    twist.map((value) => -value),
    times,
    PADDLE.minTwistDeg,
    PADDLE.minStrokeGapS,
  );
  const all = [...left, ...right].sort((one, other) => one.t - other.t);
  return {
    strokes: all.length,
    strokesLeft: left.length,
    strokesRight: right.length,
    strokesPerMin:
      all.length < 2 ? 0 : ((all.length - 1) / (all[all.length - 1].t - all[0].t)) * 60,
  };
}
