import type { MotionSample } from "./sample";
import {
  correlation,
  integrated,
  mean,
  median,
  movingMean,
  rms,
  slopes,
  unwrapDeg,
} from "./signal";
import { across, cross, dot, length, mainAxis, plus, unit, type Vec3 } from "./vectors";

/**
 * What a headphone says wherever it lies (TASK-627). In a ski boot, in a
 * pocket or in a shoe its own axes point anywhere, so its roll, pitch and
 * yaw mean nothing by themselves (and jump when it stands upright). Two
 * things it knows in its own axes are enough instead: gravity, which says
 * where down is, and how fast it turns around each axis. From them:
 *
 * - the turning around the vertical is the change of heading, and its
 *   sign is real: clockwise seen from above is to the right;
 * - the rest of the turning tilts it, mostly around one axis of its own
 *   (the length of the ski for a boot); the angle gravity makes around
 *   that axis is the lean;
 * - which way of the lean is «right» is told by the turning itself: on
 *   skis, on a bike and under a wing one leans to the side one turns to;
 * - and the lean's middle is the lean one has between two turns, when
 *   the heading stands still for a moment.
 *
 * On a slope the lean's axis points down the hill, so leaning around it
 * is in part a rotation around the vertical. That part is not a change of
 * heading: it goes with the speed of the lean, not with the lean, and is
 * taken out before the turning is read.
 */

const DEGREES = 180 / Math.PI;

/** Provisional (TASK-627): to be set on the user's recordings. */
export const MOUNT = {
  /** Tilting slower than this (root mean square, in degrees a second) is
   * no tilting: there is no axis to speak of. */
  minTiltDps: 3,
  /** Lean and turning are compared smoothed over this long… */
  sideSmoothS: 0.5,
  /** …they tell left from right when they go together at least this much
   * (a correlation, from 0 to 1)… */
  minSideMatch: 0.3,
  /** …and the turning is at least this many degrees a second (root mean
   * square). */
  minTurningDps: 3,
  /** «Between two turns» is the turning under this share of what it is
   * around that moment… */
  betweenShare: 0.2,
  /** …measured over this long… */
  aroundS: 6,
  /** …and the middle is read there with at least this many samples each
   * way (going right, going left). */
  minBetween: 5,
  /** The steepest slope the lean's axis is taken to point down: its
   * sine (0.6 is 37°). */
  maxSlope: 0.6,
} as const;

export function gravityOf(sample: MotionSample): Vec3 {
  return [sample.gravX, sample.gravY, sample.gravZ];
}

export function rotationOf(sample: MotionSample): Vec3 {
  return [sample.rotX, sample.rotY, sample.rotZ];
}

/** Degrees a second the headphone turns to the right seen from above
 * (clockwise): its rotation around the vertical. */
export function turnRateDps(sample: MotionSample): number {
  const down = unit(gravityOf(sample));
  return down === null ? 0 : dot(rotationOf(sample), down);
}

/** The rotation that tilts the headphone, in degrees a second along its
 * own axes: what is left without the turning around the vertical. */
export function tiltRate(sample: MotionSample): Vec3 {
  const down = unit(gravityOf(sample));
  return down === null ? rotationOf(sample) : across(rotationOf(sample), down);
}

/** The heading in degrees to the right of where it started: the turning
 * added up. It drifts slowly, as every heading without a compass. */
export function headingDeg(samples: readonly MotionSample[]): number[] {
  return integrated(
    samples.map(turnRateDps),
    samples.map((sample) => sample.t),
  );
}

/** How far the headphone is tilted from where it mostly stays, in degrees
 * (never negative), whichever way. */
export function tiltFromMiddleDeg(samples: readonly MotionSample[]): number[] {
  const downs = samples.map((sample) => unit(gravityOf(sample)));
  let sum: Vec3 = [0, 0, 0];
  for (const down of downs) {
    if (down !== null) {
      sum = plus(sum, down);
    }
  }
  const middle = unit(sum);
  return downs.map((down) =>
    down === null || middle === null
      ? 0
      : Math.acos(Math.min(1, Math.max(-1, dot(down, middle)))) * DEGREES,
  );
}

export type TiltAxis = {
  /** Along the headphone's own axes, one long. */
  axis: Vec3;
  /** How much of the tilting is around it, from a third to 1. */
  share: number;
};

/** The axis of its own the headphone tilts around most; null when it
 * hardly tilts at all. */
