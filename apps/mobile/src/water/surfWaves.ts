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

/** The waves of `track`, in their order. */
export function surfWaves(track: Track): Wave[] {
  const waves: Wave[] = [];
  // The ride going on: its first fix, its last fast fix, what it holds up
  // to that fix, and the slow time since.
  let from: number | null = null;
  let to = 0;
  let metres = 0;
  let ms = 0;
  let slowM = 0;
  let slowMs = 0;
  const close = () => {
    if (from !== null && ms >= WAVE_MIN_MS && metres >= WAVE_MIN_M) {
      waves.push({ from, to, startMs: track.fixes[from].timeMs, metres, ms });
    }
    from = null;
    metres = 0;
    ms = 0;
    slowM = 0;
    slowMs = 0;
  };
  for (let index = 1; index < track.fixes.length; index += 1) {
    const step = stepAt(track, index);
    const speed = step.ms > 0 ? step.metres / (step.ms / 1000) : 0;
    const broken =
      track.fixes[index].gap === true ||
      step.ms <= 0 ||
      step.ms > MAX_STEP_MS ||
      speed > MAX_WATER_MPS;
    if (broken) {
      // A pause, a hole in the fixes or a jump of the GPS ends the ride.
      close();
      continue;
    }
    if (speed >= WAVE_MIN_MPS) {
      if (from === null) {
        from = index - 1;
      } else {
        // The slow moment inside the ride is of the ride.
        metres += slowM;
        ms += slowMs;
      }
      metres += step.metres;
      ms += step.ms;
      slowM = 0;
      slowMs = 0;
      to = index;
    } else if (from !== null) {
      slowM += step.metres;
      slowMs += step.ms;
      if (slowMs > WAVE_GAP_MS) {
        close();
      }
    }
  }
  close();
  return waves;
}

/** The session of `track`: its waves and the longest of them. */
export function surfSession(track: Track): SurfSession {
  const waves = surfWaves(track);
  return {
    waves,
    longestM: waves.length === 0 ? null : Math.max(...waves.map((wave) => wave.metres)),
  };
}
