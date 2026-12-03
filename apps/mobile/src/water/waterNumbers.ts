import type { Track } from "../navigation/trackRecorder";
import { speedIn, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import { surfSession, WAVE_SPEED_HOLD_MS } from "./surfWaves";
import { topSpeedMps } from "./topSpeed";
import { countsWaves, inKnots, inNauticalMiles, type WaterSport } from "./waterSport";
import {
  KNOTS_UNIT,
  knotsNumber,
  NAUTICAL_MILES_UNIT,
  nauticalMilesNumber,
} from "./waterUnits";

/**
 * The numbers of an outing on the water that a run does not have (TASK-533
 * part B), written as the sport writes them: the top speed held ten seconds
 * in knots under sail, on a windsurf and with a kite; a boat's distance in
 * nautical miles; a surf session's waves, the longest in metres, and its
 * top speed, held the three seconds of a ride, in km/h or mph. Worked out
 * from the track alone: the same track, the same numbers.
 */

/** No number yet, as the run's tiles write it. */
const NONE = "–";

export type WaterNumbers = {
  /** "9.2" and "kn"; a surf session's "23.5" and "km/h" or "mph". */
  topSpeed: string;
  speedUnit: string;
  /** "7.30", nautical miles: a boat's only, else null. */
  nauticalMiles: string | null;
  /** "6" and "124", metres: a surf session's only, else null. */
  waves: string | null;
  longestWave: string | null;
};

export const NM_UNIT = NAUTICAL_MILES_UNIT;

export function waterNumbers(
  sport: WaterSport,
  track: Track,
  units: Units,
): WaterNumbers {
  const knots = inKnots(sport);
  const surf = countsWaves(sport);
  const top = topSpeedMps(track, surf ? WAVE_SPEED_HOLD_MS : undefined);
  const session = surf ? surfSession(track) : null;
  return {
    topSpeed:
      top === null
        ? NONE
        : knots
          ? knotsNumber(top)
          : speedIn(top, 1000, units).toFixed(1),
    speedUnit: knots ? KNOTS_UNIT : speedUnit(units),
    nauticalMiles: inNauticalMiles(sport) ? nauticalMilesNumber(track.distanceM) : null,
    waves: session === null ? null : String(session.waves.length),
    longestWave:
      session === null
        ? null
        : session.longestM === null
          ? NONE
          : String(Math.round(session.longestM)),
  };
}
