import type { MotionSample } from "./sample";
import { HOLE_S, largest, movingMean } from "./signal";

/**
 * When the headphone moves and when it rests (TASK-627): a descent and
 * the lift after it, a set and the pause, a ride and the traffic light.
 */

/** Provisional (TASK-627): to be set on the user's recordings. */
export const ACTIVITY = {
  /** The movement is measured over this long (root mean square)… */
  windowS: 2,
  /** …and «moving» is turning at least this many degrees a second… */
  movingDps: 10,
  /** …or shaking at least this many g. */
  movingG: 0.05,
  /** A stretch of movement counts from this long… */
  minActiveS: 5,
  /** …and a rest shorter than this does not end it. */
  minRestS: 5,
} as const;

export type Stretch = {
  /** The first and the last sample of the stretch, and their times. */
  fromIndex: number;
  toIndex: number;
  fromS: number;
  toS: number;
};

/** The stretches in which the headphone moves, in order. A hole in the
 * flow ends one: what happened in it is not known. */
export function activeStretches(samples: readonly MotionSample[]): Stretch[] {
  const times = samples.map((sample) => sample.t);
  const turning = movingMean(
    samples.map((sample) => sample.rotX ** 2 + sample.rotY ** 2 + sample.rotZ ** 2),
    times,
    ACTIVITY.windowS,
  );
  const shaking = movingMean(
    samples.map((sample) => sample.accX ** 2 + sample.accY ** 2 + sample.accZ ** 2),
    times,
    ACTIVITY.windowS,
  );
  const moving = samples.map(
    (_, index) =>
      turning[index] >= ACTIVITY.movingDps ** 2 ||
      shaking[index] >= ACTIVITY.movingG ** 2,
  );
  const runs: Stretch[] = [];
  let from: number | null = null;
  const close = (to: number) => {
    if (from !== null) {
      runs.push({ fromIndex: from, toIndex: to, fromS: times[from], toS: times[to] });
      from = null;
    }
  };
  samples.forEach((_, index) => {
    if (index > 0 && times[index] - times[index - 1] > HOLE_S) {
      close(index - 1);
    }
    if (moving[index]) {
      from = from ?? index;
    } else {
      close(index - 1);
    }
  });
  if (samples.length > 0) {
    close(samples.length - 1);
  }
  // Short rests join what is around them, unless a hole lies between.
  const joined: Stretch[] = [];
  for (const run of runs) {
    const last = joined[joined.length - 1];
    const holeBetween =
      last !== undefined &&
      times
        .slice(last.toIndex, run.fromIndex)
        .some((time, index) => times[last.toIndex + index + 1] - time > HOLE_S);
    if (
      last !== undefined &&
      !holeBetween &&
      run.fromS - last.toS < ACTIVITY.minRestS
    ) {
      last.toIndex = run.toIndex;
      last.toS = run.toS;
    } else {
      joined.push({ ...run });
    }
  }
  return joined.filter((run) => run.toS - run.fromS >= ACTIVITY.minActiveS);
}

export type ActivityMetrics = {
  /** Seconds moving, and their share of the recording. */
  activeS: number;
  activeShare: number;
  /** How many stretches of movement, and the longest in seconds. */
  stretches: number;
  longestS: number;
};

export function activityMetrics(samples: readonly MotionSample[]): ActivityMetrics {
  const stretches = activeStretches(samples);
  const lengths = stretches.map((stretch) => stretch.toS - stretch.fromS);
  const activeS = lengths.reduce((sum, length) => sum + length, 0);
  const seconds = samples.length < 2 ? 0 : samples[samples.length - 1].t - samples[0].t;
  return {
    activeS,
    activeShare: seconds > 0 ? activeS / seconds : 0,
    stretches: stretches.length,
    longestS: largest(lengths),
  };
}
