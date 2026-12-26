import { rotationOf } from "./mount";
import { type Beats, beats } from "./rhythm";
import type { MotionSample } from "./sample";
import {
  detrended,
  durationS,
  largest,
  mean,
  movingMean,
  secondsWhere,
  unwrapDeg,
} from "./signal";
import { dot, mainAxis, minus, type Vec3 } from "./vectors";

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
  /** The pedals turn from this many times a minute to this many… */
  minCadenceRpm: 40,
  maxCadenceRpm: 130,
  /** …read over this long at a time… */
  cadenceWindowS: 8,
  /** …where the movement repeats at least this much (up to 1). */
  minCadenceStrength: 0.5,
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
  /** Turns of the pedals a minute, from a headphone that goes round with
   * the leg (in a shoe, in a sock, in a pocket on the thigh); 0 where
   * nothing repeats, as in the ear. */
  cadenceRpm: number;
  /** The share of the time the pedals turn, from 0 to 1. */
  pedallingShare: number;
};

/**
 * The pedalling, wherever the headphone lies on the leg: what repeats in
 * its rotation around the axis it turns around most, or in its
 * acceleration along the direction it shakes along most (a foot going
 * round feels more than a g of it), whichever repeats for longer.
 */
function pedalling(samples: readonly MotionSample[], times: readonly number[]): Beats {
  const options = {
    windowS: BIKE.cadenceWindowS,
    minPeriodS: 60 / BIKE.maxCadenceRpm,
    maxPeriodS: 60 / BIKE.minCadenceRpm,
    minStrength: BIKE.minCadenceStrength,
  };
  const along = (vectors: readonly Vec3[]): Beats => {
    const found = mainAxis(vectors);
    return found === null
      ? { perMinute: 0, share: 0 }
      : beats(
          vectors.map((vector) => dot(vector, found.axis)),
          times,
          options,
        );
  };
  const shakes = samples.map((sample): Vec3 => [sample.accX, sample.accY, sample.accZ]);
  const still: Vec3 = [
    mean(shakes.map((shake) => shake[0])),
    mean(shakes.map((shake) => shake[1])),
    mean(shakes.map((shake) => shake[2])),
  ];
  const turning = along(samples.map(rotationOf));
  const shaking = along(shakes.map((shake) => minus(shake, still)));
  return shaking.share > turning.share ? shaking : turning;
}

/**
 * A ride from the samples of a headphone. In the ear: the head low, out
 * of the saddle, the lean in the bends. The upright of the head is the
 * ride's own: the pitch it stays under nine tenths of the time. Which way
 * the pitch goes with the head down depends on the headphone: to be
 * checked on the recordings. On the leg instead (a shoe, a sock, a
 * pocket): the turns of the pedals.
 */
export function bikeMetrics(samples: readonly MotionSample[]): BikeMetrics {
  if (samples.length === 0) {
    return {
      lowS: 0,
      lowShare: 0,
      standingS: 0,
      maxLeanLeftDeg: 0,
      maxLeanRightDeg: 0,
      cadenceRpm: 0,
      pedallingShare: 0,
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

  const turns = pedalling(samples, times);
  const slowRolls = movingMean(rolls, times, BIKE.leanSmoothS);
  const middle = mean(slowRolls);
  const total = durationS(samples);
  return {
    lowS,
    lowShare: total > 0 ? lowS / total : 0,
    standingS,
    maxLeanLeftDeg: largest(slowRolls.map((roll) => middle - roll)),
    maxLeanRightDeg: largest(slowRolls.map((roll) => roll - middle)),
    cadenceRpm: turns.perMinute,
    pedallingShare: turns.share,
  };
}
