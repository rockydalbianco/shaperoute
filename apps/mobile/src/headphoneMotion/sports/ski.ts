import { activityMetrics } from "./activity";
import { leanSeries, turnRateDps } from "./mount";
import type { MotionSample } from "./sample";
import {
  durationS,
  HOLE_S,
  largest,
  type Lean,
  leans,
  mean,
  movingMean,
  spread,
  totalG,
} from "./signal";

/** Provisional (TASK-627): to be set on the user's recordings. */
export const SKI = {
  /** A turn counts from this many degrees off the middle. */
  turnLeanDeg: 10,
  /** The lean and the load are smoothed over this long before they are
   * read. */
  smoothS: 0.3,
  /** Read from the heading, a turn counts from this many degrees a
   * second… */
  turnRateDps: 10,
  /** …of the turning smoothed over this long. */
  turnSmoothS: 0.5,
  /** Under this many g the skier is in the air… */
  airG: 0.3,
  /** …if it lasts at least this long. */
  minAirS: 0.2,
} as const;

export type SkiMetrics = {
  /** The turns read from the lean: what a headphone in a boot or in a
   * pocket leans with. */
  turns: number;
  turnsLeft: number;
  turnsRight: number;
  /** Turns a minute of movement: the rests (a lift, a stop) do not count. */
  turnsPerMin: number;
  /** Degrees off the middle, both positive. */
  maxLeanLeftDeg: number;
  maxLeanRightDeg: number;
  meanLeanLeftDeg: number;
  meanLeanRightDeg: number;
  /** 1 when left and right turns lean the same, 0 with turns on one side
   * only or none. */
  symmetry: number;
  /** 1 when the turning told which lean is to the right, 0 when left and
   * right may be swapped (see `leanSeries`). */
  sidesKnown: number;
  /** How much of the tilting is around the lean's axis, from a third to
   * 1; 0 without tilting. */
  axisShare: number;
  /** Seconds from a turn to the next; 0 with fewer than two. */
  secondsPerTurn: number;
  /** How even those seconds are: 1 all the same, 0 all over the place or
   * fewer than three turns. */
  rhythm: number;
  /** How fast the lean goes from a side to the other, in degrees a second
   * (the mean of the fastest moment of each change); 0 with fewer than
   * two turns. */
  edgeChangeDps: number;
  /** The turns read from the heading instead: what a headphone in the ear
   * turns with, the head staying level. */
  headingTurns: number;
  headingTurnsLeft: number;
  headingTurnsRight: number;
  /** Degrees of heading of one of those turns, in the mean. */
  meanTurnDeg: number;
  /** The strongest load, in g, and the mean of the strongest of each
   * turn (of the lean's turns, or of the heading's without them). */
  peakG: number;
  meanTurnG: number;
  jumps: number;
  airTimeS: number;
  longestAirS: number;
};

/** The largest of `values` between the middle to the turn before and the
 * middle to the turn after (as far each side at the two ends). */
function topsAround(turns: readonly Lean[], values: readonly number[]): number[] {
  return turns.map((turn, index) => {
    const before = turns[index - 1];
    const after = turns[index + 1];
    const halfBefore =
      before !== undefined
        ? (turn.index - before.index) / 2
        : after !== undefined
          ? (after.index - turn.index) / 2
          : 25;
    const halfAfter = after !== undefined ? (after.index - turn.index) / 2 : halfBefore;
    const from = Math.max(0, Math.floor(turn.index - halfBefore));
    const to = Math.min(values.length - 1, Math.ceil(turn.index + halfAfter));
    let top = 0;
    for (let at = from; at <= to; at += 1) {
      top = Math.max(top, values[at]);
    }
    return top;
  });
}

/**
 * A ski descent from the headphone's samples. The turns are the leans to
 * one side and the other, around the descent's own middle, read from
 * gravity around the axis the headphone tilts around most: in a boot or
 * in a pocket it lies as it lies. In the ear the head stays level, so the
 * turns are also counted from the heading. The jumps are the moments the
 * body weighs almost nothing.
 */
