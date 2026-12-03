import { walkFixes } from "../navigation/growingTrack";
import type { Track, TrackFix } from "../navigation/trackRecorder";
import { bearingOf, lengthOf, type Metres, planeAt, turnBetween } from "./airGeometry";

/**
 * Circling and thermals (TASK-479 part B1, ADR-0388), from the fixes the
 * phone records. A pilot circling turns all the time: over the last
 * TURN_WINDOW_MS the track turns at least MIN_TURN_RATE degrees a second.
 * A run of such fixes that turns at least MIN_CIRCLE_TURN in all is a
 * circling; with height gained it is a thermal. Numbers, never advice.
 */

/** The turn rate is read over this long. */
export const TURN_WINDOW_MS = 10_000;
/** Less than this inside the window says nothing of the turn. */
export const MIN_TURN_SPAN_MS = 5_000;
/** Degrees a second a circling pilot turns at least (a 360 in a minute). */
export const MIN_TURN_RATE = 6;
/** A circling turns at least this much, in all. */
export const MIN_CIRCLE_TURN = 270;
/** A straight bit shorter than this does not end a circling. */
export const MAX_STRAIGHT_IN_CIRCLE_MS = 8_000;
/** A step shorter than this has no heading worth reading. */
export const MIN_STEP_M = 1;
/** After the last fix, a circling is still the one of now for this long. */
export const CIRCLE_STALE_MS = 10_000;

export type Circling = {
  /** Indices in the track's fixes, both included. */
  from: number;
  to: number;
  startMs: number;
  endMs: number;
  /** The whole turn, + clockwise (right), − counter-clockwise (left). */
  turnDeg: number;
  /** Height at the ends, metres; null without heights. */
  startAltM: number | null;
  endAltM: number | null;
  /** Metres gained from start to end, − when lost. */
  gainM: number | null;
  /** Average climb, m/s. */
  avgMps: number | null;
};

function heightOf(fix: TrackFix): number | null {
  const height = fix.altitudeM;
  return height === undefined || height === null || !Number.isFinite(height)
    ? null
    : height;
}

/** A run of turning fixes: `from` and `to` the first and the last turning
 * one, `origin` where the circling began (a window before), `turn` the
 * signed turn from `origin` to `to`. */
type Run = { from: number; to: number; origin: number; turn: number };

/**
 * Where the walk along the fixes stopped (TASK-534 part C): every fix is
 * read once, as it comes. `at` puts a fix on the plane of the first one;
 * `prev` is the previous fix on it, the one at `prevIndex`.
 */
type Walk = {
  at: (fix: TrackFix) => Metres;
  prev: Metres | null;
  prevIndex: number;
  lastHeading: number | null;
  /** The signed turn into each fix. */
  turnInto: number[];
  /** The turn rate's window: its first fix, and the turns into the ones
   * after it. */
  start: number;
  sum: number;
  runs: Run[];
};

/** Whether a fix from `from` to `to`, both included, follows a pause. */
function gapBetween(fixes: readonly TrackFix[], from: number, to: number): boolean {
  for (let k = from; k <= to; k += 1) {
    if (fixes[k].gap === true) {
      return true;
    }
  }
  return false;
}

/** Fix `i` into the walk: the heading of the step into it (none on the
 * first, after a gap, or on a step too short), the turn into it, whether
 * it is turning (the turn over the window before it, per second, is at
 * least MIN_TURN_RATE), and the run it belongs to. */
function stepInto(walk: Walk, fixes: readonly TrackFix[], i: number): void {
  const fix = fixes[i];
  const gap = i === 0 || fix.gap === true;
  let heading: number | null = null;
  if (gap) {
    // No turn across a pause: the pilot was elsewhere.
    walk.lastHeading = null;
  } else {
    const a =
      walk.prev !== null && walk.prevIndex === i - 1
        ? walk.prev
        : walk.at(fixes[i - 1]);
    const b = walk.at(fix);
    walk.prev = b;
    walk.prevIndex = i;
    heading = lengthOf(a, b) >= MIN_STEP_M ? bearingOf(a, b) : null;
  }
  walk.turnInto.push(0);
  if (heading !== null) {
    if (walk.lastHeading !== null) {
      walk.turnInto[i] = turnBetween(walk.lastHeading, heading);
    }
    walk.lastHeading = heading;
  }
  walk.sum += walk.turnInto[i];
  while (fix.timeMs - fixes[walk.start].timeMs > TURN_WINDOW_MS) {
    walk.start += 1;
    walk.sum -= walk.turnInto[walk.start];
  }
  // `sum` holds the turns into start+1 … i: the window's.
  const span = fix.timeMs - fixes[walk.start].timeMs;
  const turning =
    span >= MIN_TURN_SPAN_MS && Math.abs(walk.sum) / (span / 1000) >= MIN_TURN_RATE;
  if (!turning) {
    return;
  }
  const last = walk.runs[walk.runs.length - 1];
  if (
    last !== undefined &&
    fix.timeMs - fixes[last.to].timeMs <= MAX_STRAIGHT_IN_CIRCLE_MS &&
    !gapBetween(fixes, last.to + 1, i)
  ) {
    // The turns added in the same order as a walk from the first fix.
    for (let k = last.to + 1; k <= i; k += 1) {
      last.turn += walk.turnInto[k];
    }
    last.to = i;
    return;
  }
  // The turn rate looks back a window: the circling began about then.
  let origin = i;
  while (
    origin > 0 &&
    fixes[origin].gap !== true &&
    fix.timeMs - fixes[origin - 1].timeMs <= TURN_WINDOW_MS / 2
  ) {
    origin -= 1;
  }
  let turn = 0;
  for (let k = origin + 1; k <= i; k += 1) {
    turn += walk.turnInto[k];
  }
  walk.runs.push({ from: i, to: i, origin, turn });
}

