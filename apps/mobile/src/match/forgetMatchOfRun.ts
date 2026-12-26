import { golfBelongsToRun } from "../golf/golfState";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { basketBelongsToRun } from "./basketState";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { belongsToRun } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { type Span, spanInFile } from "./matchWaiting";
import { tennisBelongsToRun } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

type Belongs<M> = (match: M, firstMs: number, lastMs: number, nowMs: number) => boolean;

/** Whether the match kept goes: of the recording `gone`, and of none of
 * those that stay. */
function goes<M>(
  match: M | null,
  belongs: Belongs<M>,
  gone: Span,
  stay: readonly Span[],
  nowMs: number,
): boolean {
  const of = ([first, last]: Span) =>
    match !== null && belongs(match, first, last, nowMs);
  return of(gone) && !stay.some(of);
}

function forgetMatchOfSpan(gone: Span, stay: readonly Span[], nowMs: number): void {
  if (goes(loadMatch(), belongsToRun, gone, stay, nowMs)) {
    saveMatch(null);
  }
  if (goes(loadCourtMatch(), basketBelongsToRun, gone, stay, nowMs)) {
    saveCourtMatch(null);
  }
  if (goes(loadTennisMatch(), tennisBelongsToRun, gone, stay, nowMs)) {
    saveTennisMatch(null);
  }
  if (goes(loadGolfRound(), golfBelongsToRun, gone, stay, nowMs)) {
    saveGolfRound(null);
  }
}

/**
 * «Discard» or «Done» at the end of a run of the phone (TASK-700): the
 * match, round or court match kept for the run in the file goes with it,
 * so a later recording never finds it as its own. Called before the file
 * of the run is cleared; one of another recording stays. After «Save» the
 * match has already left its file.
 */
export function forgetMatchOfRunInFile(nowMs: number = Date.now()): void {
  const gone = spanInFile();
  if (gone !== null) {
    forgetMatchOfSpan(gone, [], nowMs);
  }
}

/**
 * The same for a workout of the watch (TASK-702), which goes from its start
 * to its end: never the match of a run of the phone still in its file, which
 * may have recorded the same match, nor that of the workout `kept`.
 */
export function forgetMatchOfWatchRun(gone: Span, nowMs: number, kept?: Span): void {
  const inFile = spanInFile();
  forgetMatchOfSpan(
    gone,
    [inFile, kept ?? null].filter((span) => span !== null),
    nowMs,
  );
}
