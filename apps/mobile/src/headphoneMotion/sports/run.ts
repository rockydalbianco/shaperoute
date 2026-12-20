import type { MotionSample } from "./sample";
import { detrended, G_MPS2, mean, peaks, rms, verticalG } from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const RUN = {
  /** A step is a push upwards of at least this many g… */
  stepG: 0.3,
  /** …and two steps are at least this far apart (240 a minute). */
  minStepGapS: 0.25,
  /** What moves slower than this is not the stride. */
  driftWindowS: 2,
} as const;

export type RunMetrics = {
  steps: number;
  /** Steps a minute. */
  cadenceSpm: number;
  /** How far the head goes up and down at each step, in centimetres: an
   * estimate from the acceleration, as if the bounce were a clean wave. */
  verticalOscillationCm: number;
  /** 1 when the two feet push the same, less when one pushes harder; 0
   * with fewer than two steps. */
  symmetry: number;
};

/**
 * A run from the samples of a headphone in the ear: each step pushes the
 * head upwards once.
 */
export function runMetrics(samples: readonly MotionSample[]): RunMetrics {
  const times = samples.map((sample) => sample.t);
  const vertical = detrended(samples.map(verticalG), times, RUN.driftWindowS);
  const steps = peaks(vertical, times, RUN.stepG, RUN.minStepGapS);
  if (steps.length < 2) {
    return {
      steps: steps.length,
      cadenceSpm: 0,
      verticalOscillationCm: 0,
      symmetry: 0,
    };
  }
  const stepsASecond = (steps.length - 1) / (steps[steps.length - 1].t - steps[0].t);
  // A wave of acceleration A at f a second moves A / (2πf)² each way.
  const amplitudeMps2 = Math.SQRT2 * rms(vertical) * G_MPS2;
  const eachWayM = amplitudeMps2 / (2 * Math.PI * stepsASecond) ** 2;
  const one = mean(
    steps.filter((_, index) => index % 2 === 0).map((step) => step.value),
  );
  const other = mean(
    steps.filter((_, index) => index % 2 === 1).map((step) => step.value),
  );
  return {
    steps: steps.length,
    cadenceSpm: stepsASecond * 60,
    verticalOscillationCm: 2 * eachWayM * 100,
    symmetry: Math.min(one, other) / Math.max(one, other),
  };
}
