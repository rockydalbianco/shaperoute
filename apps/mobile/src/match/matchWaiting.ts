import type { Track } from "../navigation/trackRecorder";
import { loadRun } from "../navigation/trackStore";

/**
 * The match of a run of the phone not saved yet (TASK-552 part F6h). Its run
 * waits in the phone's file for its own end, and meanwhile a workout of the
 * watch can be opened, left, saved or discarded (watch/watchRunEnd.ts). The
 * store of each sport has one match under way, the first of its list; a
 * match that takes the place of that run's does not write over it: the
 * run's waits after it, and is the one under way again when its end asks
 * for it. Pure but for the file of the run.
 */

/** The first and the last moment of a recording. */
export type Span = readonly [firstMs: number, lastMs: number];

/** The span of the run of the phone in the file; null when it has no line. */
export function spanInFile(): Span | null {
  const fixes = loadRun()?.track.fixes ?? [];
  return fixes.length === 0 ? null : [fixes[0].timeMs, fixes[fixes.length - 1].timeMs];
}

/**
 * The match of the recording `track`, asked to `load`, a store: the one
 * stamped with its very first fix (TASK-700) before one that only fits its
 * time. The same match recorded with the watch and with the phone may be
 * there twice: each end shows its own. A track still empty has no fix to
 * look for (a live screen before its recorder starts, a workout without
 * the GPS): the one under way comes first.
 */
export function matchOfRecording<M extends { firstFixMs?: number }>(
  load: (of: (match: M) => boolean) => M | null,
  track: Track,
  belongs: (match: M) => boolean,
): M | null {
  const firstMs = track.fixes[0]?.timeMs;
  const stamped = (one: M) => firstMs !== undefined && one.firstFixMs === firstMs;
  return load((one) => stamped(one) && belongs(one)) ?? load(belongs);
}

/**
 * What stays in the list after `next`, the match under way from now on.
 * `mine` is the list before, the one under way first. The same match going
 * on changes nothing after it, and reads no file. Another one leaves only
 * what was played in the run of the phone's file.
 */
export function waitingAfter<M extends { startedMs: number }>(
  next: { startedMs: number },
  mine: readonly M[],
  untouched: (match: M) => boolean,
  belongs: (match: M, firstMs: number, lastMs: number, nowMs: number) => boolean,
): readonly M[] {
  if (mine.length === 0 || mine[0].startedMs === next.startedMs) {
    return mine.slice(1);
  }
  const run = spanInFile();
  const waits = (one: M) =>
    run !== null &&
    one.startedMs !== next.startedMs &&
    !untouched(one) &&
    belongs(one, run[0], run[1], run[1]);
  return mine.filter(waits);
}
