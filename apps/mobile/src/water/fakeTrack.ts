import type { LatLon } from "@shaperoute/shared-types";

import { metresBetween } from "../map/coordinates";
import type { Pause, Track, TrackFix } from "../navigation/trackRecorder";

/**
 * Made-up tracks for the tests of the water numbers (TASK-533): a line
 * heading north from a beach, a fix a second, at the speeds asked. Not a
 * recording: the same fixes every time.
 */

/** A beach on the Garda lake. */
export const BEACH: LatLon = [45.8805, 10.8402];
/** The metres of a degree of latitude, near enough for a made-up track. */
const METRES_PER_DEGREE = 111_195;
export const START_MS = 1_800_000_000_000;

/** A stretch at `mps` metres a second for `seconds`, a fix each second. */
export type Stretch = { mps: number; seconds: number };

/** The track of `stretches`, one after the other, from the beach. */
export function trackOf(stretches: readonly Stretch[], pauses?: Pause[]): Track {
  const fixes: TrackFix[] = [{ point: BEACH, timeMs: START_MS, accuracyM: 4 }];
  let north = 0;
  let timeMs = START_MS;
  for (const { mps, seconds } of stretches) {
    for (let second = 0; second < seconds; second += 1) {
      north += mps;
      timeMs += 1000;
      fixes.push({
        point: [BEACH[0] + north / METRES_PER_DEGREE, BEACH[1]],
        timeMs,
        accuracyM: 4,
      });
    }
  }
  return withDistance(fixes, pauses);
}

/** `fixes` as a track, its length the one of its line. */
export function withDistance(fixes: TrackFix[], pauses?: Pause[]): Track {
  let distanceM = 0;
  for (let index = 1; index < fixes.length; index += 1) {
    if (fixes[index].gap !== true) {
      distanceM += metresBetween(fixes[index - 1].point, fixes[index].point);
    }
  }
  return pauses === undefined ? { fixes, distanceM } : { fixes, distanceM, pauses };
}
