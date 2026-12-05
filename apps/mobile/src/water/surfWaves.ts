import { stepAt, type Track } from "../navigation/trackRecorder";
import { MAX_WATER_MPS, MAX_STEP_MS } from "./topSpeed";

/**
 * The waves of a surf session, counted from its GPS track (TASK-533,
 * ADR-0428; the user's choice «Onde dalla traccia», 2026-12-02). An
 * estimate, and the page says so: a wave is a stretch ridden faster than
 * anyone paddles, long enough in seconds and in metres. No shore is asked
 * to any map: the speed alone tells a ride from a paddle. The thresholds
 * are to be tuned on real tracks (docs/PROVE-SUL-CAMPO.md). Pure: the track
 * in, the waves out.
 */

/** Faster than this is a ride: a surfer paddles at 1–1.5 m/s and sprints
 * under 2.5; a wave carries a board at 4 m/s and more. */
export const WAVE_MIN_MPS = 3;
/** A ride lasts at least this long, */
export const WAVE_MIN_MS = 4_000;
/** and covers at least these metres. */
export const WAVE_MIN_M = 15;
/** A slower moment shorter than this is still the same wave: a turn, a
 * fix late. */
export const WAVE_GAP_MS = 2_000;
/** The speed of a wave is held this long, as its top speed. */
export const WAVE_SPEED_HOLD_MS = 3_000;

export type Wave = {
  /** The fixes it goes from and to. */
  from: number;
  to: number;
  /** When it starts, as its first fix says. */
  startMs: number;
  metres: number;
  ms: number;
};

export type SurfSession = {
  waves: Wave[];
  /** The metres of the longest wave; null with no wave. */
  longestM: number | null;
};

/**
 * Where a count of the waves has got to (TASK-557 part E): the next fix to
 * read, the waves ended and the ride going on. Kept between two fixes of a
 * recording, so a new fix reads that fix alone; the waves are the very ones
 * a whole count finds.
 */
export type SurfScan = {
  /** The next fix to read. */
  index: number;
  /** The waves ended, in their order, and the metres of the longest. */
  waves: Wave[];
  longestM: number | null;
  /** The ride going on: its first fix, its last fast fix, what it holds
   * up to that fix, and the slow time since. */
  from: number | null;
  to: number;
  metres: number;
  ms: number;
  slowM: number;
  slowMs: number;
};

/** A count of the waves from the first fix. */
export function surfScan(): SurfScan {
  return {
    index: 1,
    waves: [],
    longestM: null,
    from: null,
    to: 0,
    metres: 0,
    ms: 0,
    slowM: 0,
    slowMs: 0,
  };
}

/** The ride going on as a wave, when it is long enough to be one. */
function rideOf(scan: SurfScan, track: Track): Wave | null {
  const { from, to, metres, ms } = scan;
  return from !== null && ms >= WAVE_MIN_MS && metres >= WAVE_MIN_M
    ? { from, to, startMs: track.fixes[from].timeMs, metres, ms }
    : null;
}

/** The ride going on ended: a wave if it is one. */
function close(scan: SurfScan, track: Track): void {
  const wave = rideOf(scan, track);
  if (wave !== null) {
    scan.waves.push(wave);
    scan.longestM =
      scan.longestM === null ? wave.metres : Math.max(scan.longestM, wave.metres);
  }
  scan.from = null;
  scan.metres = 0;
  scan.ms = 0;
  scan.slowM = 0;
  scan.slowMs = 0;
}

/**
 * `scan` carried on over the fixes of `track` it has not read: the same
 * scan, changed. `track` must be the one it read, grown at its end.
 */
export function scanSurf(scan: SurfScan, track: Track): SurfScan {
  for (; scan.index < track.fixes.length; scan.index += 1) {
    const index = scan.index;
    const step = stepAt(track, index);
    const speed = step.ms > 0 ? step.metres / (step.ms / 1000) : 0;
    const broken =
      track.fixes[index].gap === true ||
      step.ms <= 0 ||
      step.ms > MAX_STEP_MS ||
      speed > MAX_WATER_MPS;
    if (broken) {
      // A pause, a hole in the fixes or a jump of the GPS ends the ride.
      close(scan, track);
      continue;
    }
    if (speed >= WAVE_MIN_MPS) {
      if (scan.from === null) {
        scan.from = index - 1;
      } else {
        // The slow moment inside the ride is of the ride.
        scan.metres += scan.slowM;
        scan.ms += scan.slowMs;
      }
      scan.metres += step.metres;
      scan.ms += step.ms;
      scan.slowM = 0;
      scan.slowMs = 0;
      scan.to = index;
    } else if (scan.from !== null) {
      scan.slowM += step.metres;
      scan.slowMs += step.ms;
      if (scan.slowMs > WAVE_GAP_MS) {
        close(scan, track);
      }
    }
  }
  return scan;
}

/** The session `scan` has read so far: its waves, the ride going on as the
 * last when it is long enough, as the end of the track would close it. */
export function sessionOf(scan: SurfScan, track: Track): SurfSession {
  const ride = rideOf(scan, track);
  if (ride === null) {
    return { waves: scan.waves.slice(), longestM: scan.longestM };
  }
  return {
    waves: [...scan.waves, ride],
    longestM:
      scan.longestM === null ? ride.metres : Math.max(scan.longestM, ride.metres),
  };
}

/** The waves of `track`, in their order. */
export function surfWaves(track: Track): Wave[] {
  return surfSession(track).waves;
}

/** The session of `track`: its waves and the longest of them. */
export function surfSession(track: Track): SurfSession {
  return sessionOf(scanSurf(surfScan(), track), track);
}
