import {
  type Court,
  COURT_HEAT_ZONE_MAX_S,
  COURT_HEAT_ZONES,
  COURT_SIDE_MAX_M,
  COURT_SIDE_MIN_M,
  type CourtHeatSport,
  type LatLon,
  type MatchPitch,
  type PitchCorner,
} from "@shaperoute/shared-types";

import { fromPlane, toPlane, type Xy } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import { mainAxis } from "./cornerTaps";
import type { LiveHalf } from "./matchState";
import { frameOf, onPitch, type PitchFrame, weightedFixes } from "./pitchMap";

/**
 * Where the player was on a court of basketball or tennis (TASK-552 part
 * J2, ADR-0436, part J's measures and the user's «Sì, così» of
 * 2026-12-17): the GPS errs by about as much as such a court is wide, so
 * the map is half the court, the two ends brought onto one (turned by
 * 180°, the player's right still the right: both teams change ends), in a
 * few large zones: tennis 3 from the baseline to the net by 2 sides,
 * basketball 3 bands from the basket to the half-way line. The net (or the
 * half-way line) is on the right as drawn. Padel has none, and no court is
 * asked for it; nor is any with a poor GPS.
 *
 * The court is OpenStreetMap's (GET /courts, api/courts.ts), the one that
 * holds the most of the match's time, or the one of two taps on its
 * opposite corners. Pure: the card is CourtHeat.tsx, the asking
 * useCourt.ts.
 */

/** The zones of the heat map, as drawn: depth from the baseline to the
 * net, then sides from the top. */
export const COURT_HEAT_GRID: Record<
  CourtHeatSport,
  { columns: number; rows: number }
> = {
  tennis: { columns: 3, rows: 2 },
  basketball: { columns: 3, rows: 1 },
};
/** A fix this far outside the lines is still on the court: 3 m, not the
 * pitch's 4, on a court 10 to 15 m wide. */
export const COURT_MARGIN_M = 3;
/** The share of the match's time a court holds to be the match's. */
export const MIN_SHARE_ON_COURT = 0.5;
/** Past this median accuracy of the match's fixes no map: its zones would
 * say little more than «everywhere the same» (part J's measures). */
export const MAX_MEDIAN_ACCURACY_M = 10;
/** The courts by the rules, for two taps: long side, short side. */
export const COURT_SIZE_M: Record<CourtHeatSport, [number, number]> = {
  tennis: [23.77, 10.97],
  basketball: [28, 15],
};

/** The sports with a heat map on their court. */
export function hasCourtHeat(sport: string): sport is CourtHeatSport {
  return sport === "tennis" || sport === "basketball";
}

/** A quarter or a set as the match under way keeps it: the sets added by
 * hand at the end have no times and count for nothing here. */
export type TimedPeriod = { fromMs: number | null; toMs: number | null };

export function halvesOf(periods: readonly TimedPeriod[]): LiveHalf[] {
  const halves: LiveHalf[] = [];
  for (const period of periods) {
    if (period.fromMs !== null) {
      halves.push({ fromMs: period.fromMs, toMs: period.toMs });
    }
  }
  return halves;
}

/** Whether the GPS of the match was good enough for a map: the median
 * accuracy of its fixes with one, within MAX_MEDIAN_ACCURACY_M. Fixes
 * without an accuracy say nothing against it. */
export function goodEnoughGps(fixes: readonly TrackFix[]): boolean {
  const known = fixes
    .map((fix) => fix.accuracyM)
    .filter((m): m is number => m !== null && Number.isFinite(m))
    .sort((a, b) => a - b);
  if (known.length === 0) {
    return true;
  }
  return known[Math.floor(known.length / 2)] <= MAX_MEDIAN_ACCURACY_M;
}

function insideCourt(frame: PitchFrame, s: number, t: number): boolean {
  return (
    s >= -COURT_MARGIN_M &&
    s <= frame.length + COURT_MARGIN_M &&
    t >= -COURT_MARGIN_M &&
    t <= frame.width + COURT_MARGIN_M
  );
}

export type CourtHeatMs = {
  /** Milliseconds in each zone, row by row from the top as drawn. */
  cells: number[];
  insideMs: number;
  totalMs: number;
};

/** The heat map of the match on half of `corners`, both ends on one. */
export function courtHeatOf(
  sport: CourtHeatSport,
  corners: readonly PitchCorner[],
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): CourtHeatMs {
  const { columns, rows } = COURT_HEAT_GRID[sport];
  const frame = frameOf(corners);
  const half = frame.length / 2;
  const cells = new Array<number>(columns * rows).fill(0);
  let insideMs = 0;
  let totalMs = 0;
  for (const { point, ms } of weightedFixes(fixes, halves)) {
    totalMs += ms;
    const [s0, t0] = onPitch(frame, point);
    if (!insideCourt(frame, s0, t0)) {
      continue;
    }
    insideMs += ms;
    // The far end turned by 180° onto the near one.
    const far = s0 > half;
    const s = far ? frame.length - s0 : s0;
    const t = far ? frame.width - t0 : t0;
    const column = Math.min(columns - 1, Math.max(0, Math.floor((s / half) * columns)));
    const up = Math.min(rows - 1, Math.max(0, Math.floor((t / frame.width) * rows)));
    cells[(rows - 1 - up) * columns + column] += ms;
  }
  return { cells, insideMs, totalMs };
}

