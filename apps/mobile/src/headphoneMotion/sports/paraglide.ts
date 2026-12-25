import { turnRateDps } from "./mount";
import type { MotionSample } from "./sample";
import { integrated, largest, movingMean, totalG } from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const PARAGLIDE = {
  /** The heading and the load are smoothed over this long: the pilot
   * looks around, the wing does not. */
  smoothS: 2,
  /** A turn ends when the heading comes back this many degrees… */
  reverseDeg: 20,
  /** …and counts from this many degrees. */
  minTurnDeg: 90,
  /** Turning slower than this many degrees a second is the heading
   * drifting (there is no compass in a headphone), not the wing. */
  minRateDps: 2,
  /** A circle counts this many degrees short of the whole 360: the
   * heading added up loses a little at the two ends of a turn. */
  circleSlackDeg: 15,
} as const;

export type ParaglideMetrics = {
  /** Degrees turned to each side, in turns of at least `minTurnDeg`. */
  turnedLeftDeg: number;
  turnedRightDeg: number;
  /** Whole circles, each within one turn. */
  circlesLeft: number;
  circlesRight: number;
  /** The strongest load held for `smoothS`, in g. */
  peakG: number;
  /** The bank that load means in a steady turn, in degrees. */
  maxBankDeg: number;
};

/**
 * A flight from a headphone in the ear: the turns from the turning around
 * the vertical added up (so left is left however the headphone sits), the
 * load from the accelerations. In a steady turn the load is
 * 1 / cos(bank), wherever the headphone points.
 */
export function paraglideMetrics(samples: readonly MotionSample[]): ParaglideMetrics {
  const times = samples.map((sample) => sample.t);
  // To the left positive, as the turns below count it.
  const heading = integrated(
    movingMean(samples.map(turnRateDps), times, PARAGLIDE.smoothS).map((rate) =>
      Math.abs(rate) < PARAGLIDE.minRateDps ? 0 : -rate,
    ),
    times,
  );
  let turnedLeftDeg = 0;
  let turnedRightDeg = 0;
  let circlesLeft = 0;
  let circlesRight = 0;
  const close = (degrees: number) => {
    const size = Math.abs(degrees);
    if (size < PARAGLIDE.minTurnDeg) {
      return;
    }
    if (degrees > 0) {
      turnedLeftDeg += size;
      circlesLeft += Math.floor((size + PARAGLIDE.circleSlackDeg) / 360);
    } else {
      turnedRightDeg += size;
      circlesRight += Math.floor((size + PARAGLIDE.circleSlackDeg) / 360);
    }
  };
  // A turn runs from one end of the heading to the other: it ends where
  // the heading has come back `reverseDeg` from its furthest point.
  let from = heading[0] ?? 0;
  let furthest = from;
  let way = 0;
  for (const now of heading) {
    if (way === 0) {
      if (Math.abs(now - from) >= PARAGLIDE.reverseDeg) {
        way = Math.sign(now - from);
        furthest = now;
      }
      continue;
    }
    if ((now - furthest) * way > 0) {
      furthest = now;
    } else if ((furthest - now) * way >= PARAGLIDE.reverseDeg) {
      close(furthest - from);
      from = furthest;
      way = -way;
      furthest = now;
    }
  }
  if (way !== 0) {
    close(furthest - from);
  }
  const peakG = largest(movingMean(samples.map(totalG), times, PARAGLIDE.smoothS));
  return {
    turnedLeftDeg,
    turnedRightDeg,
    circlesLeft,
    circlesRight,
    peakG,
    maxBankDeg: peakG > 1 ? (Math.acos(1 / peakG) * 180) / Math.PI : 0,
  };
}
