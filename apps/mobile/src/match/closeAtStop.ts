import { loadSport, runActivityOf } from "../settings/sport";
import { openPause, type Track } from "../navigation/trackRecorder";
import { saveRun, type SavedRun } from "../navigation/trackStore";
import { basketBelongsToRun } from "./basketState";
import { isBasketMatch, isTennisMatch } from "./courtSport";
import { loadCourtMatch } from "./courtStore";
import { belongsToRun } from "./matchState";
import { isMatchSport } from "./matchSport";
import { loadMatch } from "./matchStore";
import { tennisBelongsToRun } from "./tennisState";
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
 * the two; «Stop» when a period is still on, never later. A recording left
 * on for hours after the match does not make a match of hours. Never
 * inside the pause «Stop» comes from: that time is not of the run.
 */

type Period = { fromMs: number | null; toMs: number | null };
type Tap = { atMs: number | null };

/** When the match ended: its last period or its last tap, «Stop» at most;
 * null when nothing of it has a time. */
export function playedUntil(
  periods: readonly Period[],
  taps: readonly Tap[],
  stopMs: number,
): number | null {
  let end: number | null = null;
  for (const period of periods) {
    if (period.fromMs !== null) {
      end = Math.max(end ?? period.fromMs, period.toMs ?? stopMs);
    }
  }
  for (const tap of taps) {
    if (tap.atMs !== null) {
      end = Math.max(end ?? tap.atMs, tap.atMs);
    }
  }
  return end === null ? null : Math.min(end, stopMs);
}

/**
 * `track` with its closing fix at `endMs`: the last point again, a gap
 * (no metres, no weight in the heat map, no speed), only after the last
 * fix and before the pause still open, if one is. `track` itself
 * otherwise, so a second «Stop» adds nothing.
 */
export function closedAt(track: Track, endMs: number | null): Track {
  const { fixes } = track;
  const last = fixes[fixes.length - 1];
  if (endMs === null || fixes.length < 2 || last === undefined) {
    return track;
  }
  const open = openPause(track);
  const at = open !== null && open.auto !== true ? Math.min(endMs, open.fromMs) : endMs;
  if (!(at > last.timeMs)) {
    return track;
  }
  return {
    ...track,
    fixes: [
      ...fixes,
      {
        point: last.point,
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
      : playedUntil(match.halves, match.events, stopMs);
  }
  if (isBasketMatch(sport)) {
    const match = loadCourtMatch();
    return match === null || !basketBelongsToRun(match, first, last, stopMs)
      ? null
      : playedUntil(match.quarters, match.events, stopMs);
  }
  if (isTennisMatch(sport)) {
    const match = loadTennisMatch();
    return match === null ||
      match.sport !== sport ||
      !tennisBelongsToRun(match, first, last, stopMs)
      ? null
      : playedUntil(match.sets, match.events, stopMs);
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
