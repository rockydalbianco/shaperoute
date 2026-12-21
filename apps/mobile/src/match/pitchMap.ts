import type { LatLon, MatchPitch, Pitch, PitchCorner } from "@shaperoute/shared-types";

import { toPlane, type Xy } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import type { LiveHalf } from "./matchState";

/**
 * The heat map of a match on its pitch (TASK-552 part B5b, ADR-0436, part 0
 * choice 7): the track brought onto the pitch drawn with its long side
 * across, as zones (HEAT_COLUMNS × HEAT_ROWS), more colour where the player
 * spent more time. Only the time of the two halves counts, each fix
 * weighted by the time to the next one; zones, never single steps.
 *
 * The pitch is OpenStreetMap's (GET /pitches, api/pitches.ts): of those
 * near, the one that holds the most of the match's time, and only when it
 * holds at least half of it. Pure: the card is PitchHeat.tsx.
 */

export const HEAT_COLUMNS = 12;
export const HEAT_ROWS = 8;
/** A fix this far outside the lines is still on the pitch: the GPS is a
 * few metres off, and the player on the touchline is playing. */
export const PITCH_MARGIN_M = 4;
/** A fix weighs the time to the next one, at most this: a gap in the GPS
 * says nothing about where the player was. */
export const MAX_STEP_MS = 10_000;
/** The share of the match's time a pitch holds to be the match's. */
export const MIN_SHARE_INSIDE = 0.5;

/** The pitch as a frame: `s` along the long side from 0 to `length`, `t`
 * along the short one from 0 to `width`, turned so that drawn with `s` to
 * the right and `t` up it is the pitch as on the map, never its mirror. */
export type PitchFrame = {
  /** The plane's origin: the first corner given. */
  origin: LatLon;
  /** The corner `s` and `t` start from, on that plane. */
  start: Xy;
  u: Xy;
  v: Xy;
  length: number;
  width: number;
};

function minus(a: Xy, b: Xy): Xy {
  return [a[0] - b[0], a[1] - b[1]];
}

function unit(a: Xy): [Xy, number] {
  const size = Math.hypot(a[0], a[1]);
  return [[a[0] / size, a[1] / size], size];
}

/** The frame of four corners around a rectangle; the longer side is `s`. */
export function frameOf(corners: readonly PitchCorner[]): PitchFrame {
  const origin = corners[0];
  let xy = corners.map((corner) => toPlane(origin, corner));
  if (Math.hypot(...minus(xy[1], xy[0])) < Math.hypot(...minus(xy[3], xy[0]))) {
    xy = [xy[1], xy[2], xy[3], xy[0]];
  }
  const [u, length] = unit(minus(xy[1], xy[0]));
  const [v, width] = unit(minus(xy[3], xy[0]));
  if (u[0] * v[1] - u[1] * v[0] >= 0) {
    return { origin, start: xy[0], u, v, length, width };
  }
  // Turning the other way: from the fourth corner the same sides turn
  // the right way, and the pitch is not drawn as its mirror.
  return {
    origin,
    start: xy[3],
    u: unit(minus(xy[2], xy[3]))[0],
    v: unit(minus(xy[0], xy[3]))[0],
    length,
    width,
  };
}

/** `point` in the frame: metres along the long side and the short one. */
export function onPitch(frame: PitchFrame, point: LatLon): [s: number, t: number] {
  const p = minus(toPlane(frame.origin, point), frame.start);
  return [p[0] * frame.u[0] + p[1] * frame.u[1], p[0] * frame.v[0] + p[1] * frame.v[1]];
}

/** Whether `atMs` is in a half; every moment counts in a match without
 * halves (the phone in the bag, the whistles never tapped). */
function inHalves(halves: readonly LiveHalf[], atMs: number, endMs: number): boolean {
  return (
    halves.length === 0 ||
    halves.some((half) => atMs >= half.fromMs && atMs <= (half.toMs ?? endMs))
  );
}

/** Each fix of the halves with the time it weighs. */
export function weightedFixes(
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): { point: LatLon; ms: number }[] {
  const endMs = fixes[fixes.length - 1]?.timeMs ?? 0;
  const weighted = [];
  for (let i = 0; i < fixes.length - 1; i++) {
    const fix = fixes[i];
    const next = fixes[i + 1];
    if (next.gap || !inHalves(halves, fix.timeMs, endMs)) {
      continue;
    }
    const ms = Math.min(Math.max(next.timeMs - fix.timeMs, 0), MAX_STEP_MS);
    if (ms > 0) {
      weighted.push({ point: fix.point, ms });
    }
  }
  return weighted;
}

export type Heat = {
  /** Milliseconds in each zone, row by row from the top as drawn. */
  cells: number[];
  /** The time on the pitch, and the time of the halves. */
  insideMs: number;
  totalMs: number;
};

/** The heat map of the match on `frame`. */
export function heatOf(
  frame: PitchFrame,
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): Heat {
  const cells = new Array<number>(HEAT_COLUMNS * HEAT_ROWS).fill(0);
  let insideMs = 0;
  let totalMs = 0;
  for (const { point, ms } of weightedFixes(fixes, halves)) {
    totalMs += ms;
    const [s, t] = onPitch(frame, point);
    if (
      s < -PITCH_MARGIN_M ||
      s > frame.length + PITCH_MARGIN_M ||
      t < -PITCH_MARGIN_M ||
      t > frame.width + PITCH_MARGIN_M
    ) {
      continue;
    }
    insideMs += ms;
    const column = Math.min(
      HEAT_COLUMNS - 1,
      Math.max(0, Math.floor((s / frame.length) * HEAT_COLUMNS)),
    );
    // `t` goes up; the rows are counted from the top.
    const up = Math.min(
      HEAT_ROWS - 1,
      Math.max(0, Math.floor((t / frame.width) * HEAT_ROWS)),
    );
    cells[(HEAT_ROWS - 1 - up) * HEAT_COLUMNS + column] += ms;
  }
  return { cells, insideMs, totalMs };
}

/** Where to ask for the pitches: the middle of the match's fixes (the
 * median of each coordinate, not thrown off by the walk to the pitch). */
export function middleOf(
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): LatLon | null {
  const points = weightedFixes(fixes, halves).map((fix) => fix.point);
  if (points.length === 0) {
    return null;
  }
  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  return [median(points.map((p) => p[0])), median(points.map((p) => p[1]))];
}

/** Of the pitches near, the one that holds the most of the match's time,
 * as the match keeps it; none when none holds half of it. */
export function pitchOfMatch(
  pitches: readonly Pitch[],
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): MatchPitch | null {
  let best: { pitch: Pitch; insideMs: number } | null = null;
  for (const pitch of pitches) {
    const heat = heatOf(frameOf(pitch.corners), fixes, halves);
    if (heat.totalMs === 0 || heat.insideMs < heat.totalMs * MIN_SHARE_INSIDE) {
      continue;
    }
    if (best === null || heat.insideMs > best.insideMs) {
      best = { pitch, insideMs: heat.insideMs };
    }
  }
  return best === null ? null : { corners: best.pitch.corners, source: "osm" };
}
