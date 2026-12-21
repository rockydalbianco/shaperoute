import type { MotionSample } from "./sample";
import { detrended, peaks, unwrapDeg } from "./signal";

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
 * the body, and the head with it, twists to the paddle's side. A turn to
 * the left is a positive yaw: which stroke that is, to be checked on the
 * recordings.
 */
export function paddleMetrics(samples: readonly MotionSample[]): PaddleMetrics {
  const times = samples.map((sample) => sample.t);
  const twist = detrended(
    unwrapDeg(samples.map((sample) => sample.yawDeg)),
    times,
    PADDLE.driftWindowS,
  );
  const left = peaks(twist, times, PADDLE.minTwistDeg, PADDLE.minStrokeGapS);
  const right = peaks(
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
