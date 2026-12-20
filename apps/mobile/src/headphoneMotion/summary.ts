import type { HeadphoneSample } from "../../modules/headphone-motion";

/** Two samples further apart than this are a hole in the flow: at 25 a
 * second they are 0.04 s apart. */
export const GAP_S = 0.25;

/** A lean to one side counts from this many degrees off the middle. */
export const LEAN_DEG = 10;

/**
 * What a recording of the trial says (TASK-627): how steady the flow was,
 * and how far and how often the headphone leaned to each side. The middle
 * is the mean roll of the recording, because a headphone in a pocket or in
 * a ski boot lies as it lies.
 */
export type MotionSummary = {
  count: number;
  durationS: number;
  /** Samples a second over the whole recording, holes included. */
  rateHz: number;
  gaps: number;
  longestGapS: number;
  /** Degrees off the middle, both positive. */
  maxLeanLeftDeg: number;
  maxLeanRightDeg: number;
  /** Leans past LEAN_DEG, one for each change of side: a ski turn each. */
  leans: number;
  /** The strongest acceleration of the user, in g. */
  peakG: number;
  /** Which headphone iOS read, in the order they appeared. */
  sides: readonly HeadphoneSample["side"][];
};

const EMPTY: MotionSummary = {
  count: 0,
  durationS: 0,
  rateHz: 0,
  gaps: 0,
  longestGapS: 0,
  maxLeanLeftDeg: 0,
  maxLeanRightDeg: 0,
  leans: 0,
  peakG: 0,
  sides: [],
};

/** The rolls without the jump at ±180°: each step is the short way round. */
export function unwrappedRolls(samples: readonly HeadphoneSample[]): number[] {
  const rolls: number[] = [];
  samples.forEach((sample, index) => {
    if (index === 0) {
      rolls.push(sample.rollDeg);
      return;
    }
    const step = sample.rollDeg - samples[index - 1].rollDeg;
    const short = step - 360 * Math.round(step / 360);
    rolls.push(rolls[index - 1] + short);
  });
  return rolls;
}

export function summaryOf(samples: readonly HeadphoneSample[]): MotionSummary {
  if (samples.length === 0) {
    return EMPTY;
  }
  const durationS = samples[samples.length - 1].t - samples[0].t;
  let gaps = 0;
  let longestGapS = 0;
  let peakG = 0;
  const sides: HeadphoneSample["side"][] = [];
  samples.forEach((sample, index) => {
    if (index > 0) {
      const step = sample.t - samples[index - 1].t;
      if (step > GAP_S) {
        gaps += 1;
        longestGapS = Math.max(longestGapS, step);
      }
    }
    peakG = Math.max(peakG, Math.hypot(sample.accX, sample.accY, sample.accZ));
    if (!sides.includes(sample.side)) {
      sides.push(sample.side);
    }
  });
  const rolls = unwrappedRolls(samples);
  const middle = rolls.reduce((sum, roll) => sum + roll, 0) / rolls.length;
  let maxLeanLeftDeg = 0;
  let maxLeanRightDeg = 0;
  let leans = 0;
  let last: "left" | "right" | null = null;
  for (const roll of rolls) {
    const lean = roll - middle;
    maxLeanLeftDeg = Math.max(maxLeanLeftDeg, -lean);
    maxLeanRightDeg = Math.max(maxLeanRightDeg, lean);
    const side = lean >= LEAN_DEG ? "right" : lean <= -LEAN_DEG ? "left" : null;
    if (side !== null && side !== last) {
      leans += 1;
      last = side;
    }
  }
  return {
    count: samples.length,
    durationS,
    rateHz: durationS > 0 ? (samples.length - 1) / durationS : 0,
    gaps,
    longestGapS,
    maxLeanLeftDeg,
    maxLeanRightDeg,
    leans,
    peakG,
    sides,
  };
}
