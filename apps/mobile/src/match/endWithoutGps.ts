import { golfWithoutLine } from "../golf/golfWithoutGps";
import { saveGolfRound } from "../golf/golfStore";
import { runActivityOf, loadSport } from "../settings/sport";
import { liveRun } from "../navigation/liveRun";
import type { Track } from "../navigation/trackRecorder";
import { loadRun } from "../navigation/trackStore";
import { trackOf } from "../navigation/useFreeRun";
import { isBasketMatch, isTennisMatch } from "./courtSport";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { endMatch, type MatchUnderWay } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import { untouchedBasket, untouchedMatch, untouchedTennis } from "./untouched";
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
 * - `"none"`: the recording has a line since the match began (its own end
 *   shows it), or there is no match of it begun on the sheet.
 */
export type StoppedWithoutLine = "moved" | "busy" | "none";

/** The match of the recording on screen, when it has no line: only one
 * begun with «Done» on the sheet, or touched before it (taps on the wrist,
 * TASK-700), and not ended. The screen of a match
 * keeps it in its file from the first frame (MatchLive, BasketLive,
 * TennisLive): the one there, of the sport recorded, is this recording's. */
function begun<M extends { set: boolean; endedMs: number | null; startedMs: number }>(
  match: M | null,
  nowMs: number,
  track: Track,
  untouched: (match: M) => boolean,
): M | null {
  if (
    match === null ||
    (!match.set && untouched(match)) ||
    match.endedMs !== null ||
    match.startedMs > nowMs
  ) {
    return null;
  }
  // No line since the match began: the fixes of an older run the recorder
  // went on with are not this match's (TASK-700). With no live track (the
  // position refused or off after «Keep running» or a reopening), the
  // recording's own fixes are in the file.
  const fixes = track.fixes.length > 0 ? track.fixes : (loadRun()?.track.fixes ?? []);
  const since = fixes.filter((fix) => fix.timeMs >= match.startedMs).length;
  return since > 1 ? null : match;
}

function isIndoorMatchSport(sport: string): sport is IndoorMatchSport {
  return (INDOOR_MATCH_SPORTS as readonly string[]).includes(sport);
}

export function stopMatchWithoutLine(
  nowMs: number = Date.now(),
  track: Track = trackOf(liveRun().free),
  sport: string = runActivityOf(loadSport()),
): StoppedWithoutLine {
  if (isIndoorMatchSport(sport)) {
    const match = begun(loadMatch(), nowMs, track, untouchedMatch);
    if (match === null || match.sport !== sport) {
      return "none";
    }
    if (!startIndoorMatch(sport, match.setup, match.startedMs, nowMs)) {
      return "busy";
    }
    // The whole match, its halves and its taps, not only the sheet.
    // No pitch nor heat map indoors: the API refuses a match indoors with
    // them.
    changeIndoorMatch((): MatchUnderWay => ({
      ...endMatch(match, nowMs),
      sport,
      pitch: null,
      heat: null,
    }));
    saveMatch(null);
    return "moved";
  }
  if (isBasketMatch(sport)) {
    const match = begun(loadCourtMatch(), nowMs, track, untouchedBasket);
    if (match === null) {
      return "none";
    }
    if (!startCourtIndoor({ ...match, court: null, heat: null }, nowMs)) {
      return "busy";
    }
    stopCourtIndoor(nowMs);
    saveCourtMatch(null);
    return "moved";
  }
  if (isTennisMatch(sport)) {
    const match = begun(loadTennisMatch(), nowMs, track, untouchedTennis);
    if (match === null || match.sport !== sport) {
      return "none";
    }
    if (!startCourtIndoor({ ...match, court: null, heat: null }, nowMs)) {
      return "busy";
    }
    stopCourtIndoor(nowMs);
    saveTennisMatch(null);
    return "moved";
  }
  return "none";
}

/** What «Stop» on a run without a route does on screen (TASK-700). */
export type FreeStop<R> =
  /** A match indoors of the same kind is there already: the recording goes
   * on, nothing moved, until that one is saved or discarded. */
  | { kind: "stay" }
  /** Back to the first page: nothing to show, or the match at its end
   * indoors over the app. */
  | { kind: "choose" }
  /** A round of golf that cannot be saved without a line (TASK-552 part
   * C10): nothing is ended nor moved while the player is asked
   * (`askGolfWithoutGps`), whose «Resume» ends the pause. `discard` lets the round go and says what comes
   * next: the end of the run, if its line came in the meantime. */
  | { kind: "ask"; discard: () => FreeStop<R> }
  /** The end of the run, with its line. */
  | { kind: "end"; run: R };

/**
 * «Stop» on a run without a route (App.tsx): `endRun` ends the recording
 * and gives the run with a line, if any; `clear` empties the file of the
 * run. A match with no line goes to its end indoors first
 * (`stopMatchWithoutLine`); the recording of it, less than a line, leaves
 * the file. A run with a line given back then is an older one, left there
 * for its own end.
 */
export function stopFreeRun<R>(
  endRun: () => R | null,
  clear: () => void,
  nowMs: number = Date.now(),
  track?: Track,
  sport?: string,
): FreeStop<R> {
  if (
    (sport ?? runActivityOf(loadSport())) === "golf" &&
    golfWithoutLine(nowMs, track ?? trackOf(liveRun().free)) !== null
  ) {
    return { kind: "ask", discard: () => discardGolf(endRun, clear) };
  }
  const withoutLine = stopMatchWithoutLine(nowMs, track, sport);
  if (withoutLine === "busy") {
    return { kind: "stay" };
  }
  const run = endRun();
  if (withoutLine === "moved") {
    if (run === null) {
      clear();
    }
    return { kind: "choose" };
  }
  return run === null ? { kind: "choose" } : { kind: "end", run };
}

/** «Discard» on that question. The recording was not ended: with a line
 * by now the round can be saved, and goes to the end of the run, which has
 * its own «Save» and «Discard». */
function discardGolf<R>(endRun: () => R | null, clear: () => void): FreeStop<R> {
  const lost = golfWithoutLine(Date.now(), trackOf(liveRun().free)) !== null;
  const run = endRun();
  if (!lost) {
    return run === null ? { kind: "choose" } : { kind: "end", run };
  }
  saveGolfRound(null);
  // A run with a line here is an older one, left for its own end.
  if (run === null) {
    clear();
  }
  return { kind: "choose" };
}
