import { workoutGoesOn } from "../gym/useWorkoutMinimized";
import { runControl } from "../navigation/runControl";
import { interruptedRun, loadRun } from "../navigation/trackStore";
import { loadPoolSwim } from "../pool/poolStore";
import type { LiveRecording } from "./liveRecording";

const GOES_ON: Partial<Record<LiveRecording, () => boolean>> = {
  gym: workoutGoesOn,
  pool: () => {
    const swim = loadPoolSwim();
    return swim !== null && swim.endedMs === null;
  },
  // The run's file last: it can be long, and is not read while one is on.
  track: () =>
    runControl().phase !== "idle" || interruptedRun(loadRun(), Date.now()) !== null,
};

/**
 * Whether an activity that can have a live is under way (TASK-592 part
 * G1-8): recorded now, moving or in a pause, or left halfway by an app that
 * was closed and taken up again as it opens. Each recording with «Share
 * live» has its own file: the run's (every outing with a track, and the
 * matches on a field), the workout's at the gym, the swim's in a pool. Those
 * without that button (a match indoors, yoga, Pilates) have no live to think
 * of; a new screen with it is caught by `activityGoesOn.test.ts`.
 *
 * Asked of the recording `of` a live is: another one going on is not its. Of
 * any, for a live of before that was written.
 */
export function activityGoesOn(of?: LiveRecording): boolean {
  const asked = of === undefined ? undefined : GOES_ON[of];
  return asked === undefined
    ? Object.values(GOES_ON).some((goesOn) => goesOn())
    : asked();
}