/**
 * Every circling of the track, in order. Worked out as the track grows
 * (TASK-534 part C, `walkFixes`): a fix more reads that fix only, not the
 * whole flight again; the same circlings as a walk from the first fix.
 */
export function circlings(track: Track): Circling[] {
  const fixes = track.fixes;
  if (fixes.length < 3) {
    return [];
  }
  const walk = walkFixes<Walk>(
    track,
    "air-circlings",
    () => {
      const plane = planeAt(fixes[0].point);
      return {
        at: (fix: TrackFix) => plane(fix.point),
        prev: null,
        prevIndex: -1,
        lastHeading: null,
        turnInto: [],
        start: 0,
        sum: 0,
        runs: [],
      };
    },
    (state, index) => stepInto(state, track.fixes, index),
  );
  const out: Circling[] = [];
  for (const run of walk.runs) {
    if (Math.abs(run.turn) < MIN_CIRCLE_TURN) {
      continue;
    }
    const from = run.origin;
    const startAltM = heightOf(fixes[from]);
    const endAltM = heightOf(fixes[run.to]);
    const ms = fixes[run.to].timeMs - fixes[from].timeMs;
    const gainM = startAltM === null || endAltM === null ? null : endAltM - startAltM;
    out.push({
      from,
      to: run.to,
      startMs: fixes[from].timeMs,
      endMs: fixes[run.to].timeMs,
      turnDeg: run.turn,
      startAltM,
      endAltM,
      gainM,
      avgMps: gainM === null || ms <= 0 ? null : gainM / (ms / 1000),
    });
  }
  return out;
}

export type ThermalNow = {
  /** The pilot is circling now. */
  active: boolean;
  /** The circling's average climb, m/s: now's, or the last thermal's. */
  avgMps: number | null;
  /** Metres gained in it. */
  gainM: number | null;
  startMs: number;
};

/** The circling of now; or, when not circling, the last one that gained
 * height; null before any. */
export function thermalNow(
  track: Track,
  nowMs: number,
  all: readonly Circling[] = circlings(track),
): ThermalNow | null {
  const lastFix = track.fixes[track.fixes.length - 1];
  const last = all[all.length - 1];
  if (
    last !== undefined &&
    lastFix !== undefined &&
    last.to === track.fixes.length - 1 &&
    nowMs - lastFix.timeMs <= CIRCLE_STALE_MS
  ) {
    return {
      active: true,
      avgMps: last.avgMps,
      gainM: last.gainM,
      startMs: last.startMs,
    };
  }
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const one = all[i];
    if (one.gainM !== null && one.gainM > 0) {
      return {
        active: false,
        avgMps: one.avgMps,
        gainM: one.gainM,
        startMs: one.startMs,
      };
    }
  }
  return null;
}

/** Whether the pilot is circling at the track's last fix. */
export function circlingNow(
  track: Track,
  all: readonly Circling[] = circlings(track),
): boolean {
  const last = all[all.length - 1];
  return last !== undefined && last.to === track.fixes.length - 1;
}

export type AssistantPoint = Metres & { varioMps: number | null };

export type Assistant = {
  /** The last minute of the track, in metres from where the pilot is now
   * (east, north), with the climb at each point. */
  points: AssistantPoint[];
  /** The point that climbed best, when one climbed. */
  best: AssistantPoint | null;
};

/** The climb at each point is read over this long, ending there. */
export const ASSISTANT_VARIO_MS = 3_000;
/** The thermal assistant shows the track of this long. */
export const ASSISTANT_SPAN_MS = 60_000;

/** The thermal assistant's picture at the track's last fix. */
export function assistantOf(
  track: Track,
  spanMs: number = ASSISTANT_SPAN_MS,
): Assistant {
  const fixes = track.fixes;
  const last = fixes[fixes.length - 1];
  if (last === undefined) {
    return { points: [], best: null };
  }
  const plane = planeAt(last.point);
  let first = fixes.length - 1;
  while (
    first > 0 &&
    fixes[first].gap !== true &&
    last.timeMs - fixes[first - 1].timeMs <= spanMs
  ) {
    first -= 1;
  }
  const points: AssistantPoint[] = [];
  let back = first;
  for (let i = first; i < fixes.length; i += 1) {
    const fix = fixes[i];
    while (back < i && fix.timeMs - fixes[back + 1].timeMs >= ASSISTANT_VARIO_MS) {
      back += 1;
    }
    const top = heightOf(fix);
    const from = heightOf(fixes[back]);
    const ms = fix.timeMs - fixes[back].timeMs;
    const varioMps =
      top === null || from === null || ms < ASSISTANT_VARIO_MS / 2
        ? null
        : (top - from) / (ms / 1000);
    points.push({ ...plane(fix.point), varioMps });
  }
  let best: AssistantPoint | null = null;
  for (const point of points) {
    if (
      point.varioMps !== null &&
      point.varioMps > 0 &&
      (best === null || point.varioMps > (best.varioMps ?? 0))
    ) {
      best = point;
    }
  }
  return { points, best };
}
