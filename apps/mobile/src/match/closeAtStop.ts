import { COURT_RULES, MATCH_HALF_MAX_S, type LatLon } from "@shaperoute/shared-types";
import { loadSport, runActivityOf } from "../settings/sport";
import { openPause, type Track } from "../navigation/trackRecorder";
import { saveRun, type SavedRun } from "../navigation/trackStore";
import { basketBelongsToRun } from "./basketState";
import { isBasketMatch, isTennisMatch } from "./courtSport";
import { loadCourtMatch } from "./courtStore";
import { belongsToRun } from "./matchState";
import { isMatchSport } from "./matchSport";
import { loadMatch } from "./matchStore";
import { tennisBelongsToRun, type LiveSet, type TennisUnderWay } from "./tennisState";
import { loadTennisMatch } from "./tennisStore";

/**
 * A match played with the phone still (in the bag on the bench, on the
 * ground by the court; TASK-700, item 17 of the code review): the
 * recorder keeps a fix only after 5 m of movement, so the run ended at the
 * moment the phone was put down. Its halves were cut there at «Save», the
 * second one dropped, the minutes of the goals lost; and the API takes no
 * half after the run's last fix (HALVES_AFTER). At «Stop» the run is closed
 * with one more fix, where it was last, at the real end of the match.
 *
 * The real end: the end of the last period, or the last tap, the later of
 * the two; «Stop» when a period is still on, never later. A period still
 * on (the second half has no whistle on the screen) counts for the
 * longest the API takes of it at most, and a tennis or padel set opened
 * by itself with nothing played in it not at all: a recording left on for
 * hours after the match does not make a match of hours. Never inside a
 * pause of the player's own that «Stop» comes from: that time is not of
 * the run.
 */

/** The least step the server keeps of a track: a shorter one is dropped
 * (MIN_STEP_M in services/route-engine/route_engine/track_score.py,
 * clean_track), and the match would then end at the fix before. */
export const SERVER_MIN_STEP_M = 1.0;
/** How far the closing fix is from the last one: over twice
 * SERVER_MIN_STEP_M, as the fix the server keeps last may be up to 1 m from
 * the phone's (a GPS jump out and back in the last seconds); nothing on the
 * phone (a gap). Toward the equator, so never past a pole. */
export const CLOSING_STEP_M = 2.2;
const METRES_PER_DEGREE_LAT = 111_195;

/** CLOSING_STEP_M from `point`, south in the north, north in the south. */
export function closingPoint([lat, lon]: LatLon): LatLon {
  const step = CLOSING_STEP_M / METRES_PER_DEGREE_LAT;
  return [lat > 0 ? lat - step : lat + step, lon];
}

type Period = { fromMs: number | null; toMs: number | null };
type Tap = { atMs: number | null };

/** When the match ended: its last period or its last tap, «Stop» at most;
 * null when nothing of it has a time. */
export function playedUntil(
  periods: readonly Period[],
  taps: readonly Tap[],
  stopMs: number,
  longestPeriodS: number,
): number | null {
  let end: number | null = null;
  for (const period of periods) {
    if (period.fromMs !== null) {
      const to = period.toMs ?? Math.min(stopMs, period.fromMs + longestPeriodS * 1000);
      end = Math.max(end ?? period.fromMs, to);
    }
  }
  for (const tap of taps) {
    if (tap.atMs !== null) {
      end = Math.max(end ?? tap.atMs, tap.atMs);
    }
  }
  return end === null ? null : Math.min(end, stopMs);
}

/** The sets of a tennis or padel match, less a last one still on without
 * a game, as the request leaves it out: tennisGame opens the next set by
 * itself, and one point tapped by mistake makes no match of hours. */
export function playedSets(match: TennisUnderWay): LiveSet[] {
  const last = match.sets[match.sets.length - 1];
  if (last === undefined || last.toMs !== null || last.us + last.them > 0) {
    return match.sets;
  }
  return match.sets.slice(0, -1);
}

/**
 * `track` with its closing fix at `endMs`: CLOSING_STEP_M from the last
 * point, a gap (no metres, no weight in the heat map, no speed), only after
 * the last fix. A pause of the player's own still open at «Stop» ends it
 * there; an away pause (the app locked in the bag) it goes past is no
 * pause of the match, and leaves. `track` itself otherwise, so a second
 * «Stop» adds nothing.
 */
export function closedAt(track: Track, endMs: number | null): Track {
  const { fixes } = track;
  const last = fixes[fixes.length - 1];
  if (endMs === null || fixes.length < 2 || last === undefined) {
    return track;
  }
  const open = openPause(track);
  const own = open !== null && open.auto !== true && open.away !== true;
  const at = own ? Math.min(endMs, open.fromMs) : endMs;
  if (!(at > last.timeMs)) {
    return track;
  }
  const pauses =
    open !== null && open.away === true && track.pauses !== undefined
      ? track.pauses.filter((pause) => pause !== open)
      : track.pauses;
  return {
    ...track,
    ...(pauses !== undefined ? { pauses } : {}),
    fixes: [
      ...fixes,
      {
        point: closingPoint(last.point),
        timeMs: at,
        accuracyM: last.accuracyM,
        ...(last.altitudeM !== undefined ? { altitudeM: last.altitudeM } : {}),
        gap: true,
      },
    ],
  };
}

/** When the match of `run` in its sport's file ended, if it is this run's. */
function endOfMatchOf(run: SavedRun, sport: string, stopMs: number): number | null {
  const { fixes } = run.track;
  const first = fixes[0]?.timeMs ?? null;
  const last = fixes[fixes.length - 1]?.timeMs ?? null;
  if (isMatchSport(sport)) {
    const match = loadMatch();
    return match === null ||
      match.sport !== sport ||
      !belongsToRun(match, first, last, stopMs)
      ? null
      : playedUntil(match.halves, match.events, stopMs, MATCH_HALF_MAX_S);
  }
  if (isBasketMatch(sport)) {
    const match = loadCourtMatch();
    return match === null || !basketBelongsToRun(match, first, last, stopMs)
      ? null
      : playedUntil(
          match.quarters,
          match.events,
          stopMs,
          COURT_RULES.basketball.maxPeriodS,
        );
  }
  if (isTennisMatch(sport)) {
    const match = loadTennisMatch();
    return match === null ||
      match.sport !== sport ||
      !tennisBelongsToRun(match, first, last, stopMs)
      ? null
      : playedUntil(
          playedSets(match),
          match.events,
          stopMs,
          COURT_RULES[sport].maxPeriodS,
        );
  }
  return null;
}

function isRun(value: unknown): value is SavedRun {
  return typeof value === "object" && value !== null && "track" in value;
}

/**
 * The run that «Stop» ended, closed at the end of its match (written back
 * to the file, so «Keep running» and «Save» have it too); `run` itself for
 * any other sport, or a match without a time.
 */
export function closeAtMatchEnd<R>(
  run: R,
  stopMs: number,
  sport: string = runActivityOf(loadSport()),
): R {
  if (!isRun(run)) {
    return run;
  }
  const track = closedAt(run.track, endOfMatchOf(run, sport, stopMs));
  if (track === run.track) {
    return run;
  }
  const closed = { ...run, track };
  saveRun(closed);
  return closed;
}
