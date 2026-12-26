import { golfBelongsToRun } from "../golf/golfState";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { loadRun } from "../navigation/trackStore";
import { basketBelongsToRun } from "./basketState";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { belongsToRun } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { tennisBelongsToRun } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

/**
 * «Discard» or «Done» at the end of a run of the phone (TASK-700): the
 * match, round or court match kept for the run in the file goes with it,
 * so a later recording never finds it as its own. Called before the file
 * of the run is cleared; one of another recording stays. After «Save» the
 * match has already left its file.
 */
export function forgetMatchOfRunInFile(nowMs: number = Date.now()): void {
  const fixes = loadRun()?.track.fixes ?? [];
  if (fixes.length === 0) {
    return;
  }
  const first = fixes[0].timeMs;
  const last = fixes[fixes.length - 1].timeMs;
  const match = loadMatch();
  if (match !== null && belongsToRun(match, first, last, nowMs)) {
    saveMatch(null);
  }
  const basket = loadCourtMatch();
  if (basket !== null && basketBelongsToRun(basket, first, last, nowMs)) {
    saveCourtMatch(null);
  }
  const tennis = loadTennisMatch();
  if (tennis !== null && tennisBelongsToRun(tennis, first, last, nowMs)) {
    saveTennisMatch(null);
  }
  const round = loadGolfRound();
  if (round !== null && golfBelongsToRun(round, first, last, nowMs)) {
    saveGolfRound(null);
  }
}
