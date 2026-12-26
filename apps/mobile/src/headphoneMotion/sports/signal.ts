import type { MotionSample } from "./sample";

/** One g in metres a second squared. */
export const G_MPS2 = 9.80665;

/** Two samples further apart than this are a hole in the flow: the time
 * between them counts for nothing. */
export const HOLE_S = 0.25;

export function durationS(samples: readonly MotionSample[]): number {
  return samples.length < 2 ? 0 : samples[samples.length - 1].t - samples[0].t;
}

export function mean(values: readonly number[]): number {
  return values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The root of the mean of the squares. */
export function rms(values: readonly number[]): number {
  return Math.sqrt(mean(values.map((value) => value * value)));
}

/** The largest of the values, and never less than `atLeast`. A loop, not
 * `Math.max(...values)`: an hour of samples is too many arguments for one
 * call on a phone. */
export function largest(values: readonly number[], atLeast = 0): number {
  let top = atLeast;
  for (const value of values) {
    if (value > top) {
      top = value;
    }
  }
  return top;
}

/** The value in the middle of the sorted ones; 0 with none. */
export function median(values: readonly number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((one, other) => one - other);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** How far the values lie from their mean (root mean square). */
export function spread(values: readonly number[]): number {
  const middle = mean(values);
  return rms(values.map((value) => value - middle));
}

/** How much two series go up and down together, from -1 (opposite) to 1
 * (together); 0 when one of them does not move. */
export function correlation(one: readonly number[], other: readonly number[]): number {
  const count = Math.min(one.length, other.length);
  if (count === 0) {
    return 0;
  }
  const meanOne = mean(one.slice(0, count));
  const meanOther = mean(other.slice(0, count));
  let both = 0;
  let squaresOne = 0;
  let squaresOther = 0;
  for (let index = 0; index < count; index += 1) {
    const a = one[index] - meanOne;
    const b = other[index] - meanOther;
    both += a * b;
    squaresOne += a * a;
    squaresOther += b * b;
  }
  const size = Math.sqrt(squaresOne * squaresOther);
  return size > 0 ? both / size : 0;
}

/** Angles without the jump at ±180°: each step is the short way round. */
export function unwrapDeg(angles: readonly number[]): number[] {
  const out: number[] = [];
  angles.forEach((angle, index) => {
    if (index === 0) {
      out.push(angle);
      return;
    }
    const step = angle - angles[index - 1];
    out.push(out[index - 1] + step - 360 * Math.round(step / 360));
  });
  return out;
}

/** The mean of the values within `windowS` around each one (half before,
 * half after; less at the two ends). */
export function movingMean(
  values: readonly number[],
  times: readonly number[],
  windowS: number,
): number[] {
  const half = windowS / 2;
  const out: number[] = [];
  let low = 0;
  let high = 0;
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) {
    while (high < values.length && times[high] <= times[index] + half) {
      sum += values[high];
      high += 1;
    }
    while (times[low] < times[index] - half) {
      sum -= values[low];
      low += 1;
    }
    out.push(sum / (high - low));
  }
  return out;
}

/** The values without their slow part: what moves faster than `windowS`. */
export function detrended(
  values: readonly number[],
  times: readonly number[],
  windowS: number,
): number[] {
  const slow = movingMean(values, times, windowS);
  return values.map((value, index) => value - slow[index]);
}

/** The running sum of the values over time (trapezes), from zero. */
export function integrated(
  values: readonly number[],
  times: readonly number[],
): number[] {
  const out: number[] = [];
  values.forEach((value, index) => {
    if (index === 0) {
      out.push(0);
      return;
    }
    const step = Math.min(times[index] - times[index - 1], HOLE_S);
    out.push(out[index - 1] + ((value + values[index - 1]) / 2) * step);
  });
  return out;
}

/** How fast the values change, a second, at each one (from the one
 * before to the one after); 0 beside a hole in the flow. */
export function slopes(values: readonly number[], times: readonly number[]): number[] {
  return values.map((_, index) => {
    const from = Math.max(0, index - 1);
    const to = Math.min(values.length - 1, index + 1);
    const step = times[to] - times[from];
    return step > 0 && step <= 2 * HOLE_S ? (values[to] - values[from]) / step : 0;
  });
}

export type Peak = { index: number; t: number; value: number };

/** The local tops at least `minHeight` high; of two closer than `minGapS`
 * the higher stays. */
export function peaks(
  values: readonly number[],
  times: readonly number[],
  minHeight: number,
  minGapS: number,
): Peak[] {
  const out: Peak[] = [];
  for (let index = 1; index < values.length - 1; index += 1) {
    const value = values[index];
    if (value < minHeight || value <= values[index - 1] || value < values[index + 1]) {
      continue;
    }
    const last = out[out.length - 1];
    if (last !== undefined && times[index] - last.t < minGapS) {
      if (value > last.value) {
        out[out.length - 1] = { index, t: times[index], value };
      }
      continue;
    }
    out.push({ index, t: times[index], value });
  }
  return out;
}

export type Lean = {
  side: "left" | "right";
  /** When, and at which sample, it was furthest. */
  t: number;
  index: number;
  peak: number;
};

/**
 * The leans of a value swinging around zero: one each time it passes
 * `threshold` on the other side than the lean before, with its furthest
 * point. Positive is «right».
 */
export function leans(
  values: readonly number[],
  times: readonly number[],
  threshold: number,
): Lean[] {
  const out: Lean[] = [];
  values.forEach((value, index) => {
    const side = value >= threshold ? "right" : value <= -threshold ? "left" : null;
    const last = out[out.length - 1];
    if (side !== null && (last === undefined || last.side !== side)) {
      out.push({ side, t: times[index], index, peak: Math.abs(value) });
      return;
    }
    if (last !== undefined && side === last.side && Math.abs(value) > last.peak) {
      last.peak = Math.abs(value);
      last.t = times[index];
      last.index = index;
    }
  });
  return out;
}

/** The seconds of the samples `chosen` picks: each counts until the next
 * one, and a hole in the flow counts for nothing. */
export function secondsWhere(
  times: readonly number[],
  chosen: (index: number) => boolean,
): number {
  let seconds = 0;
  for (let index = 0; index < times.length - 1; index += 1) {
    const step = times[index + 1] - times[index];
    if (step <= HOLE_S && chosen(index)) {
      seconds += step;
    }
  }
  return seconds;
}

/**
 * How fast the headphone speeds up upwards, in g, wherever it points: 0 at
 * rest, -1 falling. iOS gives the user's acceleration as the sensor feels
 * it, the other way round from the movement: lying still it reads gravity
 * alone, and gravity plus the user's acceleration is always what the
 * sensor feels, so a push upwards (more weight) is a user's acceleration
 * that points down, along gravity.
 */
export function verticalG(sample: MotionSample): number {
  const gravity = Math.hypot(sample.gravX, sample.gravY, sample.gravZ);
  if (gravity === 0) {
    return 0;
  }
  return (
    (sample.accX * sample.gravX +
      sample.accY * sample.gravY +
      sample.accZ * sample.gravZ) /
    gravity
  );
}

/** What the body feels, in g: 1 standing still, 0 in the air. */
export function totalG(sample: MotionSample): number {
  return Math.hypot(
    sample.accX + sample.gravX,
    sample.accY + sample.gravY,
    sample.accZ + sample.gravZ,
  );
}
