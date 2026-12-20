import type { MotionSample } from "./sample";
import {
  detrended,
  durationS,
  mean,
  movingMean,
  secondsWhere,
  unwrapDeg,
} from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const BIKE = {
  /** «Low» is the head at least this many degrees under its upright. */
  lowDeg: 15,
  /** Out of the saddle the head rocks at least this much from side to
   * side (root mean square, in degrees)… */
  swayDeg: 4,
  /** …measured over this long. */
  swayWindowS: 2,
  /** The lean in a bend is read on the roll smoothed over this long. */
  leanSmoothS: 2,
} as const;

export type BikeMetrics = {
  /** Seconds with the head low (on the drops, tucked), and their share. */
  lowS: number;
  lowShare: number;
  /** Seconds rocking from side to side: out of the saddle. */
  standingS: number;
  /** Degrees off the middle in the bends, both positive. */
  maxLeanLeftDeg: number;
  maxLeanRightDeg: number;
};

/**
 * A ride from the samples of a headphone in the ear. The upright of the
 * head is the ride's own: the pitch it stays under nine tenths of the
 * time. Which way the pitch goes with the head down depends on the
 * headphone: to be checked on the recordings.
 */
export function bikeMetrics(samples: readonly MotionSample[]): BikeMetrics {
  if (samples.length === 0) {
    return {
      lowS: 0,
      lowShare: 0,
      standingS: 0,
      maxLeanLeftDeg: 0,
      maxLeanRightDeg: 0,
    };
  }
  const times = samples.map((sample) => sample.t);
  const pitches = movingMean(
    unwrapDeg(samples.map((sample) => sample.pitchDeg)),
    times,
    BIKE.leanSmoothS,
  );
  const sorted = [...pitches].sort((one, other) => one - other);
  const upright = sorted[Math.floor((sorted.length - 1) * 0.9)];
  const lowS = secondsWhere(times, (index) => upright - pitches[index] >= BIKE.lowDeg);

  const rolls = unwrapDeg(samples.map((sample) => sample.rollDeg));
  const rocking = detrended(rolls, times, BIKE.swayWindowS);
  const sway = movingMean(
    rocking.map((value) => value * value),
    times,
    BIKE.swayWindowS,
  ).map(Math.sqrt);
  const standingS = secondsWhere(times, (index) => sway[index] >= BIKE.swayDeg);

  const slowRolls = movingMean(rolls, times, BIKE.leanSmoothS);
  const middle = mean(slowRolls);
  const total = durationS(samples);
  return {
    lowS,
    lowShare: total > 0 ? lowS / total : 0,
    standingS,
    maxLeanLeftDeg: Math.max(0, ...slowRolls.map((roll) => middle - roll)),
    maxLeanRightDeg: Math.max(0, ...slowRolls.map((roll) => roll - middle)),
  };
}
