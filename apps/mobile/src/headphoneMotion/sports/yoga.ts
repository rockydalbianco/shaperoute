import type { MotionSample } from "./sample";
import { mean, rms, unwrapDeg } from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const YOGA = {
  /** «Still» is the head turning slower than this, in degrees a second. */
  stillDps: 5,
} as const;

export type YogaMetrics = {
  /** How far the head wanders from where it stays, in degrees (root mean
   * square of roll and pitch together). */
  swayDeg: number;
  /** How fast it turns, in degrees a second (root mean square). */
  rotationDps: number;
  /** The share of the time it is still, from 0 to 1. */
  stillShare: number;
};

/** How steady a held position is, from a headphone in the ear: numbers,
 * not a mark. */
export function yogaMetrics(samples: readonly MotionSample[]): YogaMetrics {
  if (samples.length === 0) {
    return { swayDeg: 0, rotationDps: 0, stillShare: 0 };
  }
  const off = (angles: number[]) => {
    const unwrapped = unwrapDeg(angles);
    const middle = mean(unwrapped);
    return rms(unwrapped.map((angle) => angle - middle));
  };
  const turning = samples.map((sample) =>
    Math.hypot(sample.rotX, sample.rotY, sample.rotZ),
  );
  return {
    swayDeg: Math.hypot(
      off(samples.map((sample) => sample.rollDeg)),
      off(samples.map((sample) => sample.pitchDeg)),
    ),
    rotationDps: rms(turning),
    stillShare:
      turning.filter((speed) => speed < YOGA.stillDps).length / turning.length,
  };
}