export function tiltAxis(samples: readonly MotionSample[]): TiltAxis | null {
  const rates = samples.map(tiltRate);
  if (rms(rates.map(length)) < MOUNT.minTiltDps) {
    return null;
  }
  return mainAxis(rates);
}

/**
 * The angle of the headphone around `axis`, in degrees, around its own
 * middle (the direction gravity mostly has across the axis). Positive is
 * the headphone turned the right-hand way around the axis.
 */
export function leanAboutDeg(samples: readonly MotionSample[], axis: Vec3): number[] {
  const seen = samples.map((sample) => unit(across(gravityOf(sample), axis)));
  let sum: Vec3 = [0, 0, 0];
  for (const one of seen) {
    if (one !== null) {
      sum = plus(sum, one);
    }
  }
  const middle = unit(sum);
  if (middle === null) {
    return samples.map(() => 0);
  }
  let last = 0;
  const angles = seen.map((one) => {
    if (one !== null) {
      // The headphone turning one way sees gravity turn the other way.
      last = -Math.atan2(dot(axis, cross(middle, one)), dot(middle, one)) * DEGREES;
    }
    return last;
  });
  const whole = unwrapDeg(angles);
  const offset = mean(whole);
  return whole.map((angle) => angle - offset);
}

export type LeanSeries = {
  /** Degrees off the middle for each sample, positive to the right when
   * `sidesKnown`. */
  deg: number[];
  /** Degrees a second each sample turns to the right, without the part
   * that is the leaning itself. */
  turnDps: number[];
  /** How much of the tilting is around the lean's axis, from a third to
   * 1: low when the headphone tumbles every way. */
  axisShare: number;
  /** True when the turning told which way is right; false when it did
   * not (no turning, as tilting a boot by hand), and left and right may
   * be swapped. */
  sidesKnown: boolean;
  /** How far the middle read between the turns is from the plain mean of
   * the lean, in degrees towards the right; 0 when it was not read. */
  middleShiftDeg: number;
};

/**
 * The lean of whatever carries the headphone, wherever the headphone
 * lies in it: the angle around the axis it tilts around most, signed by
 * the turning. Null when it hardly tilts.
 */
export function leanSeries(samples: readonly MotionSample[]): LeanSeries | null {
  const found = tiltAxis(samples);
  if (found === null) {
    return null;
  }
  const times = samples.map((sample) => sample.t);
  const lean = leanAboutDeg(samples, found.axis);
  const smooth = movingMean(lean, times, MOUNT.sideSmoothS);
  const leaning = slopes(smooth, times);
  const around = samples.map(turnRateDps);
  const smoothAround = movingMean(around, times, MOUNT.sideSmoothS);
  let both = 0;
  let squares = 0;
  leaning.forEach((speed, index) => {
    both += smoothAround[index] * speed;
    squares += speed * speed;
  });
  const slope =
    squares > 0
      ? Math.min(MOUNT.maxSlope, Math.max(-MOUNT.maxSlope, both / squares))
      : 0;
  const turning = smoothAround.map((rate, index) => rate - slope * leaning[index]);
  const match = correlation(smooth, turning);
  const sidesKnown =
    Math.abs(match) >= MOUNT.minSideMatch && rms(turning) >= MOUNT.minTurningDps;
  const way = sidesKnown && match < 0 ? -1 : 1;
  // The middle so far is the mean: with turns deeper on one side it sits
  // towards that side. Where the turning says so, the lean between two
  // turns is the real one: read going one way and going the other, which
  // weigh the same however many samples each has.
  let middle = 0;
  if (sidesKnown) {
    const local = movingMean(
      turning.map((rate) => rate * rate),
      times,
      MOUNT.aroundS,
    ).map(Math.sqrt);
    const going: [number[], number[]] = [[], []];
    smooth.forEach((angle, index) => {
      if (
        local[index] >= MOUNT.minTurningDps &&
        Math.abs(turning[index]) <= MOUNT.betweenShare * local[index]
      ) {
        going[leaning[index] >= 0 ? 0 : 1].push(angle);
      }
    });
    if (going[0].length >= MOUNT.minBetween && going[1].length >= MOUNT.minBetween) {
      middle = (median(going[0]) + median(going[1])) / 2;
    }
  }
  return {
    deg: lean.map((angle) => way * (angle - middle)),
    turnDps: around.map((rate, index) => rate - slope * leaning[index]),
    axisShare: found.share,
    sidesKnown,
    middleShiftDeg: way * middle,
  };
}