/** The heat map as the match keeps it: whole seconds a zone. */
export function courtHeatSeconds(
  sport: CourtHeatSport,
  court: MatchPitch,
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): number[] {
  return courtHeatOf(sport, court.corners, fixes, halves).cells.map((ms) =>
    Math.min(Math.round(ms / 1000), COURT_HEAT_ZONE_MAX_S),
  );
}

/** Each zone's share of the time in the zones, in whole per cent; all 0
 * when no time is in any. */
export function sharesOf(cells: readonly number[]): number[] {
  const total = cells.reduce((sum, value) => sum + value, 0);
  return cells.map((value) => (total > 0 ? Math.round((value / total) * 100) : 0));
}

/** Of the courts near, the one that holds the most of the match's time,
 * as the match keeps it; none when none holds half of it. */
export function courtOfMatch(
  sport: CourtHeatSport,
  courts: readonly Court[],
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): MatchPitch | null {
  let best: { court: Court; insideMs: number } | null = null;
  for (const court of courts) {
    if (court.sport !== sport) {
      continue;
    }
    const heat = courtHeatOf(sport, court.corners, fixes, halves);
    if (heat.totalMs === 0 || heat.insideMs < heat.totalMs * MIN_SHARE_ON_COURT) {
      continue;
    }
    if (best === null || heat.insideMs > best.insideMs) {
      best = { court, insideMs: heat.insideMs };
    }
  }
  return best === null ? null : { corners: best.court.corners, source: "osm" };
}

function rounded([lat, lon]: LatLon): PitchCorner {
  return [Math.round(lat * 1e7) / 1e7, Math.round(lon * 1e7) / 1e7];
}

/** The distance between two directions on the plane, either way along. */
function apart(a: Xy, b: Xy): number {
  return Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1])));
}

/**
 * The court with `first` and `opposite` as opposite corners (part J's
 * measures): of the two rectangles of the sport's proportions on that
 * diagonal, one the mirror of the other, the one whose long side lies
 * nearer the way the track stretches most. Its sides within the limits the
 * API takes; otherwise none, and the corners are tapped again.
 */
export function courtOfTaps(
  sport: CourtHeatSport,
  first: LatLon,
  opposite: LatLon,
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): MatchPitch | null {
  const c = toPlane(first, opposite);
  const diagonal = Math.hypot(c[0], c[1]);
  if (diagonal === 0) {
    return null;
  }
  const [long, short] = COURT_SIZE_M[sport];
  const turn = Math.atan2(short, long);
  const along = Math.atan2(c[1], c[0]);
  const axis = mainAxis(first, fixes, halves);
  const candidates: Xy[] = [along + turn, along - turn].map((angle) => [
    Math.cos(angle),
    Math.sin(angle),
  ]);
  const u =
    apart(candidates[0], axis) <= apart(candidates[1], axis)
      ? candidates[0]
      : candidates[1];
  const across: Xy = [-u[1], u[0]];
  const length = c[0] * u[0] + c[1] * u[1];
  const width = c[0] * across[0] + c[1] * across[1];
  for (const side of [length, width]) {
    const size = Math.abs(side);
    if (size < COURT_SIDE_MIN_M || size > COURT_SIDE_MAX_M) {
      return null;
    }
  }
  const corners: Xy[] = [
    [0, 0],
    [length * u[0], length * u[1]],
    c,
    [width * across[0], width * across[1]],
  ];
  const [a, b, cc, d] = corners.map((xy) => rounded(fromPlane(first, xy)));
  return { corners: [a, b, cc, d], source: "taps" };
}

/** What the match under way keeps of its court: undefined before it was
 * asked, null when none was found (two taps then). */
export type CourtKept = { court?: MatchPitch | null; heat?: number[] | null };

/** The match with its court; its heat map goes with it. */
export function withCourt<T extends CourtKept>(match: T, court: MatchPitch | null): T {
  return { ...match, court, heat: null };
}

/** The match with this heat map; the same match when it is the one kept. */
export function withCourtHeat<T extends CourtKept>(match: T, heat: number[] | null): T {
  const kept = match.heat ?? null;
  if (
    kept === heat ||
    (kept !== null &&
      heat !== null &&
      kept.length === heat.length &&
      kept.every((s, i) => s === heat[i]))
  ) {
    return match;
  }
  return { ...match, heat };
}

function isCorner(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part))
  );
}

/**
 * The court and the heat map for the request of `sport` (court_matches.py):
 * both only when they hold together, the heat map only with its court and
 * only of basketball or tennis, the right number of zones; nothing
 * otherwise, and the match goes as before.
 */
export function courtRequestPart(
  sport: string,
  match: CourtKept,
): { court?: MatchPitch; heat?: number[] } {
  const court = match.court;
  if (
    !hasCourtHeat(sport) ||
    !court ||
    !Array.isArray(court.corners) ||
    court.corners.length !== 4 ||
    !court.corners.every(isCorner) ||
    (court.source !== "osm" && court.source !== "taps")
  ) {
    return {};
  }
  const heat = match.heat;
  const fits =
    Array.isArray(heat) &&
    heat.length === COURT_HEAT_ZONES[sport] &&
    heat.every((s) => Number.isInteger(s) && s >= 0 && s <= COURT_HEAT_ZONE_MAX_S);
  return fits ? { court, heat } : { court };
}
