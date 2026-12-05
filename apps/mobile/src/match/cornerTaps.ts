import {
  type LatLon,
  type MatchPitch,
  PITCH_SIDE_MAX_M,
  PITCH_SIDE_MIN_M,
  type PitchCorner,
} from "@shaperoute/shared-types";

import { fromPlane, toPlane, type Xy } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import type { LiveHalf } from "./matchState";
import { weightedFixes } from "./pitchMap";

/**
 * The pitch from two taps on its opposite corners (TASK-552 part B5c,
 * ADR-0436, part 0 choice 7), where OpenStreetMap has none. Two opposite
 * corners alone are the diagonal of any number of rectangles: the way the
 * pitch lies is the way the match's track stretches most (the main axis of
 * its fixes, weighted by time, as the heat map weighs them). Its sides
 * within the limits the API takes; otherwise no pitch, and the corners are
 * tapped again.
 */

/** The direction the track stretches most, as a unit vector on the plane
 * around `origin`; east without fixes. */
export function mainAxis(
  origin: LatLon,
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): Xy {
  const weighted = weightedFixes(fixes, halves);
  let total = 0;
  let mx = 0;
  let my = 0;
  const points = weighted.map(({ point, ms }) => {
    const xy = toPlane(origin, point);
    total += ms;
    mx += xy[0] * ms;
    my += xy[1] * ms;
    return { xy, ms };
  });
  if (total === 0) {
    return [1, 0];
  }
  mx /= total;
  my /= total;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const { xy, ms } of points) {
    const dx = xy[0] - mx;
    const dy = xy[1] - my;
    sxx += dx * dx * ms;
    syy += dy * dy * ms;
    sxy += dx * dy * ms;
  }
  const angle = Math.atan2(2 * sxy, sxx - syy) / 2;
  return [Math.cos(angle), Math.sin(angle)];
}

function rounded([lat, lon]: LatLon): PitchCorner {
  return [Math.round(lat * 1e7) / 1e7, Math.round(lon * 1e7) / 1e7];
}

/** The pitch with `first` and `opposite` as opposite corners, its sides
 * along the track's main axis and across it; none when a side is outside
 * the limits (two taps too close, or a whole park). */
export function pitchOfTaps(
  first: LatLon,
  opposite: LatLon,
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): MatchPitch | null {
  const [dx, dy] = mainAxis(first, fixes, halves);
  const across: Xy = [-dy, dx];
  const c = toPlane(first, opposite);
  const along = c[0] * dx + c[1] * dy;
  const side = c[0] * across[0] + c[1] * across[1];
  for (const length of [along, side]) {
    const size = Math.abs(length);
    if (size < PITCH_SIDE_MIN_M || size > PITCH_SIDE_MAX_M) {
      return null;
    }
  }
  const corners: Xy[] = [
    [0, 0],
    [along * dx, along * dy],
    c,
    [side * across[0], side * across[1]],
  ];
  const [a, b, cc, d] = corners.map((xy) => rounded(fromPlane(first, xy)));
  return { corners: [a, b, cc, d], source: "taps" };
}
