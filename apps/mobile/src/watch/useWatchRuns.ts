import { useEffect, useRef, useState } from "react";

import { forgetMatchOfWatchRun } from "../match/forgetMatchOfRun";
import { receiveLeftovers } from "./watchLeftovers";
import { seedWatchMatch } from "./watchMatchSeed";
import { type WatchFiles, watchFiles } from "./watchLink";
import { type WatchRun, watchRunOf } from "./watchRun";
import { forgetSavedWatchRuns } from "./watchRunSaved";
import {
  letGoOfWatchRun,
  type PendingWatchRun,
  PHONE_WATCH_RUN_DOORS,
  pendingWatchRuns,
  receiveWatchFile,
  setWatchRunOpener,
  subscribeWatchRuns,
  type WatchRunDoors,
} from "./watchRuns";

/**
 * The workouts of the Apple Watch, for the whole app (TASK-370 part B3c2):
 * the files the watch sends are kept and told about (watchRuns.ts), those
 * that came while the app was closed too; «Open» on the card shows one with
 * `open`, the app's end of a run (App.tsx). It goes on waiting until the
 * app calls `letGo`, once saved or discarded (TASK-702).
 */
export function useWatchRuns(
  open: (run: WatchRun, letGo: () => void) => void,
  {
    files = watchFiles(),
    doors = PHONE_WATCH_RUN_DOORS,
  }: { files?: WatchFiles | null; doors?: WatchRunDoors } = {},
): void {
  const opening = useRef(open);
  useEffect(() => {
    opening.current = open;
  });
  useEffect(() => {
    // Before the phone sends what waits: once sent, nothing here says that
    // a workout was saved.
    forgetSavedWatchRuns(doors);
    setWatchRunOpener((pending) => {
      const { track, owner } = pending;
      // The match of another workout opened and left, still waiting: it
      // comes back with that workout, and would keep this one's out.
      for (const other of pendingWatchRuns(doors)) {
        const { startedAtMs, endedAtMs } = other.track;
        if (startedAtMs !== track.startedAtMs) {
          forgetMatchOfWatchRun([startedAtMs, endedAtMs], doors.now(), [
            track.startedAtMs,
            track.endedAtMs,
          ]);
        }
      }
      // The match of the watch alone, for the end to find (TASK-552 F1b).
      seedWatchMatch(track);
      opening.current(watchRunOf(track, owner), () => letGoOfWatchRun(pending, doors));
    });
    const stop = files?.listen((file) => {
      void receiveWatchFile(file, files, doors);
    });
    void (files && receiveLeftovers(files, doors));
    return () => {
      setWatchRunOpener(null);
      stop?.();
    };
  }, [files, doors]);
}

/** The workouts waiting, kept up to date for the card. */
export function usePendingWatchRuns(
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): PendingWatchRun[] {
  const [runs, setRuns] = useState(() => pendingWatchRuns(doors));
  useEffect(() => subscribeWatchRuns(() => setRuns(pendingWatchRuns(doors))), [doors]);
  return runs;
}
