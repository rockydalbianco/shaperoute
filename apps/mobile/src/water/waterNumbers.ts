import { decimal } from "../i18n";
import type { Pause, Track, TrackFix } from "../navigation/trackRecorder";
import { speedIn, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import {
  scanSurf,
  sessionOf,
  surfScan,
  type SurfScan,
  type SurfSession,
  WAVE_SPEED_HOLD_MS,
} from "./surfWaves";
import { scanTopSpeed, topSpeedScan, type TopSpeedScan } from "./topSpeed";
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

/** The numbers of `sport` from its top speed and its session. */
function numbersOf(
  sport: WaterSport,
  track: Track,
  units: Units,
  top: number | null,
  session: SurfSession | null,
): WaterNumbers {
  const knots = inKnots(sport);
  return {
    topSpeed:
      top === null
        ? NONE
        : knots
          ? knotsNumber(top)
          : decimal(speedIn(top, 1000, units)),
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

export function waterNumbers(
  sport: WaterSport,
  track: Track,
  units: Units,
): WaterNumbers {
  return waterNumbersKeeper()(sport, track, units);
}

/** The pauses that began before `ms`, the only ones the steps up to a fix
 * at `ms` can hold. */
function pausesBefore(pauses: readonly Pause[] | undefined, ms: number): Pause[] {
  return (pauses ?? []).filter((pause) => pause.fromMs < ms);
}

/** What a reading has read of a track: enough to tell the same track grown
 * at its end from any other. */
type Read = { first: TrackFix; last: TrackFix; length: number; pauses: Pause[] };

/** Whether `track` is the one `read` read, with fixes added at its end and
 * nothing changed in the steps already read. */
function grownFrom(read: Read | null, track: Track): boolean {
  if (read === null || track.fixes.length < read.length) {
    return false;
  }
  if (track.fixes[0] !== read.first || track.fixes[read.length - 1] !== read.last) {
    return false;
  }
  const pauses = pausesBefore(track.pauses, read.last.timeMs);
  return (
    pauses.length === read.pauses.length &&
    pauses.every(
      (pause, at) =>
        pause.fromMs === read.pauses[at].fromMs && pause.toMs === read.pauses[at].toMs,
    )
  );
}

/**
 * The numbers of an outing as it goes, worked out a fix at a time
 * (TASK-557 part E): a keeper reads only the fixes added since the last
 * call, not the whole track again, and gives the very numbers
 * `waterNumbers` gives. Another sport, or a track that did not just grow
 * at its end (a new outing, a fix taken away), is read again from the
 * start.
 */
export type WaterNumbersKeeper = (
  sport: WaterSport,
  track: Track,
  units: Units,
) => WaterNumbers;

export function waterNumbersKeeper(): WaterNumbersKeeper {
  let read: Read | null = null;
  let sportRead: WaterSport | null = null;
  let top: TopSpeedScan = topSpeedScan();
  let surf: SurfScan | null = null;
  return (sport, track, units) => {
    const counts = countsWaves(sport);
    if (sport !== sportRead || !grownFrom(read, track)) {
      top = topSpeedScan(counts ? WAVE_SPEED_HOLD_MS : undefined);
      surf = counts ? surfScan() : null;
      sportRead = sport;
    }
    scanTopSpeed(top, track);
    const session = surf === null ? null : sessionOf(scanSurf(surf, track), track);
    const first = track.fixes[0];
    const last = track.fixes[track.fixes.length - 1];
    read =
      first === undefined || last === undefined
        ? null
        : {
            first,
            last,
            length: track.fixes.length,
            pauses: pausesBefore(track.pauses, last.timeMs),
          };
    return numbersOf(sport, track, units, top.top, session);
  };
}
