import { median } from "./signal";

/**
 * What repeats in a series (TASK-627): a pedal going round, a stride, a
 * stroke. Found by laying the series over itself moved in time: where it
 * looks most like itself, that is its period.
 */

/** The values at regular moments, `hz` a second from the first time to
 * the last: between two samples, in proportion. */
export function evenly(
  values: readonly number[],
  times: readonly number[],
  hz: number,
): number[] {
  if (values.length < 2 || !(hz > 0)) {
    return [...values];
  }
  const out: number[] = [];
  const count = Math.floor((times[times.length - 1] - times[0]) * hz + 1e-9) + 1;
  let after = 1;
  for (let index = 0; index < count; index += 1) {
    const t = times[0] + index / hz;
    while (after < times.length - 1 && times[after] < t) {
      after += 1;
    }
    const step = times[after] - times[after - 1];
    const along =
      step > 0 ? Math.min(1, Math.max(0, (t - times[after - 1]) / step)) : 0;
    out.push(values[after - 1] + (values[after] - values[after - 1]) * along);
  }
  return out;
}

export type Beat = {
  /** Repeats a minute. */
  perMinute: number;
  /** How much the series looks like itself one period later, up to 1. */
  strength: number;
};

/**
 * The repeat of values `hz` a second apart, among the periods from
 * `minPeriodS` to `maxPeriodS`: the shortest at which the series looks
 * about as much like itself as at the best one (so twice the period is
 * not taken for it). Null when nothing repeats at least `minStrength`.
 */
export function beat(
  values: readonly number[],
  hz: number,
  minPeriodS: number,
  maxPeriodS: number,
  minStrength: number,
): Beat | null {
  const count = values.length;
  const middle = values.reduce((sum, value) => sum + value, 0) / Math.max(1, count);
  const moved = values.map((value) => value - middle);
  const first = Math.max(2, Math.floor(minPeriodS * hz));
  // At least two whole periods must fit.
  const last = Math.min(Math.ceil(maxPeriodS * hz), Math.floor(count / 2));
  if (last < first) {
    return null;
  }
  const alike = (lag: number): number => {
    let both = 0;
    let early = 0;
    let late = 0;
    for (let index = 0; index + lag < count; index += 1) {
      both += moved[index] * moved[index + lag];
      early += moved[index] * moved[index];
      late += moved[index + lag] * moved[index + lag];
    }
    const size = Math.sqrt(early * late);
    return size > 0 ? both / size : 0;
  };
  const scores: number[] = [];
  for (let lag = first - 1; lag <= last + 1; lag += 1) {
    scores.push(alike(lag));
  }
  // scores[k] is the lag first - 1 + k: the tops are among 1 … length - 2.
  let best = 0;
  const tops: number[] = [];
  for (let k = 1; k < scores.length - 1; k += 1) {
    if (scores[k] > scores[k - 1] && scores[k] >= scores[k + 1]) {
      tops.push(k);
      best = Math.max(best, scores[k]);
    }
  }
  if (tops.length === 0 || best < minStrength) {
    return null;
  }
  const chosen = tops.find((k) => scores[k] >= 0.9 * best) ?? tops[0];
  // Between two lags: the top of the curve through the three scores.
  const bend = scores[chosen - 1] - 2 * scores[chosen] + scores[chosen + 1];
  const shift = bend < 0 ? (0.5 * (scores[chosen - 1] - scores[chosen + 1])) / bend : 0;
  const lag = first - 1 + chosen + Math.max(-0.5, Math.min(0.5, shift));
  return { perMinute: (60 * hz) / lag, strength: scores[chosen] };
}

export type Beats = {
  /** Repeats a minute, in the middle of the stretches that repeat; 0
   * when none does. */
  perMinute: number;
  /** The share of the time something repeats, from 0 to 1. */
  share: number;
};

export type BeatsOptions = {
  /** Each stretch of this many seconds is looked at by itself (and they
   * overlap by half), so a rhythm that changes or stops is seen. */
  windowS: number;
  minPeriodS: number;
  maxPeriodS: number;
  minStrength: number;
};

const EVEN_HZ = 25;

/** What repeats in a series over time, stretch by stretch. */
export function beats(
  values: readonly number[],
  times: readonly number[],
  options: BeatsOptions,
): Beats {
  const even = evenly(values, times, EVEN_HZ);
  const size = Math.round(options.windowS * EVEN_HZ);
  const found: number[] = [];
  let windows = 0;
  for (
    let from = 0;
    from + size <= even.length;
    from += Math.max(1, Math.floor(size / 2))
  ) {
    windows += 1;
    const one = beat(
      even.slice(from, from + size),
      EVEN_HZ,
      options.minPeriodS,
      options.maxPeriodS,
      options.minStrength,
    );
    if (one !== null) {
      found.push(one.perMinute);
    }
  }
  return {
    perMinute: median(found),
    share: windows > 0 ? found.length / windows : 0,
  };
}
