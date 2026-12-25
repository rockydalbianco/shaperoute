import { useEffect } from "react";

import { FREE_ROUTE } from "../navigation/freeRun";
import type { Track } from "../navigation/trackRecorder";
import { loadRun, wouldResume } from "../navigation/trackStore";

/**
 * The first and the last fix of the recording a match screen opens over
 * (TASK-700): null both when it has none yet. The screen of a match looks
 * before the recorder starts, when the track it is given is still empty:
 * then the span is that of the track the recorder will go on with, from the
 * file («Keep running» after «Stop», an app opened again), so the match of
 * that recording is found again and not written over by a new one at 0–0.
 * A match always records without a route.
 */
export function runSpan(track: Track, nowMs: number): [number | null, number | null] {
  if (track.fixes.length > 0) {
    return [track.fixes[0].timeMs, track.fixes[track.fixes.length - 1].timeMs];
  }
  const fixes = wouldResume(loadRun(), FREE_ROUTE, nowMs)?.fixes ?? [];
  // From the file, the recording goes on until now: a round begun after
  // its last fix kept (on the tee, a fix close to the last is dropped) is
  // still this recording's.
  return fixes.length === 0
    ? [null, null]
    : [fixes[0].timeMs, Math.max(fixes[fixes.length - 1].timeMs, nowMs)];
}

/**
 * Keeps on the match the time of its recording's first fix, once it comes
 * (TASK-700): with a GPS that takes more than five minutes after the sheet
 * (a sports hall), the end of the match still knows it as this recording's.
 * Only on a match not ended; a match kept before has none until then, and
 * goes on as it did.
 */
export function useFirstFixKept<
  M extends { endedMs: number | null; firstFixMs?: number },
>(track: Track, match: M | null, update: (change: (match: M) => M) => void): void {
  const firstMs = track.fixes[0]?.timeMs;
  // Kept again whenever it differs: the match goes on in a second
  // recording (one fix, then «Stop» or the app closed, then «Start»), and
  // the match in the hook is always that of the track in the hook.
  const stale =
    firstMs !== undefined &&
    match !== null &&
    match.endedMs === null &&
    match.firstFixMs !== firstMs;
  useEffect(() => {
    if (firstMs !== undefined && stale) {
      update((before) =>
        before.endedMs === null && before.firstFixMs !== firstMs
          ? { ...before, firstFixMs: firstMs }
          : before,
      );
    }
  }, [firstMs, stale, update]);
}

/**
 * When a match the screen does not find begins (TASK-700): at the first fix
 * of the track it is given, when it has one (the end card of a recording
 * whose match was not kept: a score typed there is then this recording's
 * at «Save»), else now. Never from the span in the file.
 */
export function freshStart(track: Track, nowMs: number): number {
  return track.fixes[0]?.timeMs ?? nowMs;
}
