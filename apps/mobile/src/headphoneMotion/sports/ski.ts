import type { MotionSample } from "./sample";
import { durationS, leans, mean, movingMean, totalG, unwrapDeg } from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const SKI = {
  /** A turn counts from this many degrees off the middle. */
  turnLeanDeg: 10,
  /** The roll is smoothed over this long before it is read. */
  smoothS: 0.3,
  /** Under this many g the skier is in the air… */
  airG: 0.3,
  /** …if it lasts at least this long. */
  minAirS: 0.2,
} as const;

export type SkiMetrics = {
  turns: number;
  turnsLeft: number;
  turnsRight: number;
  turnsPerMin: number;
  /** Degrees off the middle, both positive. */
  maxLeanLeftDeg: number;
  maxLeanRightDeg: number;
  meanLeanLeftDeg: number;
  meanLeanRightDeg: number;
  /** 1 when left and right turns lean the same, 0 with turns on one side
   * only or none. */
  symmetry: number;
  /** The strongest load, in g. */
  peakG: number;
  jumps: number;
  airTimeS: number;
  longestAirS: number;
};

/**
 * A ski descent from the headphone's samples: the turns are the leans of
 * the roll to one side and the other, around the descent's own middle (in
 * a boot or in the ear the headphone lies as it lies); the jumps are the
 * moments the body weighs almost nothing. Which side is «left» depends on
 * how the headphone lies: to be checked on the recordings.
 */
export function skiMetrics(samples: readonly MotionSample[]): SkiMetrics {
  const times = samples.map((sample) => sample.t);
  const rolls = movingMean(
    unwrapDeg(samples.map((sample) => sample.rollDeg)),
    times,
    SKI.smoothS,
  );
  const middle = mean(rolls);
  const turns = leans(
    rolls.map((roll) => roll - middle),
    times,
    SKI.turnLeanDeg,
  );
  const left = turns.filter((turn) => turn.side === "left").map((turn) => turn.peak);
  const right = turns.filter((turn) => turn.side === "right").map((turn) => turn.peak);
  const meanLeft = mean(left);
  const meanRight = mean(right);
  const stronger = Math.max(meanLeft, meanRight);

  let jumps = 0;
  let airTimeS = 0;
  let longestAirS = 0;
  let peakG = 0;
  let airFrom: number | null = null;
  const land = (until: number) => {
    if (airFrom !== null && until - airFrom >= SKI.minAirS) {
      jumps += 1;
      airTimeS += until - airFrom;
      longestAirS = Math.max(longestAirS, until - airFrom);
    }
    airFrom = null;
  };
  samples.forEach((sample) => {
    const load = totalG(sample);
    peakG = Math.max(peakG, load);
    if (load < SKI.airG) {
      airFrom = airFrom ?? sample.t;
    } else {
      land(sample.t);
    }
  });
  if (samples.length > 0) {
    land(samples[samples.length - 1].t);
  }

  const minutes = durationS(samples) / 60;
  return {
    turns: turns.length,
    turnsLeft: left.length,
    turnsRight: right.length,
    turnsPerMin: minutes > 0 ? turns.length / minutes : 0,
    maxLeanLeftDeg: Math.max(0, ...left),
    maxLeanRightDeg: Math.max(0, ...right),
    meanLeanLeftDeg: meanLeft,
    meanLeanRightDeg: meanRight,
    symmetry: stronger > 0 ? Math.min(meanLeft, meanRight) / stronger : 0,
    peakG,
    jumps,
    airTimeS,
    longestAirS,
  };
}