export function skiMetrics(samples: readonly MotionSample[]): SkiMetrics {
  const times = samples.map((sample) => sample.t);
  const found = leanSeries(samples);
  const lean =
    found === null ? times.map(() => 0) : movingMean(found.deg, times, SKI.smoothS);
  const turns = leans(lean, times, SKI.turnLeanDeg);
  const left = turns.filter((turn) => turn.side === "left").map((turn) => turn.peak);
  const right = turns.filter((turn) => turn.side === "right").map((turn) => turn.peak);
  const meanLeft = mean(left);
  const meanRight = mean(right);
  const stronger = Math.max(meanLeft, meanRight);

  const gaps = turns.slice(1).map((turn, index) => turn.t - turns[index].t);
  const secondsPerTurn = mean(gaps);
  const changes = turns.slice(1).map((turn, index) => {
    let fastest = 0;
    for (let at = turns[index].index + 1; at <= turn.index; at += 1) {
      const step = times[at] - times[at - 1];
      if (step > 0 && step <= HOLE_S) {
        fastest = Math.max(fastest, Math.abs(lean[at] - lean[at - 1]) / step);
      }
    }
    return fastest;
  });

  const turning = movingMean(
    found?.turnDps ?? samples.map(turnRateDps),
    times,
    SKI.turnSmoothS,
  );
  const headingTurns = leans(turning, times, SKI.turnRateDps);
  // The degrees of the turns themselves: what turns slower than half the
  // threshold is the skier looking around.
  let turnedDeg = 0;
  for (let index = 0; index < times.length - 1; index += 1) {
    const step = times[index + 1] - times[index];
    if (step <= HOLE_S && Math.abs(turning[index]) >= SKI.turnRateDps / 2) {
      turnedDeg += Math.abs(turning[index]) * step;
    }
  }

  const load = movingMean(samples.map(totalG), times, SKI.smoothS);
  const loads = topsAround(turns.length > 0 ? turns : headingTurns, load);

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
    const felt = totalG(sample);
    peakG = Math.max(peakG, felt);
    if (felt < SKI.airG) {
      airFrom = airFrom ?? sample.t;
    } else {
      land(sample.t);
    }
  });
  if (samples.length > 0) {
    land(samples[samples.length - 1].t);
  }

  // A minute of skiing, not of the lift: over the time the headphone
  // moves, when there is any.
  const minutes = (activityMetrics(samples).activeS || durationS(samples)) / 60;
  return {
    turns: turns.length,
    turnsLeft: left.length,
    turnsRight: right.length,
    turnsPerMin: minutes > 0 ? turns.length / minutes : 0,
    maxLeanLeftDeg: largest(left),
    maxLeanRightDeg: largest(right),
    meanLeanLeftDeg: meanLeft,
    meanLeanRightDeg: meanRight,
    symmetry: stronger > 0 ? Math.min(meanLeft, meanRight) / stronger : 0,
    sidesKnown: found?.sidesKnown === true ? 1 : 0,
    axisShare: found?.axisShare ?? 0,
    secondsPerTurn,
    rhythm:
      gaps.length < 2 || secondsPerTurn <= 0
        ? 0
        : Math.max(0, 1 - spread(gaps) / secondsPerTurn),
    edgeChangeDps: mean(changes),
    headingTurns: headingTurns.length,
    headingTurnsLeft: headingTurns.filter((turn) => turn.side === "left").length,
    headingTurnsRight: headingTurns.filter((turn) => turn.side === "right").length,
    meanTurnDeg: headingTurns.length > 0 ? turnedDeg / headingTurns.length : 0,
    peakG,
    meanTurnG: mean(loads),
    jumps,
    airTimeS,
    longestAirS,
  };
}
