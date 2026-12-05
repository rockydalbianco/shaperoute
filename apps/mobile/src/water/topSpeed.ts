import { stepAt, type Track } from "../navigation/trackRecorder";

/**
 * The top speed of an outing on the water (TASK-533, ADR-0428; the user's
 * choice of 2026-12-02): the best one held for ten seconds, so one jump of
 * the GPS does not make it. As the top speed of a day of skiing
 * (activities/snowDay.ts), over a longer stretch: the fastest window of the
 * track that lasts at least `holdMs` of the outing's own time, pauses left
 * out. Pure: the track in, metres a second out.
 */

/** How long the wind sports hold their top speed. */
export const TOP_SPEED_HOLD_MS = 10_000;
/** A step over this is the GPS, not a boat nor a board: 70 knots, above
 * every sailing record. A window with such a step counts nothing. */
export const MAX_WATER_MPS = 36;
/** A window is "held" only while its fixes keep coming: one that waits
 * longer than this between two fixes is not ten seconds of speed. */
export const MAX_STEP_MS = 5_000;

/**
 * Where a reading of the top speed has got to (TASK-557 part E): the next
 * fix to read, the window it holds and the best so far. Kept between two
 * fixes of a recording, so a new fix reads that fix alone, not the whole
 * track again; the numbers are the very ones a whole reading gives.
 */
export type TopSpeedScan = {
  readonly holdMs: number;
  /** The next fix to read. */
  index: number;
  /** The fix the window starts from, and what it holds. */
  back: number;
  metres: number;
  ms: number;
  top: number | null;
};

/** A reading of the top speed held for `holdMs`, from the first fix. */
export function topSpeedScan(holdMs: number = TOP_SPEED_HOLD_MS): TopSpeedScan {
  return { holdMs, index: 1, back: 0, metres: 0, ms: 0, top: null };
}

/**
 * `scan` carried on over the fixes of `track` it has not read: the same
 * scan, changed. `track` must be the one it read, grown at its end.
 */
export function scanTopSpeed(scan: TopSpeedScan, track: Track): TopSpeedScan {
  const { holdMs } = scan;
  let { back, metres, ms, top } = scan;
  let index = scan.index;
  for (; index < track.fixes.length; index += 1) {
    const step = stepAt(track, index);
    const jump =
      track.fixes[index].gap === true ||
      step.ms <= 0 ||
      step.ms > MAX_STEP_MS ||
      step.metres / (step.ms / 1000) > MAX_WATER_MPS;
    if (jump) {
      // Nothing held across it: the next window starts here.
      back = index;
      metres = 0;
      ms = 0;
      continue;
    }
    metres += step.metres;
    ms += step.ms;
    while (back + 1 < index) {
      const first = stepAt(track, back + 1);
      if (ms - first.ms < holdMs) {
        break;
      }
      metres -= first.metres;
      ms -= first.ms;
      back += 1;
    }
    if (ms >= holdMs) {
      const speed = metres / (ms / 1000);
      if (top === null || speed > top) {
        top = speed;
      }
    }
  }
  scan.index = index;
  scan.back = back;
  scan.metres = metres;
  scan.ms = ms;
  scan.top = top;
  return scan;
}

/**
 * The fastest stretch of `track` held for `holdMs`, in metres a second;
 * null when no stretch is that long. Each window is the shortest one, back
 * from a fix, that lasts at least `holdMs`.
 */
export function topSpeedMps(
  track: Track,
  holdMs: number = TOP_SPEED_HOLD_MS,
): number | null {
  return scanTopSpeed(topSpeedScan(holdMs), track).top;
}
