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
  const fixes =
    track.fixes.length > 0
      ? track.fixes
      : (wouldResume(loadRun(), FREE_ROUTE, nowMs)?.fixes ?? []);
  return fixes.length === 0
    ? [null, null]
    : [fixes[0].timeMs, fixes[fixes.length - 1].timeMs];
}
