import { type ActivityMetrics, activityMetrics } from "./activity";
import { type BikeMetrics, bikeMetrics } from "./bike";
import { type GymMetrics, gymMetrics } from "./gym";
import { type PaddleMetrics, paddleMetrics } from "./paddle";
import { type ParaglideMetrics, paraglideMetrics } from "./paraglide";
import {
  type FlowQuality,
  flowQuality,
  type FlowVerdict,
  flowVerdict,
} from "./quality";
import { type RunMetrics, runMetrics } from "./run";
import type { MotionSample } from "./sample";
import { durationS, HOLE_S } from "./signal";
import { type SkiMetrics, skiMetrics } from "./ski";
import { type YogaMetrics, yogaMetrics } from "./yoga";

/** How steady the flow of a recording was. */
export type FlowMetrics = {
  samples: number;
  durationS: number;
  samplesASecond: number;
  holes: number;
  longestHoleS: number;
};

/**
 * Everything the sports' calculations say of one recording (TASK-627): to
 * set the thresholds, the numbers are read beside what the user really
 * did. A recording is of one sport, so only its own numbers mean
 * something: the others are there to see what a threshold lets through.
 */
export type SportReport = {
  flow: FlowMetrics;
  ski: SkiMetrics;
  run: RunMetrics;
  bike: BikeMetrics;
  gym: GymMetrics;
  yoga: YogaMetrics;
  paddle: PaddleMetrics;
  paraglide: ParaglideMetrics;
  /** How good the flow was, when the headphone moved, and the flow in a
   * word. */
  quality: FlowQuality;
  activity: ActivityMetrics;
  verdict: FlowVerdict;
};

/** The sports a recording can be read as, in the report's order. */
export const SPORTS = [
  "ski",
  "run",
  "bike",
  "gym",
  "yoga",
  "paddle",
  "paraglide",
] as const;

export type Sport = (typeof SPORTS)[number];

export type SportMetrics = {
  ski: SkiMetrics;
  run: RunMetrics;
  bike: BikeMetrics;
  gym: GymMetrics;
  yoga: YogaMetrics;
  paddle: PaddleMetrics;
  paraglide: ParaglideMetrics;
};

const METRICS: { [S in Sport]: (samples: readonly MotionSample[]) => SportMetrics[S] } =
  {
    ski: skiMetrics,
    run: runMetrics,
    bike: bikeMetrics,
    gym: gymMetrics,
    yoga: yogaMetrics,
    paddle: paddleMetrics,
    paraglide: paraglideMetrics,
  };

/** The numbers of one sport alone: what a screen that knows the sport
 * asks for. */
export function metricsOf<S extends Sport>(
  sport: S,
  samples: readonly MotionSample[],
): SportMetrics[S] {
  return METRICS[sport](samples);
}

export function flowMetrics(samples: readonly MotionSample[]): FlowMetrics {
  let holes = 0;
  let longestHoleS = 0;
  for (let index = 1; index < samples.length; index += 1) {
    const step = samples[index].t - samples[index - 1].t;
    if (step > HOLE_S) {
      holes += 1;
      longestHoleS = Math.max(longestHoleS, step);
    }
  }
  const seconds = durationS(samples);
  return {
    samples: samples.length,
    durationS: seconds,
    samplesASecond: seconds > 0 ? (samples.length - 1) / seconds : 0,
    holes,
    longestHoleS,
  };
}

export function sportReport(samples: readonly MotionSample[]): SportReport {
  const quality = flowQuality(samples);
  return {
    flow: flowMetrics(samples),
    ski: skiMetrics(samples),
    run: runMetrics(samples),
    bike: bikeMetrics(samples),
    gym: gymMetrics(samples),
    yoga: yogaMetrics(samples),
    paddle: paddleMetrics(samples),
    paraglide: paraglideMetrics(samples),
    quality,
    activity: activityMetrics(samples),
    verdict: flowVerdict(quality),
  };
}

/** Two decimals, with a point: a line for a log, not a text of the app. */
function rounded(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** The report as lines to print: `ski: turns 20, turnsLeft 10, …`, and
 * the flow in a word as `verdict: good`. */
export function reportLines(report: SportReport): string[] {
  return Object.entries(report).map(([sport, metrics]) => {
    if (typeof metrics === "string") {
      return `${sport}: ${metrics}`;
    }
    const numbers = Object.entries(metrics as Record<string, number>).map(
      ([name, value]) => `${name} ${rounded(value)}`,
    );
    return `${sport}: ${numbers.join(", ")}`;
  });
}
