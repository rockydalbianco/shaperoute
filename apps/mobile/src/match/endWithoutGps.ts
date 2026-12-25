import { runActivityOf, loadSport } from "../settings/sport";
import { liveRun } from "../navigation/liveRun";
import type { Track } from "../navigation/trackRecorder";
import { trackOf } from "../navigation/useFreeRun";
import { isBasketMatch, isTennisMatch } from "./courtSport";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { endMatch, type MatchUnderWay } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import { changeIndoorMatch, startIndoorMatch } from "./useIndoorMatch";
import { startCourtIndoor, stopCourtIndoor } from "./useCourtIndoor";
import { INDOOR_MATCH_SPORTS, type IndoorMatchSport } from "@shaperoute/shared-types";

/**
 * «Stop» on a match the GPS never drew a line for (TASK-700): the phone on
 * the bench, a covered court left on «outdoors». The recording has nothing
 * to show, and its end used to go back to the first page with the match
 * neither saved nor said. Now the match goes on to the end of a match
 * indoors, ended at «Stop», as if «Indoors» had been on: its «Save» and
 * «Discard» are there already (IndoorMatchHost).
 *
 * - `"moved"`: the match is at its end indoors, and out of its own file;
 * - `"busy"`: a match indoors of the same kind is there already (under way,
 *   or at its end and not saved): nothing is moved and nothing is deleted;
 * - `"none"`: the recording has a line (its own end shows it), or there is
 *   no match of it begun on the sheet.
 */
export type StoppedWithoutLine = "moved" | "busy" | "none";

/** The match of the recording on screen, when it has no line: only one
 * begun with «Done» on the sheet, and not ended. The screen of a match
 * keeps it in its file from the first frame (MatchLive, BasketLive,
 * TennisLive): the one there, of the sport recorded, is this recording's. */
function begun<M extends { set: boolean; endedMs: number | null; startedMs: number }>(
  match: M | null,
  nowMs: number,
): M | null {
  return match !== null &&
    match.set &&
    match.endedMs === null &&
    match.startedMs <= nowMs
    ? match
    : null;
}

function isIndoorMatchSport(sport: string): sport is IndoorMatchSport {
  return (INDOOR_MATCH_SPORTS as readonly string[]).includes(sport);
}

export function stopMatchWithoutLine(
  nowMs: number = Date.now(),
  track: Track = trackOf(liveRun().free),
  sport: string = runActivityOf(loadSport()),
): StoppedWithoutLine {
  if (track.fixes.length > 1) {
    return "none";
  }
  if (isIndoorMatchSport(sport)) {
    const match = begun(loadMatch(), nowMs);
    if (match === null || match.sport !== sport) {
      return "none";
    }
    if (!startIndoorMatch(sport, match.setup, match.startedMs, nowMs)) {
      return "busy";
    }
    // The whole match, its halves and its taps, not only the sheet.
    changeIndoorMatch((): MatchUnderWay => ({ ...endMatch(match, nowMs), sport }));
    saveMatch(null);
    return "moved";
  }
  if (isBasketMatch(sport)) {
    const match = begun(loadCourtMatch(), nowMs);
    if (match === null) {
      return "none";
    }
    if (!startCourtIndoor(match, nowMs)) {
      return "busy";
    }
    stopCourtIndoor(nowMs);
    saveCourtMatch(null);
    return "moved";
  }
  if (isTennisMatch(sport)) {
    const match = begun(loadTennisMatch(), nowMs);
    if (match === null || match.sport !== sport) {
      return "none";
    }
    if (!startCourtIndoor(match, nowMs)) {
      return "busy";
    }
    stopCourtIndoor(nowMs);
    saveTennisMatch(null);
    return "moved";
  }
  return "none";
}
