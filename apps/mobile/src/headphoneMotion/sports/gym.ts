import type { MotionSample } from "./sample";
import {
  detrended,
  G_MPS2,
  integrated,
  largest,
  mean,
  peaks,
  verticalG,
} from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const GYM = {
  /** A repetition lifts the head at least this fast, in metres a second… */
  minSpeedMps: 0.15,
  /** …and two are at least this far apart. */
  minRepGapS: 0.6,
  /** The speed found by adding up the acceleration drifts: what moves
   * slower than this is taken away. */
  driftWindowS: 6,
} as const;

export type GymMetrics = {
  reps: number;
  /** Seconds from one repetition to the next; 0 with fewer than two. */
  secondsPerRep: number;
  /** The top speed upwards of the repetitions, in metres a second. */
  meanPeakSpeedMps: number;
  bestPeakSpeedMps: number;
  /** How much slower the last repetition was than the best: 0.2 is a
   * fifth slower. 0 with fewer than two. */
  speedLoss: number;
};

/**
 * A set of an exercise where the head goes up and down with the body
 * (squat, pull-up, lunge, push-up), from a headphone in the ear: each
 * repetition is one push upwards. Walking between sets would count too:
 * the caller gives the samples of the set alone.
 */
export function gymMetrics(samples: readonly MotionSample[]): GymMetrics {
  const times = samples.map((sample) => sample.t);
  const speed = detrended(
    integrated(
      samples.map((sample) => verticalG(sample) * G_MPS2),
      times,
    ),
    times,
    GYM.driftWindowS,
  );
  const reps = peaks(speed, times, GYM.minSpeedMps, GYM.minRepGapS);
  if (reps.length === 0) {
    return {
      reps: 0,
      secondsPerRep: 0,
      meanPeakSpeedMps: 0,
      bestPeakSpeedMps: 0,
      speedLoss: 0,
    };
  }
  const speeds = reps.map((rep) => rep.value);
  const best = largest(speeds, speeds[0]);
  return {
    reps: reps.length,
    secondsPerRep:
      reps.length < 2 ? 0 : (reps[reps.length - 1].t - reps[0].t) / (reps.length - 1),
    meanPeakSpeedMps: mean(speeds),
    bestPeakSpeedMps: best,
    speedLoss: reps.length < 2 ? 0 : 1 - speeds[speeds.length - 1] / best,
  };
}
