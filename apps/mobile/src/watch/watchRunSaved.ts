import { activityKey } from "../activities/activityKey";
import { loadOutbox, type Waiting } from "../activities/outbox";
import { recordedRun } from "../activities/recordedRun";
import { watchRunOf } from "./watchRun";
import {
  forgetWatchRunsWhere,
  type PendingWatchRun,
  PHONE_WATCH_RUN_DOORS,
  type WatchRunDoors,
} from "./watchRuns";

/**
 * A workout of the watch saved, with the app closed before its file let it
 * go (TASK-702): the runs waiting for the API have it, so it is not offered
 * again. Looked at once, as the app opens and before any of them is sent.
 */
export function forgetSavedWatchRuns(
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): void {
  const saved = loadOutbox();
  if (saved.length > 0) {
    forgetWatchRunsWhere((run) => saved.some((item) => isSaved(run, item)), doors);
  }
}

/** Whether `item` is the whole of the workout `run`, saved. A workout with
 * no line is never among the saved ones: «Save» does not take it. */
function isSaved(run: PendingWatchRun, item: Waiting): boolean {
  const { track } = item.request;
  if (track.length === 0 || (run.owner !== undefined && run.owner !== item.owner)) {
    return false;
  }
  // Its first fix first: the line is made again only for a workout that has
  // it, not for every one waiting.
  const firstMs = track[0].time_ms;
  const first = run.track.fixes.find((fix) => fix.timeMs === firstMs);
  if (first === undefined || activityKey(first) !== item.id) {
    return false;
  }
  const whole = recordedRun(watchRunOf(run.track).run, null)?.request.track;
  return (
    whole !== undefined &&
    whole.length === track.length &&
    whole[0].time_ms === firstMs &&
    whole[whole.length - 1].time_ms === track[track.length - 1].time_ms
  );
}
