import { workoutGoesOn } from "../gym/useWorkoutMinimized";
import { runControl } from "../navigation/runControl";
import { interruptedRun, loadRun } from "../navigation/trackStore";
import { loadPoolSwim } from "../pool/poolStore";

/**
 * Whether an activity that can have a live is under way (TASK-592 part
 * G1-8): recorded now, moving or in a pause, or left halfway by an app that
 * was closed and taken up again as it opens. Each recording with «Share
 * live» has its own file: the run's (every outing with a track, and the
 * matches on a field), the workout's at the gym, the swim's in a pool. Those
 * without that button (a match indoors, yoga, Pilates) have no live to think
 * of; a new screen with it is caught by `activityGoesOn.test.ts`.
 *
 * The run's file last: it can be long, and is not read while one is on.
 */
export function activityGoesOn(): boolean {
  if (runControl().phase !== "idle" || workoutGoesOn()) {
    return true;
  }
  const swim = loadPoolSwim();
  return (
    (swim !== null && swim.endedMs === null) ||
    interruptedRun(loadRun(), Date.now()) !== null
  );
}
