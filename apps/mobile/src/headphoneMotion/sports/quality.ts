import type { MotionSample } from "./sample";
import { durationS, HOLE_S, median } from "./signal";

/**
 * How good the flow of a recording is (TASK-627): the first thing the
 * trial has to say, before any number of a sport. A headphone out of the
 * ear, in a pocket or in a boot may stop sending, send in fits, or send
 * the same numbers over and over.
 */

/** Provisional (TASK-627): to be set on the user's recordings. */
export const QUALITY = {
  /** A recording shorter than this says nothing. */
  minS: 10,
  /** The headphones give about 25 samples a second: under this the flow
   * is not what they can give. */
  minRateHz: 15,
  /** With less than this share of the time covered, the flow is broken. */
  minCoverage: 0.8,
  /** Every number the same for this long is the sensor that stood still,
   * not the headphone: a real one always trembles a little… */
  frozenS: 1,
  /** …and more than this share of the time like that is a broken flow. */
  maxFrozenShare: 0.2,
  /** Gravity is 1 g long, give or take this… */
  gravitySlack: 0.1,
  /** …in at least this share of the samples. */
  minGravityShare: 0.9,
} as const;

export type FlowQuality = {
  samples: number;
  durationS: number;
  /** Samples a second while it flows (from the usual step between two),
   * holes left out. */
  rateHz: number;
  /** The share of the time the flow covers: 1 without holes. */
  coverage: number;
  holes: number;
  longestHoleS: number;
  /** Seconds from the start to the first hole; -1 without holes. */
  firstHoleAtS: number;
  /** Samples whose time does not go forward. */
  backSteps: number;
  /** Seconds with every number standing still. */
  frozenS: number;
  /** How many times the headphone iOS reads changed (left, right). */
  sideChanges: number;
  /** The share of the samples where gravity is about 1 g long. */
  gravityShare: number;
};

/** What a recording is good for. */
export type FlowVerdict = "empty" | "short" | "good" | "holes" | "broken";

/** What is wrong with a flow, worst first. */
export type FlowTrouble =
  "slow" | "uncovered" | "frozen" | "gravity" | "holes" | "sides" | "time";

const MOVING = [
  "rotX",
  "rotY",
  "rotZ",
  "accX",
  "accY",
  "accZ",
  "gravX",
  "gravY",
  "gravZ",
] as const;

export function flowQuality(samples: readonly MotionSample[]): FlowQuality {
  const seconds = durationS(samples);
  const steps: number[] = [];
  let holes = 0;
  let longestHoleS = 0;
  let firstHoleAtS = -1;
  let uncoveredS = 0;
  let backSteps = 0;
  let sideChanges = 0;
  let frozenS = 0;
  let stillFrom = 0;
  let gravityOk = 0;
  const still = (until: number) => {
    const lasted = samples[until].t - samples[stillFrom].t;
    if (lasted >= QUALITY.frozenS) {
      frozenS += lasted;
    }
  };
  samples.forEach((sample, index) => {
    const size = Math.hypot(sample.gravX, sample.gravY, sample.gravZ);
    if (Math.abs(size - 1) <= QUALITY.gravitySlack) {
      gravityOk += 1;
    }
    if (index === 0) {
      return;
    }
    const before = samples[index - 1];
    const step = sample.t - before.t;
    if (step <= 0) {
      backSteps += 1;
    } else if (step > HOLE_S) {
      holes += 1;
      longestHoleS = Math.max(longestHoleS, step);
      uncoveredS += step;
      if (firstHoleAtS < 0) {
        firstHoleAtS = before.t - samples[0].t;
      }
    } else {
      steps.push(step);
    }
    if (sample.side !== before.side) {
      sideChanges += 1;
    }
    // A hole ends a still stretch: what happened in it is not known.
    if (step > HOLE_S || MOVING.some((name) => sample[name] !== before[name])) {
      still(index - 1);
      stillFrom = index;
    }
  });
  if (samples.length > 0) {
    still(samples.length - 1);
  }
  const usual = median(steps);
  return {
    samples: samples.length,
    durationS: seconds,
    rateHz: usual > 0 ? 1 / usual : 0,
    coverage: seconds > 0 ? Math.max(0, 1 - uncoveredS / seconds) : 0,
    holes,
    longestHoleS,
    firstHoleAtS,
    backSteps,
    frozenS,
    sideChanges,
    gravityShare: samples.length > 0 ? gravityOk / samples.length : 0,
  };
}

/** What is wrong with the flow, worst first; nothing for a good one. */
export function flowTroubles(quality: FlowQuality): FlowTrouble[] {
  const troubles: FlowTrouble[] = [];
  if (quality.rateHz < QUALITY.minRateHz) {
    troubles.push("slow");
  }
  if (quality.coverage < QUALITY.minCoverage) {
    troubles.push("uncovered");
  }
  if (
    quality.durationS > 0 &&
    quality.frozenS / quality.durationS > QUALITY.maxFrozenShare
  ) {
    troubles.push("frozen");
  }
  if (quality.gravityShare < QUALITY.minGravityShare) {
    troubles.push("gravity");
  }
  if (quality.holes > 0) {
    troubles.push("holes");
  }
  if (quality.sideChanges > 0) {
    troubles.push("sides");
  }
  if (quality.backSteps > 0) {
    troubles.push("time");
  }
  return troubles;
}

const BREAKING: readonly FlowTrouble[] = ["slow", "uncovered", "frozen", "gravity"];

/**
 * The flow in a word: `good` to measure with, `holes` when it can still be
 * read but something is missing, `broken` when it cannot, `short` and
 * `empty` when there is too little to say.
 */
export function flowVerdict(quality: FlowQuality): FlowVerdict {
  if (quality.samples === 0) {
    return "empty";
  }
  if (quality.durationS < QUALITY.minS) {
    return "short";
  }
  const troubles = flowTroubles(quality);
  if (troubles.some((trouble) => BREAKING.includes(trouble))) {
    return "broken";
  }
  return troubles.length > 0 ? "holes" : "good";
}
