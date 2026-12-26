import { gravityOf, turnRateDps } from "../sports/mount";
import type { MotionSample } from "../sports/sample";
import { totalG } from "../sports/signal";
import { dot, unit } from "../sports/vectors";

/** What the screen says while it records. */
export type LiveNumbers = {
  count: number;
  /** Seconds since the first sample. */
  elapsedS: number;
  /** Samples in the last second: about 25 when the flow is good. */
  lastSecond: number;
  /** Degrees the headphone is tilted from how it lay at the first
   * sample, whichever way: tilt it by a known angle and read it here. */
  tiltDeg: number;
  /** Degrees a second it turns to the right seen from above, over the
   * last half second (negative to the left). */
  turnDps: number;
  /** What it feels now, in g: 1 at rest. */
  loadG: number;
  side: MotionSample["side"];
};

/** How many of the last samples are looked at: two seconds of a good
 * flow. The whole recording is not walked through five times a second. */
const TAIL = 50;

/**
 * The numbers to show while recording (TASK-627): from gravity and the
 * turning alone, so they are right however the headphone lies. Null
 * before the first sample.
 */
export function liveNumbers(samples: readonly MotionSample[]): LiveNumbers | null {
  if (samples.length === 0) {
    return null;
  }
  const first = samples[0];
  const last = samples[samples.length - 1];
  const tail = samples.slice(-TAIL);
  const recent = tail.filter((sample) => sample.t > last.t - 0.5);
  const start = unit(gravityOf(first));
  const now = unit(gravityOf(last));
  return {
    count: samples.length,
    elapsedS: last.t - first.t,
    lastSecond: tail.filter((sample) => sample.t > last.t - 1).length,
    tiltDeg:
      start === null || now === null
        ? 0
        : (Math.acos(Math.min(1, Math.max(-1, dot(start, now)))) * 180) / Math.PI,
    turnDps:
      recent.reduce((sum, sample) => sum + turnRateDps(sample), 0) / recent.length,
    loadG: totalG(last),
    side: last.side,
  };
}
